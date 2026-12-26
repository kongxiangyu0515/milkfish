import { readFileSync, writeFileSync } from "node:fs";
import { editorial } from "./editorial";
import { asSrt, highlightCopy } from "./highlight-captions";
import { ffmpeg, inspect } from "./media";
import { render } from "./render";

// Local edit decision list, captions and camera footage stay outside Git.
const base = "outputs/codex/real-video-highlight";
const video = ".milkfish-local/rough.mkv";
const out = base + "-v2.mp4";
const board = JSON.parse(readFileSync(base + "-storyboard.json", "utf8"));
const copy = highlightCopy(readFileSync("outputs/antigravity/real-video-20261223.srt", "utf8"));
if (Math.abs(inspect(video).seconds - 72) > 0.01) throw Error("Expected the 72 s clean cut");
await render(board, video, out, undefined, editorial(copy));
writeFileSync(base + "-v2.srt", asSrt(copy.cues));
const selection = [60, 210, 682, 900, 1260, 1420, 1570, 2100].map(i => "eq(n," + i + ")").join("+");
ffmpeg("-i", out, "-vf", "select='" + selection + "',scale=360:640,tile=4x2", "-frames:v", "1",
  "outputs/codex/real-video-qa-sheet-v2.png");
