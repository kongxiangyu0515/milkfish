import { cutFilters, sourceArgs, trimmedMs, type Edit } from "./autoTrimSilence";
import { mkdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { type CompiledShot } from "@milkfish/schema";
import { artwork, fps, width, height, productionBoard, windows } from "./art";
import {
  prepareAudioKitMix,
  rate,
  remapAudioKitFilters,
  sfx,
  soundPath,
  type AudioKitRenderOptions,
  type PreparedAudioMix,
} from "./audio";
import type { BrollOverlay } from "./broll";
import { ffmpeg, frames, inspect, scratch } from "./media";
import type { PunchInterval } from "./motion";

const firstFrame = (ms: number) => Math.ceil(ms * fps / 1000);

export interface PipCropRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

// A custom foreground can mask live camera windows (e.g. circular PiP),
// apply subtle eye-anchored punch-in, overlap pre-roll/fade-out transitions, and keep subtitles in front.
export interface Foreground {
  windows: typeof windows;
  preRollMs?: number;
  pipCrop?: PipCropRect;
  pipFit?: boolean;
  cameraMode?: (shot: CompiledShot) => CompiledShot["layoutMode"];
  cameraInterval?: (shot: CompiledShot) => Pick<CompiledShot, "startMs" | "endMs">;
  punchShots?: (shots: readonly CompiledShot[]) => PunchInterval[];
  drawLayers?: (activeShots: readonly CompiledShot[], timelineMs: number) => string;
  draw: (shot: CompiledShot | undefined, timelineMs: number) => string;
}

/**
 * Selects all shots active at `ms` (including the `-preRollMs` lead-in of an upcoming shot)
 * in chronological order so a departing shot finishes its full >=600 ms fade-out without truncation.
 */
export function selectActiveShots(
  shots: readonly CompiledShot[],
  ms: number,
  preRollMs = 0,
): CompiledShot[] {
  const safePreRoll = Number.isFinite(preRollMs) ? Math.max(0, preRollMs) : 0;
  return shots.filter(s => Math.max(0, s.startMs - safePreRoll) <= ms && ms < s.endMs);
}

export interface CompositionOptions {
  cameraMode?: Foreground["cameraMode"];
  cameraInterval?: Foreground["cameraInterval"];
  pipCrop?: PipCropRect;
  pipFit?: boolean;
  punchIntervals?: readonly PunchInterval[];
  /** Prepared @milkfish/audio-kit mix (loudnorm -14 LUFS, 12 SFX, optional BGM ducking). */
  audioKit?: PreparedAudioMix;
  /** Total timeline duration in seconds (used when source has no audio). */
  durationSec?: number;
  /** Muted B-roll overlays matched via @milkfish/media-memory. */
  broll?: readonly BrollOverlay[];
}

export interface RenderOptions extends AudioKitRenderOptions {
  /** Use @milkfish/audio-kit broadcast mixer (default true). Set false for legacy raw mixer. */
  audioKit?: boolean;
  /** Muted B-roll overlays resolved via @milkfish/media-memory. */
  broll?: readonly BrollOverlay[];
}

const brollRects = {
  // Lower-middle safe 16:9 inset: below speaker face, inside x<=918, above subtitle (y=1370).
  pip: { x: 72, y: 836, w: 836, h: 470 },
  split: { x: 72, y: 260, w: 836, h: 470 },
  cover: { x: 0, y: 0, w: width, h: height },
} as const;

function buildPunchFilter(intervals: readonly PunchInterval[], maxFrame?: number): string | null {
  const terms: string[] = [];
  let prevEndFrame = -1;
  for (const iv of intervals) {
    if (!Number.isFinite(iv.startMs) || !Number.isFinite(iv.endMs) || iv.endMs <= iv.startMs) continue;
    const f0 = Math.max(0, firstFrame(iv.startMs));
    const rawF1 = firstFrame(iv.endMs) - 1;
    const f1 = maxFrame !== undefined && Number.isFinite(maxFrame) ? Math.min(maxFrame, rawF1) : rawF1;
    if (f1 - f0 < 12 || f0 <= prevEndFrame) continue;
    prevEndFrame = f1;
    const rampIn = Math.min(18, Math.max(6, Math.round((f1 - f0) * 0.25)));
    const rampOut = Math.min(20, Math.max(6, Math.round((f1 - f0) * 0.25)));
    const rawScale = Number.isFinite(iv.scale) ? iv.scale : 1.06;
    const delta = Math.max(0.01, Math.min(0.12, rawScale - 1)).toFixed(3);
    // Smooth ease-out rise and ease-out settle anchored at speaker eyes (0.50, 0.38).
    terms.push(
      `${delta}*if(between(in,${f0},${f1}),min(1,(in-${f0})/${rampIn})*min(1,(${f1}-in)/${rampOut}),0)`,
    );
  }
  if (!terms.length) return null;
  const zExpr = `1+${terms.join("+")}`;
  return `format=yuv444p,zoompan=z='${zExpr}':x='round((iw-iw/zoom)*0.5)':y='round((ih-ih/zoom)*0.38)':d=1:s=${width}x${height}:fps=${fps},setsar=1`;
}

function validatePipCrop(crop: PipCropRect): string {
  const { x, y, w, h } = crop;
  if (
    ![x, y, w, h].every(v => Number.isInteger(v)) ||
    w <= 0 || h <= 0 || x < 0 || y < 0 ||
    x + w > width || y + h > height
  ) {
    throw Error(`Invalid pipCrop bounds: ${JSON.stringify(crop)}`);
  }
  return `crop=${w}:${h}:${x}:${y},`;
}

export function composition(
  shots: CompiledShot[],
  hasAudio: boolean,
  underlay?: typeof windows,
  edit?: Edit,
  options?: CompositionOptions,
) {
  const cut = cutFilters(edit?.cuts ?? []);
  const inputs: string[] = [];
  const filters: string[] = [];
  const modes = Object.keys(windows) as (keyof typeof windows)[];
  const active = modes.filter(mode => shots.some(s => (options?.cameraMode?.(s) ?? s.layoutMode) === mode));
  const normalize = "[0:v]setpts=PTS-STARTPTS,fps=" + fps + cut.video + ",scale=" + width + ":" + height +
    ":force_original_aspect_ratio=increase,crop=" + width + ":" + height + ",setsar=1,tpad=stop_mode=clone:stop=1";
  filters.push(normalize + (active.length ? ",split=" + (active.length + 1) + active.map(m => "[src" + m + "]").join("") : "") + "[base]");

  // Input index 0 = source video, input index 1 = PNG art sequence.
  let nextInputIdx = 2;
  let stage = "[base]";

  // Subtle deterministic FFmpeg punch-in (1.00 -> 1.06) anchored on eyes during live overlay beats.
  const maxFrame = options?.durationSec ? Math.max(0, Math.round(options.durationSec * fps) - 1) : undefined;
  const punchFilter = options?.punchIntervals?.length ? buildPunchFilter(options.punchIntervals, maxFrame) : null;
  if (punchFilter) {
    filters.push(`${stage}${punchFilter}[punched]`);
    stage = "[punched]";
  }

  const brollList = options?.broll ?? [];
  if (brollList.length) {
    brollList.forEach((clip, i) => {
      const idx = nextInputIdx++;
      const durSec = Math.max(0.2, (clip.endMs - clip.startMs) / 1000).toFixed(3);
      if (clip.kind === "image") {
        inputs.push("-loop", "1", "-framerate", String(fps), "-t", durSec, "-i", clip.path);
      } else {
        inputs.push("-stream_loop", "-1");
        if (clip.inMs !== undefined && clip.inMs > 0) inputs.push("-ss", (clip.inMs / 1000).toFixed(3));
        inputs.push("-t", durSec, "-i", clip.path);
      }
      const rect = brollRects[clip.placement] ?? brollRects.pip;
      const f0 = firstFrame(clip.startMs);
      const f1 = Math.max(f0, firstFrame(clip.endMs) - 1);
      filters.push(
        `[${idx}:v]fps=${fps},scale=${rect.w}:${rect.h}:force_original_aspect_ratio=increase,crop=${rect.w}:${rect.h},setsar=1,setpts=N+${f0}[brv${i}]`,
      );
      const outTag = `[brs${i}]`;
      filters.push(`${stage}[brv${i}]overlay=${rect.x}:${rect.y}:shortest=0:repeatlast=1:enable='between(round(t*${fps}),${f0},${f1})'${outTag}`);
      stage = outTag;
    });
  }

  filters.push(underlay ? `${stage}null[art0]` : `${stage}[1:v]overlay=shortest=1[art0]`);
  active.forEach((mode, i) => {
    const { x, y, w, h } = (underlay ?? windows)[mode];
    const enable = shots.filter(s => (options?.cameraMode?.(s) ?? s.layoutMode) === mode).map(s => options?.cameraInterval?.(s) ?? s).map(s =>
      "between(n," + firstFrame(s.startMs) + "," + (firstFrame(s.endMs) - 1) + ")").join("+");
    const cropPrefix = options?.pipCrop && mode !== "split"
      // Fit the full head and collar into the circular aperture. The crop
      // lies entirely inside the scaled image, excluding the padded border.
      ? (options.pipFit ? "scale=928:1650,pad=1080:1920:76:28," : "") + validatePipCrop(options.pipCrop)
      : "";
    filters.push(`[src${mode}]${cropPrefix}scale=${w}:${h}[window${i}]`);
    filters.push("[art" + i + "][window" + i + "]overlay=" + x + ":" + y + ":enable='" + enable + "'[art" + (i + 1) + "]");
  });
  const last = "[art" + active.length + "]";
  if (underlay) filters.push(last + "[1:v]overlay=shortest=1[finished]");

  const videoOut = underlay ? "[finished]" : last;
  if (options?.audioKit) {
    const { mix, sfxPaths, bgmPath } = options.audioKit;
    const sfxInputOffset = nextInputIdx;
    for (const sfxPath of sfxPaths) {
      inputs.push("-i", sfxPath);
      nextInputIdx++;
    }
    let bgmInputIndex: number | null = null;
    if (bgmPath && mix.bgmInput !== null) {
      bgmInputIndex = nextInputIdx++;
      inputs.push("-i", bgmPath);
    }
    const audioFilters = remapAudioKitFilters(mix, {
      hasAudio,
      cutAudio: cut.audio,
      durationSec: options.durationSec ?? 1,
      sfxInputOffset,
      bgmInputIndex,
    });
    filters.push(...audioFilters);
    return [...inputs, "-filter_complex", filters.join(";"), "-map", videoOut, "-map", "[mixed]"];
  }

  const audio = "aformat=sample_rates=" + rate + ":channel_layouts=stereo";
  filters.push((hasAudio ? "[0:a]asetpts=PTS-STARTPTS," + audio + cut.audio : "anullsrc=r=48000:cl=stereo") + ",apad[voice]");
  const tracks = ["[voice]"];
  for (const shot of shots) {
    if (!shot.sfxHint) continue;
    const clip = sfx[shot.sfxHint];
    const id = nextInputIdx++;
    inputs.push("-i", soundPath(clip.file));
    const tag = "[sfx" + id + "]";
    const delay = shot.startMs + "|" + shot.startMs;
    filters.push("[" + id + ":a]" + audio + ",volume=" + clip.gain + ",afade=t=in:d=" + clip.fadeInMs / 1000 +
      ",afade=t=out:st=" + (clip.durationMs - clip.fadeOutMs) / 1000 + ":d=" + clip.fadeOutMs / 1000 +
      ",adelay=" + delay + ",apad" + tag);
    tracks.push(tag);
  }
  filters.push(tracks.join("") + "amix=inputs=" + tracks.length + ",volume=" + tracks.length +
    ",alimiter=limit=0.82:attack=5:release=50:level=0,atrim=start_sample=" + (rate * 0.005 - 1) +
    ",asetpts=PTS-STARTPTS[mix]");
  return [...inputs, "-filter_complex", filters.join(";"), "-map", videoOut, "-map", "[mix]"];
}

export async function render(
  board: unknown,
  video: string,
  out: string,
  alpha?: string,
  foreground?: Foreground,
  edit?: Edit,
  options: RenderOptions = {},
) {
  const checkedPaths = [video, out, ...(alpha ? [alpha] : []), ...(options.bgmPath ? [options.bgmPath] : [])];
  if (new Set(checkedPaths.map(p => resolve(p).toLowerCase())).size !== checkedPaths.length)
    throw Error("Input and output paths must differ");
  const timeline = productionBoard(board);
  const { seconds: length, audio } = inspect(video);
  const seconds = edit ? trimmedMs(edit, edit.startMs + edit.durationMs) / 1000 : length;
  if (timeline.totalDurationMs > seconds * 1000 + 1000 / fps) throw Error("Source ends before storyboard");
  const count = Math.round(seconds * fps);
  if (alpha) mkdirSync(dirname(alpha), { recursive: true });
  const preRollMs = foreground?.preRollMs ?? 0;
  const punchIntervals = foreground?.punchShots ? foreground.punchShots(timeline.resolvedShots) : undefined;
  await scratch(out, async dir => {
    const preparedAudio = options.audioKit === false ? undefined
      : await prepareAudioKitMix(timeline.resolvedShots, join(dir, "sfx"), options);
    const pattern = await frames(dir, count, i => {
      const ms = i * 1000 / fps;
      const activeShots = selectActiveShots(timeline.resolvedShots, ms, preRollMs);
      if (foreground?.drawLayers) return foreground.drawLayers(activeShots, ms);
      const shot = activeShots[activeShots.length - 1];
      return foreground ? foreground.draw(shot, ms) : artwork(shot, ms - (shot?.startMs ?? 0));
    });
    const art = ["-framerate", String(fps), "-i", pattern];
    if (alpha) ffmpeg(...art, "-c:v", "png", "-pix_fmt", "rgba", alpha);
    const encode = (audioKit?: PreparedAudioMix) => ffmpeg(
      ...(edit ? sourceArgs(edit) : []),
      "-i", video,
      ...art,
      ...composition(timeline.resolvedShots, !!audio, foreground?.windows, edit, {
        cameraMode: foreground?.cameraMode,
        cameraInterval: foreground?.cameraInterval,
        pipCrop: foreground?.pipCrop,
        pipFit: foreground?.pipFit,
        punchIntervals,
        audioKit,
        durationSec: count / fps,
        broll: options.broll,
      }),
      "-t", String(count / fps), "-c:v", "libx264", "-preset", "veryfast", "-crf", "17",
      "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", "-ar", String(rate), "-ac", "2", "-movflags", "+faststart", out,
    );
    try {
      encode(preparedAudio);
    } catch (error) {
      if (!preparedAudio?.bgmPath) throw error;
      console.warn("[milkfish/render] Encode failed with BGM. Retrying without BGM.", error);
      encode(await prepareAudioKitMix(timeline.resolvedShots, join(dir, "sfx"), { ...options, bgmPath: undefined }));
    }
  });
  const result = inspect(out);
  if (result.video.width !== width || result.video.height !== height || result.video.avg_frame_rate !== "30/1" ||
      result.video.codec_name !== "h264" || result.audio?.codec_name !== "aac" ||
      Math.abs(Number(result.video.nb_frames ?? 0) - count) > 1 || Math.abs(Number(result.audio.duration) - count / fps) > 0.08)
    throw Error("Unexpected output streams or duration");
  ffmpeg("-i", out, "-map", "0:v", "-map", "0:a", "-f", "null", "-");
  console.log(out, result.video.width, result.video.height, result.video.avg_frame_rate, count, result.seconds, result.audio.codec_name);
}
