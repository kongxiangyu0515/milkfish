import type { CompiledStoryboard } from "../storyboard";
import { validateSingleTrackTimeline } from "../sequence";
import { mapOverlay } from "./mapping";
import { clamp } from "../timing";
import { PALETTE_TOKEN_KEYS, PaletteTokensSchema, type PaletteSpec } from "../palette";

function cssTokens(palette: PaletteSpec) {
  const tokens = PaletteTokensSchema.parse(palette.tokens);
  return PALETTE_TOKEN_KEYS.map(key => {
    const name = key.replace(/[A-Z]/g, letter => "-" + letter.toLowerCase());
    return `  --milkfish-${name}: ${tokens[key]};`;
  }).join("\n");
}

// Only numeric indices enter selectors. Keep arbitrary labels inside one safe comment.
function cssComment(value: string) {
  return value.replace(/\*\//g, "* /").replace(/</g, "\\3c ").replace(/[\x00-\x1f\x7f]/g, " ");
}

export function exportStoryboardCssTimeline(compiled: CompiledStoryboard): string {
  validateSingleTrackTimeline(compiled);
  const blocks = [`/* ${cssComment(compiled.storyboard.title)} — ${compiled.totalDurationMs}ms */
:root {
${cssTokens(compiled.palette)}
}`];
  const selectors: string[] = [];
  for (const [index, shot] of compiled.resolvedShots.entries()) {
    const name = "milkfish-shot-" + (index + 1);
    selectors.push("." + name);
    const { startMs, endMs, phaseBreakdown: p } = shot;
    const percent = (ms: number) => Number((100 * clamp(ms / (endMs - startMs))).toFixed(6));
    const frames = new Map([[0, 0], [percent(p.enterMs), 1], [percent(p.enterMs + p.holdMs), 1]]);
    if (p.exitMs > 0) frames.set(100, 0);
    const rules = Array.from(frames, ([at, opacity]) =>
      `  ${at}% { visibility: visible; opacity: ${opacity}; }`).join("\n");
    const override = shot.palette.id === compiled.palette.id ? "" : cssTokens(shot.palette) + "\n";
    if (shot.beatId) blocks.push("/* " + cssComment(JSON.stringify(shot.mergedParams)) + " */");
    if (shot.overlay || shot.sfxHint || shot.layoutMode) blocks.push("/* " + cssComment(JSON.stringify(mapOverlay(shot, "remotion"))) + " */");
    blocks.push(`/* ${cssComment(shot.shotId)} · ${cssComment(shot.effect.id)} · ${startMs}ms – ${endMs}ms */
.${name} {
${override}  visibility: hidden;
  animation: ${name} ${endMs - startMs}ms linear ${startMs}ms;
}
@keyframes ${name} {
${rules}
}`);
  }
  if (selectors.length) {
    blocks.push(`@media (prefers-reduced-motion: reduce) {
  ${selectors.join(",\n  ")} { animation: none; }
  ${selectors[0]} { visibility: visible; opacity: 1; }
}`);
  }
  return blocks.join("\n\n") + "\n";
}
