import { readFile, stat } from "node:fs/promises";
import { hashFileContent, sha256Text, writeFileAtomic } from "./security.js";
import type {
  BatchCheckpoint,
  BatchCheckpointEntry,
  BatchDomain,
  DiscoveredBatchJob,
  RenderPresetId,
  ThemeKitId,
} from "./types.js";

export const CHECKPOINT_FILENAME = "batch-checkpoint.json";

export interface BatchConfigFingerprintInput {
  domain: BatchDomain;
  theme: ThemeKitId;
  renderPreset: RenderPresetId;
  brollDir?: string;
  trimSilence: boolean;
  dryRun: boolean;
  strictCompliance: boolean;
}

export function computeConfigHash(config: BatchConfigFingerprintInput): string {
  return sha256Text(
    JSON.stringify({
      domain: config.domain,
      theme: config.theme,
      renderPreset: config.renderPreset,
      brollDir: config.brollDir ?? null,
      trimSilence: config.trimSilence,
      dryRun: config.dryRun,
      strictCompliance: config.strictCompliance,
    }),
  );
}

/**
 * Computes a deterministic content fingerprint for a batch job using SHA-256 hashes of
 * its source files (script + video) combined with the effective pipeline config hash.
 * Any edit to source content or pipeline options invalidates the fingerprint.
 */
export async function computeJobFingerprint(
  job: DiscoveredBatchJob,
  configHash: string,
): Promise<string> {
  const [scriptHash, videoHash] = await Promise.all([
    job.scriptPath ? hashFileContent(job.scriptPath) : Promise.resolve(null),
    job.videoPath ? hashFileContent(job.videoPath) : Promise.resolve(null),
  ]);

  return sha256Text(
    JSON.stringify({
      version: 2,
      hashMode: "full-stream-sha256",
      jobId: job.jobId,
      mode: job.mode,
      scriptKind: job.scriptKind ?? null,
      scriptHash,
      videoHash,
      configHash,
    }),
  );
}

export async function loadCheckpoint(checkpointPath: string): Promise<BatchCheckpoint | null> {
  try {
    const raw = await readFile(checkpointPath, "utf8");
    const parsed = JSON.parse(raw.replace(/^\uFEFF/, "")) as Partial<BatchCheckpoint>;
    if (parsed?.version !== 1 || !parsed.entries || typeof parsed.entries !== "object") {
      return null;
    }
    return {
      version: 1,
      inputDir: String(parsed.inputDir ?? ""),
      outputDir: String(parsed.outputDir ?? ""),
      configHash: String(parsed.configHash ?? ""),
      updatedAt: String(parsed.updatedAt ?? ""),
      entries: parsed.entries as Record<string, BatchCheckpointEntry>,
    };
  } catch {
    return null;
  }
}

export async function saveCheckpointAtomic(
  checkpointPath: string,
  checkpoint: BatchCheckpoint,
): Promise<void> {
  const payload: BatchCheckpoint = {
    ...checkpoint,
    version: 1,
    updatedAt: new Date().toISOString(),
  };
  await writeFileAtomic(checkpointPath, JSON.stringify(payload, null, 2) + "\n");
}

async function fileExists(filePath: string | undefined): Promise<boolean> {
  if (!filePath) return false;
  try {
    const info = await stat(filePath);
    return info.isFile();
  } catch {
    return false;
  }
}

/**
 * Determines whether a previously completed job can be safely skipped during `--resume`.
 * Requires:
 *  1. Previous status was `"succeeded"`.
 *  2. Current source content + config fingerprint matches the checkpoint entry exactly.
 *  3. Required output artifact(s) still exist on disk.
 */
export async function canResumeJob(
  entry: BatchCheckpointEntry | undefined,
  currentFingerprint: string,
  job: DiscoveredBatchJob,
  dryRun: boolean,
): Promise<boolean> {
  if (!entry) return false;
  if (entry.status !== "succeeded") return false;
  if (entry.fingerprint !== currentFingerprint) return false;

  if (!(await fileExists(entry.artifacts.storyboardJson))) {
    return false;
  }
  if (!dryRun && job.mode === "paired" && !(await fileExists(entry.artifacts.renderedMp4))) {
    return false;
  }
  return true;
}
