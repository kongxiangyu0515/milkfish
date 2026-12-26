import { clamp } from "../timing";
import type { CompiledShot } from "../storyboard";
import type { MotionBeat } from "../effect";

export const canvasSizes = {
  "16:9": { width: 1920, height: 1080 },
  "9:16": { width: 1080, height: 1920 },
  "1:1": { width: 1080, height: 1080 },
};
// Map the beat's position inside its original phase onto the stretched phase.
export function beatTimeMs(shot: CompiledShot, beat: MotionBeat) {
  const t = shot.effect.timing;
  const p = shot.phaseBreakdown;
  const original = t.enterMs + t.holdMs + t.exitMs;
  const phases = {
    enter: [0, t.enterMs, 0, p.enterMs],
    hold: [t.enterMs, t.holdMs, p.enterMs, p.holdMs],
    exit: [original - t.exitMs, t.exitMs, shot.durationMs - p.exitMs, p.exitMs],
  } as const;
  const [start, length, actualStart, actualLength] = phases[beat.phase];
  const fraction = length ? clamp((original * beat.atPercent / 100 - start) / length) : 0;
  return shot.startMs + actualStart + fraction * actualLength;
}
// ExtendScript treats Unicode line separators as source line breaks.
export function scriptLiteral(value: unknown) {
  return JSON.stringify(value).replace(/</g, "\\u003c").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
}

export function shotMarkers(shot: CompiledShot, index: number) {
  const name = `${index + 1}: ${shot.shotId} · ${shot.effect.id}`;
  return [
    { at: shot.startMs / 1000, label: name },
    ...shot.effect.motionBeats.map((beat, i) => ({
      at: clamp(beatTimeMs(shot, beat), shot.startMs, shot.endMs) / 1000,
      label: `${name} · ${i + 1} ${beat.phase} · ${beat.description}`,
    })),
  ];
}
