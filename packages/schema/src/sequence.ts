import type { CompiledShot, CompiledStoryboard } from "./storyboard";

export type SequenceFrameResolution = { globalTimeMs: number; totalDurationMs: number } & (
  | { status: "active"; shotIndex: number; localTimeMs: number; activeShot: CompiledShot }
  | { status: "idle"; shotIndex: -1; localTimeMs: 0; activeShot: null; nextShotIndex: number | null }
);

export function validateSingleTrackTimeline({ resolvedShots, totalDurationMs }: CompiledStoryboard): void {
  if (!Number.isFinite(totalDurationMs) || totalDurationMs < 0) throw new Error("Invalid total duration");
  let previousEnd = 0;
  for (const { shotId, startMs, endMs } of resolvedShots) {
    if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || startMs < 0 ||
        endMs <= startMs || endMs > totalDurationMs) {
      throw new Error(shotId + ": invalid single-track interval");
    }
    if (startMs < previousEnd) throw new Error(shotId + ": single-track shots must be chronological and non-overlapping");
    previousEnd = endMs;
  }
}

export function resolveSequenceFrame(compiled: CompiledStoryboard, timeMs: number): SequenceFrameResolution {
  if (!Number.isFinite(timeMs)) throw new Error("globalTimeMs must be finite");
  validateSingleTrackTimeline(compiled);
  const { resolvedShots, totalDurationMs } = compiled;
  const globalTimeMs = Math.max(0, Math.min(timeMs, totalDurationMs));
  const clock = { globalTimeMs, totalDurationMs };
  for (const [shotIndex, activeShot] of resolvedShots.entries()) {
    if (globalTimeMs < activeShot.startMs) {
      return { ...clock, status: "idle", activeShot: null, shotIndex: -1, localTimeMs: 0, nextShotIndex: shotIndex };
    }
    const terminal = globalTimeMs === totalDurationMs && activeShot.endMs === totalDurationMs;
    if (globalTimeMs < activeShot.endMs || terminal) {
      return { ...clock, status: "active", activeShot, shotIndex,
        localTimeMs: terminal ? activeShot.durationMs : globalTimeMs - activeShot.startMs };
    }
  }
  return { ...clock, status: "idle", activeShot: null, shotIndex: -1, localTimeMs: 0, nextShotIndex: null };
}
