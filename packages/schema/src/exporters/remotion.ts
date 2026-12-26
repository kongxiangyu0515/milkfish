import type { CompiledStoryboard } from "../storyboard";
import { validateSingleTrackTimeline } from "../sequence";
import { mapOverlay } from "./mapping";

export function exportStoryboardRemotionTsx(compiled: CompiledStoryboard): string {
  validateSingleTrackTimeline(compiled);
  const { storyboard, resolvedShots, totalDurationMs } = compiled;
  const frame = (ms: number) => Math.round((ms / 1000) * storyboard.fps);
  const sequences = resolvedShots.map((shot, i) => {
    const start = frame(shot.startMs);
    const duration = frame(shot.endMs) - start;
    if (duration <= 0) throw new Error(shot.shotId + ": span collapses to zero frames");
    return `    <Sequence from={${start}} durationInFrames={${duration}}>
      <Shot shot={shots[${i}]} />
    </Sequence>`;
  });
  const shots = resolvedShots.map(s => ({
    shotId: s.shotId, effectId: s.effect.id, palette: s.palette, params: s.mergedParams,
    timing: s.effect.timing, durationMs: s.durationMs, overlay: mapOverlay(s, "remotion"), notes: s.notes,
  }));
  const { title, fps, aspectRatio } = storyboard;
  return `import * as React from "react";
import { Sequence } from "remotion";

export const composition = ${JSON.stringify({ title, fps, aspectRatio, durationInFrames: frame(totalDurationMs) })};
export const shots = ${JSON.stringify(shots, null, 2)} as const;

// Replace this marker with your effect renderer.
function Shot({ shot }: { shot: { effectId: string; notes?: string } }) {
  return <div>{shot.notes || shot.effectId}</div>;
}

export default function Storyboard() {
  return <>
${sequences.join("\n")}
  </>;
}
`;
}
