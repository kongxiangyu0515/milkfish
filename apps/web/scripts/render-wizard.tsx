import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { autoTrimSilence, trimmedMs, type Edit } from "../../../scripts/render/autoTrimSilence";
import { ffmpeg, frames, inspect, scratch } from "../../../scripts/render/media";
import { render } from "../../../scripts/render/render";
import { TestPresenter, WizardArt, cameraWindows, canvasSize } from "../src/components/WizardArt";
import type { StoryboardSpec } from "@milkfish/schema";
import type { VisualKitIconId } from "@milkfish/visual-kit";

const dir = process.argv[2]!;
const { storyboard, icons, durationMs, autoTrimSilence: trimEnabled = false, minSilenceMs = 600 }: {
  storyboard: StoryboardSpec; icons: Record<string, VisualKitIconId>; durationMs: number;
  autoTrimSilence?: boolean; minSilenceMs?: number;
} = JSON.parse(readFileSync(join(dir, "input.json"), "utf8"));
const ratio = storyboard.aspectRatio;
const { width, height } = canvasSize(ratio);
const landscape = ratio === "16:9";
const portrait = ratio === "9:16";
const output = join(dir, "movie.mp4");
const stage = (progress: number, stage: string) => console.log(JSON.stringify({ progress, stage }));

// Pack other aspect ratios losslessly into the pipeline's fixed portrait raster.
const transform = landscape ? "translate(1080 0) rotate(90)" : "";
const windows = cameraWindows(ratio);
if (landscape) {
  for (const [key, { x, y, w, h }] of Object.entries(windows))
    windows[key as keyof typeof windows] = { x: height - y - h, y: x, w: h, h: w };
}

// The pipeline scales the entire padded source into each camera slot. Enlarge
// the hidden part so the visible square contains exactly the original image.
if (ratio === "1:1") {
  for (const window of Object.values(windows)) window.h = Math.round(window.h * 1920 / 1080 / 2) * 2;
}

async function main() {
  const reject = (message: string) => { process.exitCode = 1; stage(-1, message); };
  let source = process.argv[3];
  stage(5, source ? "检查原片" : "绘制测试人像");
  if (source) {
    const { seconds } = inspect(source);
    if (seconds > 480) return reject("本地渲染支持 8 分钟以内的原片");
    if (seconds * 1000 + 34 < durationMs) return reject("原片短于分镜，请返回第一步调整时长");
  } else {
    const demo = join(dir, "presenter.mp4");
    await scratch(demo, async tmp => {
      const pattern = await frames(tmp, 12, i => renderToStaticMarkup(
        <svg xmlns="http://www.w3.org/2000/svg" width={1080} height={1920}>
          <g transform={transform}><TestPresenter ratio={ratio} frame={i} /></g>
        </svg>));
      ffmpeg("-framerate", "12", "-stream_loop", "-1", "-i", pattern, "-vf", "fps=30",
        "-frames:v", String(Math.ceil(durationMs * .03)), "-pix_fmt", "yuv420p", "-c:v", "libx264", "-preset", "ultrafast", demo);
    });
    source = demo;
  }
  if (!portrait && process.argv[3]) {
    const packed = join(dir, "packed.mp4");
    ffmpeg("-i", source, "-vf", `scale=${width}:${height}:force_original_aspect_ratio=increase,crop=${width}:${height},setsar=1,` +
      (landscape ? "transpose=clock" : "pad=1080:1920:0:0"), "-c:v", "libx264", "-preset", "veryfast", "-crf", "14", packed);
    source = packed;
  }
  const probed = inspect(source);
  let activeBoard: StoryboardSpec = storyboard;
  let edit: Edit | undefined;
  if (trimEnabled && process.argv[3] && probed.audio) {
    stage(8, "检测并剪除静音停顿");
    const range: Edit = { startMs: 0, durationMs: Math.round(probed.seconds * 1000), cuts: [] };
    try {
      const detected = autoTrimSilence(source, range, minSilenceMs);
      if (detected.cuts.length > 0) {
        const remappedShots = storyboard.shots.map((shot) => ({
          ...shot,
          startMs: trimmedMs(detected, shot.startMs),
          endMs: trimmedMs(detected, shot.endMs),
        }));
        const trimmedTotal = trimmedMs(detected, range.durationMs);
        const allPreserved = remappedShots.every((shot) => shot.endMs - shot.startMs >= 1000);
        const lastEnd = remappedShots.at(-1)?.endMs ?? 0;
        const validOrder = remappedShots.every((s, idx) => idx === 0 || s.startMs >= remappedShots[idx - 1]!.endMs);
        if (allPreserved && remappedShots.length === storyboard.shots.length && validOrder && lastEnd <= trimmedTotal + 34) {
          edit = detected;
          activeBoard = { ...storyboard, shots: remappedShots };
        } else {
          stage(9, "静音剪除会影响部分短镜，已自动保留原片完整节奏");
        }
      }
    } catch {
      /* If silence detection fails on a silent/unusual track, render without trimming. */
    }
  }
  const length = edit ? trimmedMs(edit, edit.startMs + edit.durationMs) : probed.seconds * 1000;
  const target = portrait ? output : join(dir, "portrait.mp4");
  let progress = 0;
  await render({ ...activeBoard, aspectRatio: "9:16" }, source, target, undefined, {
    windows,
    draw(shot, ms) {
      const next = Math.floor(10 + 75 * ms / length);
      if (next > progress) {
        progress = next;
        stage(next, "绘制动效与图标");
      }
      if (ms + 34 >= length) stage(88, "合成原声、音效与视频");
      return renderToStaticMarkup(<svg xmlns="http://www.w3.org/2000/svg" width={1080} height={1920}>
        {shot && <g transform={transform}><WizardArt ratio={ratio} shot={shot}
          timeMs={ms - shot.startMs} icon={icons[shot.shotId]} /></g>}
      </svg>);
    },
  }, edit);
  if (!portrait) ffmpeg("-i", target, "-vf", landscape ? "transpose=cclock" : "crop=1080:1080:0:0",
    "-c:v", "libx264", "-crf", "17", "-preset", "veryfast", "-c:a", "copy", "-movflags", "+faststart", output);
  stage(96, "校验成片");
  const result = inspect(output);
  if (result.video.width !== width || result.video.height !== height || result.audio?.codec_name !== "aac")
    throw Error("Invalid movie");
}
main().catch(error => { console.error(error); process.exitCode = 1; });
