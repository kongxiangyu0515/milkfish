import type { PaletteSpec, StoryboardShot } from "@milkfish/schema";

export type PaletteMode = "all" | PaletteSpec["mode"];

export function filterPalettes(palettes: readonly PaletteSpec[], mode: PaletteMode) {
  return palettes.filter((p) => mode === "all" || p.mode === mode);
}

export function stepFrame(
  timeMs: number,
  frames: number,
  fps: number,
  durationMs: number,
) {
  // Keep fractional milliseconds between steps to avoid drift at e.g. 30 fps.
  return Math.max(0, Math.min(durationMs, timeMs + (frames * 1000) / fps));
}

export function isEditing(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  if (target instanceof HTMLInputElement)
    return target.type !== "range" || target.dataset.timelineScrubber !== "true";
  return !!target.closest("textarea,select");
}

export function frameShortcut(
  event: Pick<KeyboardEvent, "key" | "target" | "shiftKey">,
) {
  if (isEditing(event.target)) return 0;
  const count = event.shiftKey ? 10 : 1;
  if (event.key === "ArrowLeft") return -count;
  if (event.key === "ArrowRight") return count;
  return 0;
}

// The compiler accepts layered boards. Only the editor needs a single track.
export function isSingleTrack(shots: readonly StoryboardShot[]) {
  return shots.every(
    ({ startMs, endMs }, i) =>
      startMs >= (shots[i - 1]?.endMs ?? 0) &&
      endMs > startMs &&
      Number.isFinite(endMs),
  );
}

export function retimeShots(
  shots: StoryboardShot[],
  index: number,
  startMs: number,
  duration: number,
  ripple: boolean,
) {
  if (!isSingleTrack(shots)) return shots;
  const endMs = startMs + duration;
  const delta = endMs - shots[index]!.endMs;
  const updated = shots.map((shot, i) => {
    if (i === index) return { ...shot, startMs, endMs };
    if (i < index || !ripple || !delta) return shot;
    return {
      ...shot,
      startMs: shot.startMs + delta,
      endMs: shot.endMs + delta,
    };
  });
  return isSingleTrack(updated) ? updated : shots;
}

export function durationLimit(
  shots: StoryboardShot[],
  index: number,
  maxMs: number,
  ripple: boolean,
) {
  const next = shots[index + 1];
  return ripple || !next
    ? maxMs
    : Math.min(maxMs, next.startMs - shots[index]!.startMs);
}
