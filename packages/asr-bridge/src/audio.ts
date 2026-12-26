import { stat } from "node:fs/promises";
import { resolve } from "node:path";
import { ffmpegPath } from "./detect.js";
import { run } from "./process.js";
import type { Interval, Segment } from "./types.js";

export function parseSilences(log: string, durationMs: number): Interval[] {
  const silences: Interval[] = [];
  let startMs: number | undefined;
  function close(endMs: number) {
    if (startMs !== undefined && endMs > startMs) silences.push({ startMs, endMs });
    startMs = undefined;
  }
  for (const m of log.matchAll(/\[silencedetect[^\]]*\]\s+silence_(start|end):\s*(-?[\d.]+(?:e[+-]?\d+)?)/gi)) {
    const ms = Math.min(durationMs, Math.max(0, Math.round(Number(m[2]) * 1000)));
    if (m[1] === "start") startMs = ms;
    else close(ms);
  }
  close(durationMs);
  return silences;
}

export function voicedSegments(silences: Interval[], durationMs: number): Segment[] {
  const segments: Segment[] = [];
  let cursor = 0;
  for (const gap of [...silences, { startMs: durationMs, endMs: durationMs }]) {
    if (gap.startMs > cursor) segments.push({ startMs: cursor, endMs: gap.startMs, text: "[有声片段]" });
    cursor = gap.endMs;
  }
  return segments;
}

export async function extractAudio(media: string, wav: string) {
  // bitexact + no metadata gives a canonical 44-byte header and 32 PCM bytes/ms.
  const { stderr } = await run(ffmpegPath(), [
    "-nostdin", "-hide_banner", "-nostats", "-n", "-protocol_whitelist", "file",
    "-i", resolve(media), "-map", "0:a:0", "-vn", "-map_metadata", "-1",
    "-af", "aformat=sample_rates=16000:channel_layouts=mono,silencedetect=noise=-35dB:d=0.35",
    "-bitexact", "-ar", "16000", "-ac", "1", "-c:a", "pcm_s16le", "-f", "wav", resolve(wav),
  ]);
  const durationMs = Math.round(((await stat(wav)).size - 44) / 32);
  if (durationMs <= 0) throw Error("No audio samples");
  return { durationMs, silences: parseSilences(stderr, durationMs) };
}
