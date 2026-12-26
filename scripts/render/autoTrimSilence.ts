import { spawnSync } from "node:child_process";
import installer from "@ffmpeg-installer/ffmpeg";
import { assertTimeline, parseSubtitles } from "@milkfish/director";
import { asSrt } from "./highlight-captions";

export type Cut = { startMs: number; endMs: number };
export type Edit = { startMs: number; durationMs: number; cuts: Cut[] };

export function sourceArgs({ startMs, durationMs }: Edit) {
  return ["-ss", String(startMs/1000), "-t", String(durationMs/1000)];
}

export function mergeCuts(cuts: readonly Cut[], durationMs: number): Cut[] {
  const aligned = cuts
    .map(c => ({
      startMs: Math.max(0, Math.floor(c.startMs / 100) * 100),
      endMs: Math.min(Math.floor(durationMs / 100) * 100, Math.ceil(c.endMs / 100) * 100),
    }))
    .filter(c => c.endMs > c.startMs)
    .sort((a, b) => a.startMs - b.startMs);
  const merged: Cut[] = [];
  for (const cut of aligned) {
    const prev = merged.at(-1);
    if (prev && cut.startMs <= prev.endMs) {
      prev.endMs = Math.max(prev.endMs, cut.endMs);
    } else {
      merged.push({ ...cut });
    }
  }
  assertTimeline(merged);
  return merged;
}

function relativeExclusions(spec: string, startMs: number, durationMs: number): Cut[] {
  const cuts: Cut[] = [];
  for (const token of spec.split(",").map(s => s.trim()).filter(Boolean)) {
    const match = /^(\d+)-(\d+)$/.exec(token);
    if (!match) throw Error("Invalid exclude range: " + token);
    const from = Number(match[1]), to = Number(match[2]);
    if (!Number.isSafeInteger(from) || !Number.isSafeInteger(to) || to <= from)
      throw Error("Invalid exclude range bounds: " + token);
    const start = Math.max(0, from - startMs), end = Math.min(durationMs, to - startMs);
    if (end > start) cuts.push({ startMs: start, endMs: end });
  }
  return cuts;
}

function alignedExclusions(cuts: Cut[], durationMs: number) {
  // mergeCuts rounds the source end down. Never silently keep part of a requested NG.
  if (cuts.some(c => c.endMs > Math.floor(durationMs / 100) * 100))
    throw Error("Exclude range exceeds the last 100 ms cut grid boundary. Trim with --end-ms instead.");
  return mergeCuts(cuts, durationMs);
}

export function parseExcludeRanges(spec: string, rangeStartMs: number, durationMs: number): Cut[] {
  return alignedExclusions(relativeExclusions(spec, rangeStartMs, durationMs), durationMs);
}

// Exact tail cuts use input -t. Only internal cuts need the shared 100 ms grid.
export function applyExcludeRanges(range: Edit, spec: string): Edit {
  const cuts = [...range.cuts, ...relativeExclusions(spec, range.startMs, range.durationMs)];
  cuts.sort((a, b) => a.endMs - b.endMs);
  let durationMs = range.durationMs;
  while (cuts.length && cuts.at(-1)!.endMs >= durationMs)
    durationMs = Math.min(durationMs, cuts.pop()!.startMs);
  if (durationMs < 34) throw Error("Excluded entire source interval or less than one frame remains");
  return { ...range, durationMs, cuts: alignedExclusions(cuts, durationMs) };
}

// Work on a shared 100 ms grid (3 frames and 4800 samples). Round inward,
// leaving at least 120 ms of room tone on both sides of every silence.
export function silenceCuts(log: string, durationMs: number): Cut[] {
  const cuts: Cut[] = [];
  let start: number | undefined;
  function close(end: number) {
    if (start === undefined) return;
    const startMs = Math.ceil((start + 120)/100)*100;
    const endMs = Math.floor((Math.min(end, durationMs) - 120)/100)*100;
    if (endMs > startMs) cuts.push({ startMs, endMs });
    start = undefined;
  }
  for (const m of log.matchAll(/silence_(start|end):\s*(-?[\d.]+)/g)) {
    const time = Number(m[2])*1000;
    if (m[1] === "start") start = Math.max(0, time);
    else close(time);
  }
  close(durationMs);
  assertTimeline(cuts);
  return cuts;
}

export function autoTrimSilence(file: string, range: Edit, minimumMs = 900): Edit {
  if (!Number.isSafeInteger(minimumMs) || minimumMs < 1) throw Error("Invalid minimum pause");
  const result = spawnSync(process.env.FFMPEG_PATH || installer.path,
    ["-hide_banner", "-nostats", ...sourceArgs(range), "-i", file, "-map", "0:a:0",
      "-af", "silencedetect=n=-35dB:d=" + minimumMs/1000, "-f", "null", "-"],
    { encoding: "utf8", windowsHide: true, maxBuffer: 16*1024*1024 });
  if (result.error || result.status !== 0) throw result.error ?? Error(result.stderr);
  return { ...range, cuts: mergeCuts([...range.cuts, ...silenceCuts(result.stderr, range.durationMs)], range.durationMs) };
}

export function trimmedMs(edit: Edit, sourceMs: number) {
  const t = Math.min(edit.durationMs, Math.max(0, sourceMs - edit.startMs));
  return edit.cuts.reduce((ms, c) => ms - Math.max(0, Math.min(t, c.endMs) - c.startMs), t);
}

export function timelineMap(edit: Edit) {
  return [0, ...edit.cuts.flatMap(c => [c.startMs, c.endMs]), edit.durationMs].map(offset => {
    const sourceMs = edit.startMs + offset;
    return { sourceMs, trimmedMs: trimmedMs(edit, sourceMs) };
  });
}

export function remapSrt(input: string, edit: Edit) {
  const cues = parseSubtitles(input).sentences.flatMap(c => {
    const startMs = trimmedMs(edit, c.startMs);
    const endMs = trimmedMs(edit, c.endMs);
    // The SRT tokenizer needs at least one millisecond per non-whitespace code point.
    if (endMs - startMs < c.words.length) return [];
    // Preserve decoded literal markup and arrows when the CLI parses this SRT again.
    const text = c.text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
    return [{ startMs, endMs, text }];
  });
  return asSrt(cues);
}

// Discard decoded frames and PCM blocks in the same encode as compositing.
// No keyframe seek per cut and no intermediate lossy codec.
export function cutFilters(cuts: Cut[]) {
  if (!cuts.length) return { video: "", audio: "" };
  const keep = (rate: number) => "'not(" + cuts.map(c =>
    "between(n," + c.startMs*rate/1000 + "," + (c.endMs*rate/1000-1) + ")").join("+") + ")'";
  return {
    video: ",select=" + keep(30) + ",setpts=N",
    audio: ",asetnsamples=n=4800:p=0,aselect=" + keep(10) + ",asetpts=N/SR/TB",
  };
}
