import type { CompiledStoryboard } from "../storyboard";
import { validateSingleTrackTimeline } from "../sequence";

function srtTime(ms: number) {
  const t = Math.round(ms);
  const pad = (value: number, width = 2) => String(Math.floor(value)).padStart(width, "0");
  return pad(t / 3600000) + ":" + pad(t / 60000 % 60) + ":" + pad(t / 1000 % 60) + "," + pad(t % 1000, 3);
}

export function exportStoryboardSrtMarkers(compiled: CompiledStoryboard): string {
  validateSingleTrackTimeline(compiled);
  return compiled.resolvedShots.map((shot, i) => {
    const rows = shot.mergedParams.columns ?? shot.mergedParams.metrics;
    const cue = [shot.shotId, Array.isArray(rows) && rows.join(" | "), shot.effect.id, shot.sfxHint, shot.layoutMode, shot.overlay?.text, shot.overlay?.sticker?.nameZh, shot.notes].filter(Boolean).join(" · ").replace(/\s+/g, " ").trim();
    return [i + 1, srtTime(shot.startMs) + " --> " + srtTime(shot.endMs), cue, ""].join("\n");
  }).join("\n");
}
