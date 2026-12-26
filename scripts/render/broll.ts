import { existsSync, mkdirSync, statSync } from "node:fs";
import { resolve } from "node:path";
import type { DirectorShot } from "@milkfish/director";
import { MediaMemoryLibrary, type AspectRatioHint, type MediaKind, type MediaPlacement } from "@milkfish/media-memory";

export interface BrollOverlay {
  path: string;
  kind: MediaKind;
  startMs: number;
  endMs: number;
  placement: MediaPlacement;
  query: string;
  relativePath: string;
  score: number;
  /** Mandatory true so B-roll audio never pollutes spoken voiceover. */
  mute: true;
  inMs?: number;
}

export interface BrollResolveOptions {
  brollDir?: string;
  stateDir?: string;
  domain?: string;
  aspectRatio?: AspectRatioHint;
  minScore?: number;
  maxDurationMs?: number;
}

/**
 * Dense data/table cards must never have moving B-roll layered behind or on top of them.
 */
export const DENSE_DATA_EFFECTS = new Set([
  "payback-milestones",
  "guaranteed-split-bar",
  "withdrawal-summary-table",
  "model-benchmark-card",
  "workflow-pipeline-card",
  "insurance-metrics",
  "analogy-columns",
  "bar-compare-chart",
]);

export type BrollShotLike = Pick<DirectorShot, "startMs" | "endMs" | "effectId" | "mediaSlot">;

/**
 * Match director `mediaSlot` intents against a zero-copy local B-roll library.
 * Gracefully returns `[]` when `brollDir` is absent, empty, or has no high-confidence matches.
 */
export async function resolveBrollOverlays(
  shots: readonly BrollShotLike[],
  options: BrollResolveOptions = {},
): Promise<BrollOverlay[]> {
  if (!options.brollDir) return [];
  const rootDir = resolve(options.brollDir);
  if (!existsSync(rootDir) || !statSync(rootDir).isDirectory()) return [];

  const slots = shots.filter(s => s.mediaSlot?.query && !DENSE_DATA_EFFECTS.has(s.effectId));
  if (!slots.length) return [];

  const stateDir = options.stateDir ? resolve(options.stateDir) : undefined;
  if (stateDir) mkdirSync(stateDir, { recursive: true });

  const library = new MediaMemoryLibrary({ rootDir, ...(stateDir ? { stateDir } : {}) });
  try {
    await library.loadState();
  } catch {
    // Fresh library without prior state file is normal.
  }
  const scanned = await library.scan();
  if (scanned.index.totalFiles === 0) return [];

  const minScore = options.minScore ?? 10;
  const maxDurationMs = options.maxDurationMs ?? 3500;
  const usedPaths: string[] = [];
  const overlays: BrollOverlay[] = [];
  let lastEndMs = -1;

  for (const shot of slots) {
    const slot = shot.mediaSlot!;
    const startMs = Math.max(0, Math.round(shot.startMs));
    const maxEnd = Math.round(shot.endMs);
    if (startMs < lastEndMs || maxEnd - startMs < 600) continue;

    const match = library.match(
      {
        query: slot.query,
        domain: options.domain,
        aspectRatio: options.aspectRatio ?? "9:16",
        placement: "pip",
        excludePaths: usedPaths,
        maxCandidates: 3,
      },
      { minScore },
    );
    const best = match.candidates[0];
    if (!best || !existsSync(best.assetRef.path)) continue;

    const desiredDur = Math.min(slot.preferredDurationMs ?? 3200, maxDurationMs, maxEnd - startMs);
    const endMs = startMs + Math.max(600, Math.round(desiredDur));
    overlays.push({
      path: best.assetRef.path,
      kind: best.item.kind,
      startMs,
      endMs,
      placement: best.recommendedPlacement,
      query: slot.query,
      relativePath: best.item.relativePath,
      score: best.score,
      mute: true,
      ...(best.assetRef.inMs !== undefined ? { inMs: best.assetRef.inMs } : {}),
    });
    usedPaths.push(best.item.relativePath);
    lastEndMs = endMs;
  }

  return overlays;
}
