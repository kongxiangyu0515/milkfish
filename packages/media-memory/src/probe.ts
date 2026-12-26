import { execFile } from "node:child_process";
import { access, mkdir } from "node:fs/promises";
import { basename, join } from "node:path";
import { promisify } from "node:util";
import { classifyAspectRatioDimensions } from "./semantics.js";
import type {
  BatchProbeResult,
  FrameProbeAdapter,
  FrameSample,
  IndexedMediaItem,
  MediaMatchCandidate,
  ProbeInspectOptions,
  ProbeInspectionResult,
  ProbeMetadata,
} from "./types.js";

const execFileAsync = promisify(execFile);

export const DEFAULT_MAX_PROBE_CANDIDATES = 3;
export const HARD_MAX_PROBE_CANDIDATES = 5;
export const MAX_FRAMES_PER_ASSET = 3;
export const DEFAULT_THUMBNAIL_WIDTH = 320;

function clampFrameCount(count?: number): number {
  const n = Math.floor(count ?? MAX_FRAMES_PER_ASSET);
  return Math.max(1, Math.min(MAX_FRAMES_PER_ASSET, n));
}

/**
 * Computes 1..3 representative timestamps (at ~20%, 50%, 80% of clip duration) for quick visual inspection.
 */
export function computeSampleTimestampsMs(
  durationMs: number | undefined,
  frameCount: number,
  explicit?: number[],
): number[] {
  const count = clampFrameCount(frameCount);
  if (explicit && explicit.length > 0) {
    return explicit.slice(0, MAX_FRAMES_PER_ASSET).map((t) => Math.max(0, Math.round(t)));
  }

  const effectiveDuration = durationMs && durationMs > 0 ? durationMs : 6000;
  if (count === 1) {
    return [Math.round(effectiveDuration * 0.5)];
  }
  if (count === 2) {
    return [Math.round(effectiveDuration * 0.25), Math.round(effectiveDuration * 0.75)];
  }
  return [
    Math.round(effectiveDuration * 0.2),
    Math.round(effectiveDuration * 0.5),
    Math.round(effectiveDuration * 0.8),
  ];
}

function formatSecondsArg(ms: number): string {
  return (Math.max(0, ms) / 1000).toFixed(3);
}

/**
 * Built-in zero-dependency safe probe adapter.
 * Never spawns external binaries or writes thumbnails; verifies readability and produces
 * deterministic inspection plans + planned ffprobe/ffmpeg commands.
 */
export class DryRunProbe implements FrameProbeAdapter {
  readonly name = "dry-run-probe";
  private readonly defaultDurationMs: number;
  private readonly verifyReadable: boolean;

  constructor(options: { defaultDurationMs?: number; verifyReadable?: boolean } = {}) {
    this.defaultDurationMs = options.defaultDurationMs ?? 6000;
    this.verifyReadable = options.verifyReadable ?? true;
  }

  async inspectAsset(
    item: IndexedMediaItem,
    options: ProbeInspectOptions = {},
  ): Promise<ProbeInspectionResult> {
    const warnings: string[] = [];
    if (this.verifyReadable) {
      try {
        await access(item.absolutePath);
      } catch {
        warnings.push(`Source asset not readable on disk: ${item.absolutePath}`);
      }
    }

    const frameCount = item.kind === "image" ? 1 : clampFrameCount(options.frameCount);
    const thumbnailWidth = Math.max(64, Math.min(640, options.thumbnailWidth ?? DEFAULT_THUMBNAIL_WIDTH));
    const outputDir = options.outputDir ?? ".milkfish-probe-cache";
    const nowIso = new Date().toISOString();

    const durationMs = item.kind === "video" ? (item.probeMeta?.durationMs ?? this.defaultDurationMs) : undefined;
    const timestamps =
      item.kind === "image"
        ? [0]
        : computeSampleTimestampsMs(durationMs, frameCount, options.timestampsMs);

    const safeStem = basename(item.relativePath).replace(/[^a-zA-Z0-9._-]/g, "_");
    const commandLog: string[] = [
      `ffprobe -v error -show_streams -show_format -of json "${item.absolutePath}"`,
    ];

    const frames: FrameSample[] = timestamps.map((ts, idx) => {
      const outFile = join(outputDir, `${item.id}_${safeStem}_f${idx + 1}.jpg`);
      if (item.kind === "video") {
        commandLog.push(
          `ffmpeg -hide_banner -loglevel error -ss ${formatSecondsArg(ts)} -i "${item.absolutePath}" -frames:v 1 -vf scale=${thumbnailWidth}:-2 -q:v 5 "${outFile}"`,
        );
      } else {
        commandLog.push(
          `ffmpeg -hide_banner -loglevel error -i "${item.absolutePath}" -vf scale=${thumbnailWidth}:-2 -q:v 5 "${outFile}"`,
        );
      }
      return {
        timestampMs: ts,
        outputPath: outFile,
        width: thumbnailWidth,
        dryRun: true,
      };
    });

    const metadata: ProbeMetadata = {
      width: item.probeMeta?.width,
      height: item.probeMeta?.height,
      durationMs,
      aspectRatio: item.probeMeta?.aspectRatio ?? item.inferredAspectRatio,
      hasAudio: item.kind === "video" ? (item.probeMeta?.hasAudio ?? true) : false,
      codec: item.probeMeta?.codec,
      probedAt: nowIso,
    };

    return {
      assetPath: item.absolutePath,
      relativePath: item.relativePath,
      kind: item.kind,
      metadata,
      frames,
      warnings,
      dryRun: true,
      commandLog,
    };
  }
}

export interface FfmpegFrameProbeOptions {
  ffprobePath?: string;
  ffmpegPath?: string;
  defaultTimeoutMs?: number;
}

async function resolveBinaryPath(
  explicit: string | undefined,
  envKey: "FFPROBE_PATH" | "FFMPEG_PATH",
  installerPkg: "@ffprobe-installer/ffprobe" | "@ffmpeg-installer/ffmpeg",
  fallbackName: "ffprobe" | "ffmpeg",
): Promise<string> {
  if (explicit) return explicit;
  const fromEnv = process.env[envKey];
  if (fromEnv) return fromEnv;
  try {
    const pkgName: string = installerPkg;
    const mod = (await import(pkgName)) as { default?: { path?: string }; path?: string };
    const candidate = mod.default?.path ?? mod.path;
    if (candidate) return candidate;
  } catch {
    // Optional dependency not installed; fall back to PATH binary
  }
  return fallbackName;
}

interface RawFfprobeStream {
  codec_type?: string;
  codec_name?: string;
  width?: number;
  height?: number;
  duration?: string;
}

interface RawFfprobeJson {
  streams?: RawFfprobeStream[];
  format?: { duration?: string };
}

/**
 * Real on-demand `ffprobe` + `ffmpeg` adapter.
 * Extracts metadata and 1..3 small thumbnails into `outputDir` without touching source files.
 */
export class FfmpegFrameProbe implements FrameProbeAdapter {
  readonly name = "ffmpeg-frame-probe";
  private readonly options: FfmpegFrameProbeOptions;

  constructor(options: FfmpegFrameProbeOptions = {}) {
    this.options = options;
  }

  async inspectAsset(
    item: IndexedMediaItem,
    options: ProbeInspectOptions = {},
  ): Promise<ProbeInspectionResult> {
    const timeoutMs = options.timeoutMs ?? this.options.defaultTimeoutMs ?? 15000;
    const frameCount = item.kind === "image" ? 1 : clampFrameCount(options.frameCount);
    const thumbnailWidth = Math.max(64, Math.min(640, options.thumbnailWidth ?? DEFAULT_THUMBNAIL_WIDTH));
    const outputDir = options.outputDir ?? join(".milkfish-probe-cache", item.id);
    const ffprobeBin = await resolveBinaryPath(
      this.options.ffprobePath,
      "FFPROBE_PATH",
      "@ffprobe-installer/ffprobe",
      "ffprobe",
    );
    const ffmpegBin = await resolveBinaryPath(
      this.options.ffmpegPath,
      "FFMPEG_PATH",
      "@ffmpeg-installer/ffmpeg",
      "ffmpeg",
    );

    const warnings: string[] = [];
    const commandLog: string[] = [];
    const probeArgs = [
      "-v",
      "error",
      "-show_streams",
      "-show_format",
      "-of",
      "json",
      item.absolutePath,
    ];
    commandLog.push(`${ffprobeBin} ${probeArgs.join(" ")}`);

    const { stdout } = await execFileAsync(ffprobeBin, probeArgs, {
      timeout: timeoutMs,
      windowsHide: true,
      encoding: "utf8",
    });

    const parsed = JSON.parse(stdout) as RawFfprobeJson;
    const streams = parsed.streams ?? [];
    const videoStream = streams.find((s) => s.codec_type === "video");
    const audioStream = streams.find((s) => s.codec_type === "audio");

    const width = videoStream?.width;
    const height = videoStream?.height;
    const rawDurationSec = Number(videoStream?.duration ?? parsed.format?.duration);
    const durationMs =
      item.kind === "video" && Number.isFinite(rawDurationSec) && rawDurationSec > 0
        ? Math.round(rawDurationSec * 1000)
        : undefined;

    if (width && height && Math.min(width, height) < 720) {
      warnings.push(`Low resolution asset detected (${width}x${height})`);
    }
    if (audioStream) {
      warnings.push("Asset contains audio stream; enforce mute=true when inserting as B-roll");
    }

    const metadata: ProbeMetadata = {
      width,
      height,
      durationMs,
      aspectRatio: classifyAspectRatioDimensions(width, height),
      hasAudio: Boolean(audioStream),
      codec: videoStream?.codec_name,
      probedAt: new Date().toISOString(),
    };

    await mkdir(outputDir, { recursive: true });
    const timestamps =
      item.kind === "image"
        ? [0]
        : computeSampleTimestampsMs(durationMs, frameCount, options.timestampsMs);

    const frames: FrameSample[] = [];
    for (let i = 0; i < timestamps.length; i++) {
      const ts = timestamps[i]!;
      const outPath = join(outputDir, `${item.id}_f${i + 1}.jpg`);
      const ffmpegArgs =
        item.kind === "video"
          ? [
              "-hide_banner",
              "-loglevel",
              "error",
              "-y",
              "-ss",
              formatSecondsArg(ts),
              "-i",
              item.absolutePath,
              "-frames:v",
              "1",
              "-vf",
              `scale=${thumbnailWidth}:-2`,
              "-q:v",
              "5",
              outPath,
            ]
          : [
              "-hide_banner",
              "-loglevel",
              "error",
              "-y",
              "-i",
              item.absolutePath,
              "-vf",
              `scale=${thumbnailWidth}:-2`,
              "-q:v",
              "5",
              outPath,
            ];

      commandLog.push(`${ffmpegBin} ${ffmpegArgs.join(" ")}`);
      await execFileAsync(ffmpegBin, ffmpegArgs, {
        timeout: timeoutMs,
        windowsHide: true,
      });

      frames.push({
        timestampMs: ts,
        outputPath: outPath,
        width: thumbnailWidth,
        dryRun: false,
      });
    }

    return {
      assetPath: item.absolutePath,
      relativePath: item.relativePath,
      kind: item.kind,
      metadata,
      frames,
      warnings,
      dryRun: false,
      commandLog,
    };
  }
}

export interface ProbeTopCandidatesOptions extends ProbeInspectOptions {
  /** Probe adapter (defaults to safe built-in DryRunProbe). */
  adapter?: FrameProbeAdapter;
  /** Maximum top candidates to inspect (default 3, hard-capped at 5 to forbid full-library decoding). */
  maxProbeCount?: number;
  /** Whether to write discovered metadata back onto each candidate's IndexedMediaItem (default true). */
  cacheMetadataOnItem?: boolean;
}

/**
 * On-demand candidate inspector: strictly probes ONLY Top-K (default Top-3, hard max 5)
 * matched candidates instead of decoding thousands of library files upfront.
 */
export async function probeTopCandidates(
  candidates: readonly MediaMatchCandidate[],
  options: ProbeTopCandidatesOptions = {},
): Promise<BatchProbeResult> {
  const adapter = options.adapter ?? new DryRunProbe();
  const requested = options.maxProbeCount ?? DEFAULT_MAX_PROBE_CANDIDATES;
  const maxProbeCap = Math.max(1, Math.min(HARD_MAX_PROBE_CANDIDATES, Math.floor(requested)));
  const cacheMetadataOnItem = options.cacheMetadataOnItem ?? true;

  const selected = candidates.slice(0, maxProbeCap);
  const probed: ProbeInspectionResult[] = [];

  for (const candidate of selected) {
    const result = await adapter.inspectAsset(candidate.item, options);
    if (cacheMetadataOnItem) {
      candidate.item.probeMeta = result.metadata;
    }
    probed.push(result);
  }

  return {
    probed,
    skippedCount: Math.max(0, candidates.length - selected.length),
    maxProbeCap,
  };
}
