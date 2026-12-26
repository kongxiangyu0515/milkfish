import type { CompiledStoryboard } from "../storyboard";
import { validateSingleTrackTimeline } from "../sequence";
import { mapOverlay } from "./mapping";
import { scriptLiteral, shotMarkers } from "./shared";

export function exportStoryboardGsapTimeline(compiled: CompiledStoryboard): string {
  validateSingleTrackTimeline(compiled);
  const shots = compiled.resolvedShots.map((shot, index) => {
    const { enterMs, holdMs, exitMs } = shot.phaseBreakdown;
    return {
      start: shot.startMs / 1000, enter: enterMs / 1000, hold: holdMs / 1000, exit: exitMs / 1000,
      holdAt: (shot.startMs + enterMs) / 1000, exitAt: (shot.endMs - exitMs) / 1000,
      tokens: shot.palette.id === compiled.palette.id ? null : shot.palette.tokens,
      params: shot.mergedParams, overlay: mapOverlay(shot, "remotion"), markers: shotMarkers(shot, index), notes: shot.notes,
    };
  });
  return `// GSAP 3: createTimeline(container, gsap).play() with .milkfish-shot-1, .milkfish-shot-2, ...
export const title = ${scriptLiteral(compiled.storyboard.title)};
export const shots = ${scriptLiteral(shots)};

function applyPalette(element, tokens) {
  for (const [key, value] of Object.entries(tokens)) {
    const name = key.replace(/[A-Z]/g, c => "-" + c.toLowerCase());
    element.style.setProperty("--milkfish-" + name, value);
  }
}

export default function createTimeline(container, gsap = globalThis.gsap) {
  const tl = gsap.timeline({ paused: true });
  applyPalette(container, ${scriptLiteral(compiled.palette.tokens)});
  const reduced = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  shots.forEach((shot, index) => {
    const selector = ".milkfish-shot-" + (index + 1);
    const node = container.querySelector(selector);
    if (!node) throw new Error("Missing " + selector);
    if (shot.tokens) applyPalette(node, shot.tokens);
    gsap.set(node, { autoAlpha: reduced && index === 0 ? 1 : 0 });
    if (reduced) return;
    for (const marker of shot.markers) tl.addLabel(marker.label, marker.at);
    tl.fromTo(node, { autoAlpha: 0 }, {
      autoAlpha: 1, duration: shot.enter, ease: "none", immediateRender: false
    }, shot.start);
    if (shot.hold) tl.to(node, { autoAlpha: 1, duration: shot.hold, ease: "none" }, shot.holdAt);
    tl.to(node, { autoAlpha: 0, duration: shot.exit, ease: "none" }, shot.exitAt);
  });
  return tl;
}
`;
}
