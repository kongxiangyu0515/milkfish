import { spawnSync } from "node:child_process";
import { statSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import installer from "@ffmpeg-installer/ffmpeg";
import {
  buildAudioMix,
  cacheSfx,
  resolveSfxForBeat,
  SFX_CATALOG,
  type MixOptions,
  type SfxEvent,
  type SfxId,
} from "@milkfish/audio-kit";
import type { CompiledShot } from "@milkfish/schema";
import bank from "../../assets/sfx/index.json";

export const sfx = bank;
export const soundPath = (file: string) => fileURLToPath(new URL("../../assets/sfx/" + file, import.meta.url));
export const rate = 48000;
export const tau = Math.PI * 2;

export function writeWave(path: string, ms: number, sample: (seconds: number) => number) {
  const n = Math.round(rate * ms / 1000);
  const wav = Buffer.alloc(44 + 2 * n);
  wav.write("RIFF");
  wav.writeUInt32LE(wav.length - 8, 4);
  wav.write("WAVEfmt ", 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(rate, 24);
  wav.writeUInt32LE(rate * 2, 28);
  wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write("data", 36);
  wav.writeUInt32LE(2 * n, 40);
  for (let i = 0; i < n; i++) {
    const envelope = Math.min(1, i / 96, (n - 1 - i) / 480);
    wav.writeInt16LE(Math.round(32000 * envelope * Math.tanh(sample(i / rate))), 44 + 2 * i);
  }
  writeFileSync(path, wav);
}

export interface AudioKitRenderOptions {
  domain?: string;
  bgmPath?: string;
  bgmGainDb?: number;
  bgmDuckDb?: number;
  /** Keep SFX subtle under spoken narration (-17 to -22 dB below -14 LUFS voice). Default true. */
  restrained?: boolean;
}

export interface PreparedAudioMix {
  events: SfxEvent[];
  mix: ReturnType<typeof buildAudioMix>;
  sfxPaths: string[];
  bgmPath?: string;
}

const riskPattern = /风险|不保证|并非保证|亏损|损失|免责|除外|断单|撤销|不代表|不等于|以.{0,12}为准/;

function inferShotBeatIntent(shot: CompiledShot, restrained: boolean, domain: string): string {
  const id = shot.effect.id;
  const notes = shot.notes ?? "";
  if (id === "hook-title-card") return "impact";
  if (id === "withdrawal-summary-table") return "summary";
  if (id === "payback-milestones") return "reveal";
  if (id === "guaranteed-split-bar") return restrained ? "overview" : "money";
  if (id === "model-benchmark-card") return "compare";
  if (id === "workflow-pipeline-card") return "code";
  if (id === "talking-points-rail") return "explain";
  if (id === "insurance-metrics") return restrained ? "summary" : "money";
  if (id === "analogy-columns") return "analogy";
  if (id === "bar-compare-chart") return "compare";
  if (id === "step-flow-cards") return "list";
  if (id === "quote-spotlight-card") return "quote";
  if (id === "host-evidence-dock") return "transition";
  if (id === "keyword-callout") {
    if (riskPattern.test(notes)) return restrained && domain === "finance-insurance" ? "quote" : "risk";
    return restrained && domain === "finance-insurance" ? "focus" : "evidence";
  }
  if (shot.sfxHint === "impact-boom") return "impact";
  if (shot.sfxHint === "whoosh") return "transition";
  if (shot.sfxHint === "pop") return "list";
  return "focus";
}

/**
 * Resolve deterministic 12-SFX cues from @milkfish/audio-kit with consecutive collision avoidance.
 * Respects silent shots (no sfxHint) and keeps broadcast gain restrained under narration.
 */
export function resolveRenderSfxEvents(
  shots: readonly CompiledShot[],
  options: Pick<AudioKitRenderOptions, "domain" | "restrained"> = {},
): SfxEvent[] {
  const domain = options.domain ?? "";
  const restrained = options.restrained ?? true;
  const events: SfxEvent[] = [];
  let previousSfx: SfxId | null = null;
  for (const shot of shots) {
    if (!shot.sfxHint) continue;
    if (events.length >= 256) break;
    const intent = inferShotBeatIntent(shot, restrained, domain);
    const resolved = resolveSfxForBeat({
      intent,
      domain: restrained && domain === "finance-insurance" ? "" : domain,
      previousSfx,
    });
    if (!resolved) continue;
    const spec = SFX_CATALOG[resolved];
    const atMs = Math.max(0, Math.min(86400000, Math.round(shot.startMs)));
    const gainDb = restrained ? Math.min(spec.gainDb - 5, -18) : spec.gainDb;
    events.push({
      id: resolved,
      atMs,
      gainDb,
      fadeInMs: 2,
      fadeOutMs: Math.min(18, spec.durationMs - 2),
    });
    previousSfx = resolved;
  }
  return events;
}

// Decode the whole selected stream once before frames/alpha. Metadata and a
// short prefix alone miss empty streams and corruption late in the file.
export function probeBgmFile(bgmPath: string) {
  const resolvedPath = resolve(bgmPath);
  try {
    if (!statSync(resolvedPath).isFile()) return { valid: false, reason: "Not a regular file: " + resolvedPath };
    const check = spawnSync(process.env.FFMPEG_PATH || installer.path, [
      "-v", "error", "-xerror", "-abort_on", "empty_output", "-i", resolvedPath,
      "-map", "0:a:0", "-f", "null", "-",
    ], { encoding: "utf8", windowsHide: true, timeout: 30000 });
    if (check.status === 0 && !check.stderr.trim()) return { valid: true, resolvedPath };
    return { valid: false, reason: "Missing or undecodable audio stream: " + resolvedPath };
  } catch {
    return { valid: false, reason: "Cannot read BGM: " + resolvedPath };
  }
}

export async function prepareAudioKitMix(
  shots: readonly CompiledShot[],
  sfxCacheDir: string,
  options: AudioKitRenderOptions = {},
): Promise<PreparedAudioMix> {
  const events = resolveRenderSfxEvents(shots, options);
  let bgmPath: string | undefined;
  let bgm: MixOptions["bgm"];
  if (options.bgmPath) {
    const probed = probeBgmFile(options.bgmPath);
    if (probed.valid && probed.resolvedPath) {
      bgmPath = probed.resolvedPath;
      bgm = {
        ...(options.bgmGainDb !== undefined ? { gainDb: options.bgmGainDb } : {}),
        ...(options.bgmDuckDb !== undefined ? { duckDb: options.bgmDuckDb } : {}),
      };
    } else {
      console.warn("[milkfish/audio] Skipping invalid BGM:", probed.reason);
    }
  }
  const mix = buildAudioMix({ events, bgm });
  const sfxPaths: string[] = [];
  for (const cue of mix.sfxInputs) {
    sfxPaths.push(await cacheSfx(cue.id, sfxCacheDir));
  }
  return { events, mix, sfxPaths, bgmPath };
}

export function remapAudioKitFilters(
  mix: ReturnType<typeof buildAudioMix>,
  params: {
    hasAudio: boolean;
    cutAudio: string;
    durationSec: number;
    sfxInputOffset: number;
    bgmInputIndex: number | null;
  },
): string[] {
  const { hasAudio, cutAudio, durationSec, sfxInputOffset, bgmInputIndex } = params;
  const safeDuration = Number.isFinite(durationSec) && durationSec > 0 ? durationSec.toFixed(3) : "1.000";
  return mix.filters.map((filter, idx) => {
    if (idx === 0) {
      if (hasAudio) {
        return filter.replace(/^\[0:a:0\]/, `[0:a:0]asetpts=PTS-STARTPTS${cutAudio ? `,aresample=${rate}${cutAudio}` : ""},`);
      }
      return filter.replace(/^\[0:a:0\]/, `anullsrc=r=${rate}:cl=stereo,atrim=0:${safeDuration},`);
    }
    if (idx <= mix.sfxInputs.length) {
      const cue = mix.sfxInputs[idx - 1]!;
      const actualIdx = sfxInputOffset + (idx - 1);
      return filter.replace(`[${cue.index}:a:0]`, `[${actualIdx}:a:0]`);
    }
    if (mix.bgmInput !== null && bgmInputIndex !== null) {
      return filter.replace(`[${mix.bgmInput}:a:0]`, `[${bgmInputIndex}:a:0]`);
    }
    return filter;
  });
}
