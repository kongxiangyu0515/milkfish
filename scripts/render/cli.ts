import { resolveCommercialRender, type V5CommercialPlan } from "./v5-contract";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { basename, dirname, join, resolve } from "node:path";
import { directStoryboard, parseSubtitles, toStoryboardSpec } from "@milkfish/director";
import { applyExcludeRanges, autoTrimSilence, remapSrt, timelineMap } from "./autoTrimSilence";
import { resolveBrollOverlays } from "./broll";
import { presetForeground, presetLayout } from "./preset";
import { inspect } from "./media";
import { render } from "./render";

const { values } = parseArgs({ options: {
  storyboard: { type: "string" }, video: { type: "string" }, out: { type: "string" }, alpha: { type: "string" },
  srt: { type: "string" }, preset: { type: "string" }, "trim-silence": { type: "boolean" },
  "start-ms": { type: "string" }, "end-ms": { type: "string" }, "duration-ms": { type: "string" },
  "exclude-ranges": { type: "string" },
  bgm: { type: "string" }, "bgm-gain-db": { type: "string" }, "bgm-duck-db": { type: "string" },
  "broll-dir": { type: "string" },
} });
const { storyboard, video, out, alpha, srt, preset = "finance-porcelain-v2", bgm } = values;
if (!video || !out || !/\.mp4$/i.test(out) || (alpha && !/\.mov$/i.test(alpha)) || !!srt === !!storyboard)
  throw Error("Usage: npm run render:mp4 -- --video source.mp4 --out final.mp4 [--alpha layer.mov] [--bgm music.wav] [--broll-dir dir] (--storyboard board.json | --srt input.srt [--trim-silence] [--preset finance-porcelain-v2|ai-cyber-v2] [--start-ms N (--duration-ms N | --end-ms N)] [--exclude-ranges a-b,c-d])");

const parseOptionalNumber = (raw: string | undefined, name: string) => {
  if (raw === undefined) return undefined;
  const n = Number(raw);
  if (!Number.isFinite(n)) throw Error("Invalid " + name);
  return n;
};
const bgmGainDb = parseOptionalNumber(values["bgm-gain-db"], "bgm-gain-db");
const bgmDuckDb = parseOptionalNumber(values["bgm-duck-db"], "bgm-duck-db");

if (storyboard) {
  if (values.preset || values["trim-silence"] || values["start-ms"] || values["end-ms"] ||
      values["duration-ms"] || values["exclude-ranges"])
    throw Error("Automatic editing requires --srt instead of --storyboard");
  await render(
    JSON.parse(readFileSync(storyboard, "utf8").replace(/^\uFEFF/, "")),
    resolve(video),
    resolve(out),
    alpha && resolve(alpha),
    undefined,
    undefined,
    { bgmPath: bgm ? resolve(bgm) : undefined, bgmGainDb, bgmDuckDb },
  );
} else {
  if (preset !== "finance-porcelain-v2" && preset !== "ai-cyber-v2") throw Error("Unknown preset");
  if (values["end-ms"] !== undefined && values["duration-ms"] !== undefined)
    throw Error("Use either --end-ms or --duration-ms, not both");
  const { seconds, audio } = inspect(video);
  const totalMs = Math.round(seconds * 1000);
  const startMs = Number(values["start-ms"] ?? 0);
  const durationMs = values["end-ms"] !== undefined
    ? Number(values["end-ms"]) - startMs
    : Number(values["duration-ms"] ?? (totalMs - startMs));
  if (![startMs, durationMs].every(Number.isSafeInteger) || startMs < 0 || durationMs < 34 ||
      startMs + durationMs > totalMs) throw Error("Invalid source interval");
  const baseRange = { startMs, durationMs, cuts: [] };
  const range = values["exclude-ranges"]
    ? applyExcludeRanges(baseRange, values["exclude-ranges"])
    : baseRange;
  const edit = values["trim-silence"] && audio ? autoTrimSilence(video, range) : range;
  const captions = remapSrt(readFileSync(srt!, "utf8"), edit);
  const base = join(dirname(out), ".milkfish-edits", basename(out).slice(0,-4));
  const files = [srt!, video, out, base+".trimmed.srt", base+".timeline.json", ...(alpha ? [alpha] : []), ...(bgm ? [bgm] : [])];
  if (new Set(files.map(f => resolve(f).toLowerCase())).size !== files.length) throw Error("Output paths conflict");
  if (!captions) throw Error("No subtitles remain in the selected interval");
  const transcript = parseSubtitles(captions);
  const domainPack = preset === "finance-porcelain-v2" ? "finance-insurance" : "ai-creator";
  const director = await directStoryboard(transcript, { domainPack });
  let board = toStoryboardSpec(director, { title: preset, aspectRatio: "9:16", fps: 30 });
  for (const shot of board.shots) shot.layoutMode = presetLayout(shot.effectId);
  const broll = await resolveBrollOverlays(director.shots, {
    brollDir: values["broll-dir"],
    stateDir: join(dirname(out), ".milkfish-edits", "media-memory"),
    domain: domainPack,
    aspectRatio: "9:16",
  });
  const map = timelineMap(edit);
  // Keep renderer metadata outside the strict storyboard, including on older director builds.
  let v5Plan: V5CommercialPlan | undefined;
  if (preset === "finance-porcelain-v2") {
    ({ board, v5Plan } = resolveCommercialRender(board, transcript, map.at(-1)!.trimmedMs, director.v5Plan));
  }
  console.log(preset, board.shots.length, "effects", broll.length, "broll", map);
  await render(board, video, out, alpha, presetForeground(preset, transcript, v5Plan), edit, {
    domain: domainPack,
    bgmPath: bgm ? resolve(bgm) : undefined,
    bgmGainDb,
    bgmDuckDb,
    broll,
  });
  mkdirSync(dirname(base), { recursive: true });
  writeFileSync(base+".trimmed.srt", captions);
  writeFileSync(base+".timeline.json", JSON.stringify({ map, board, broll, v5Plan }, null, 2));
}
