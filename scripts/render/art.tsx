import { motion, type TimingProfile } from "./motion";
import { FONT_BODY } from "./distill";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { getEffectModule, OverlayArt, REGISTRY } from "@milkfish/catalog";
import {
  checkParamKeys, compileStoryboard, StoryboardSpecSchema, validateSingleTrackTimeline,
  type CompiledShot,
} from "@milkfish/schema";

export const width = 1080, height = 1920, fps = 30;
export const windows = {
  "pip-br": { x: 660, y: 1110, w: 252, h: 448 },
  "pip-bl": { x: 66, y: 1110, w: 252, h: 448 },
  split: { x: 540, y: 480, w: 540, h: 960 },
};
const speakerPanels = new Set(["keyword-callout", "step-flow-cards", "quote-spotlight-card"]);
const commercialCards = new Set([
  "payback-milestones",
  "guaranteed-split-bar",
  "withdrawal-summary-table",
  "model-benchmark-card",
  "workflow-pipeline-card",
]);
const native = new Set([
  "hook-title-card", "host-evidence-dock", "insurance-metrics", "analogy-columns",
  ...speakerPanels,
  ...commercialCards,
  "talking-points-rail",
]);

export function productionBoard(input: unknown) {
  // Keep render-only timing out of the strict cross-package storyboard contract.
  const profiles = new Map<string, TimingProfile>();
  const raw = input as { shots?: Array<{ shotId: string; timingProfile?: TimingProfile }> };
  const board = StoryboardSpecSchema.parse(Array.isArray(raw?.shots) ? {
    ...raw, shots: raw.shots.map(shot => {
      if (!shot?.timingProfile) return shot;
      const { timingProfile, ...rest } = shot;
      profiles.set(shot.shotId, timingProfile);
      return rest;
    }),
  } : input);
  if (board.aspectRatio !== "9:16" || board.fps !== fps) throw Error("Expected 9:16, 30 fps");
  for (const shot of board.shots) {
    const module = getEffectModule(shot.effectId);
    if (!module) throw Error("Unknown MP4 effect " + shot.effectId);
    if (shot.overlay?.typographyId && !shot.overlay.text?.trim()) throw Error("Missing overlay text");
    // Check the original JSON before any preview defaults can be merged.
    const parsed = module.paramsSchema.parse(shot.params);
    for (const key of Object.keys(module.defaultParams)) {
      if (!Object.hasOwn(shot.params ?? {}, key)) throw Error(shot.shotId + ": missing production parameter " + key);
    }
    checkParamKeys(shot.params!, parsed, shot.shotId);
    // Also reject schema-injected content, including nested defaults.
    checkParamKeys(parsed, shot.params, shot.shotId + ".implicit");
    shot.params = parsed;
  }
  const result = compileStoryboard(board, REGISTRY);
  validateSingleTrackTimeline(result);
  for (const shot of result.resolvedShots) {
    if (profiles.has(shot.shotId)) Object.assign(shot, { timingProfile: profiles.get(shot.shotId) });
  }
  return result;
}

export function artwork(shot: CompiledShot | undefined, timeMs: number) {
  if (!shot) return renderToStaticMarkup(<svg xmlns="http://www.w3.org/2000/svg" width={width} height={height} />);
  const { effect, mergedParams, overlay, palette, durationMs, layoutMode: mode = "overlay" } = shot;
  const { Preview } = getEffectModule(effect.id)!;
  const legacyCard = effect.id === "insurance-metrics" || effect.id === "analogy-columns";
  const commercialCard = commercialCards.has(effect.id);
  const rail = effect.id === "talking-points-rail";
  const card = legacyCard || commercialCard || rail;
  const pip = mode === "pip-bl" || mode === "pip-br";
  // The speaker variants use a lower third only over live video. Keep their
  // original portrait composition on a dedicated page or split panel.
  const transparentBg = !speakerPanels.has(effect.id) || pip || mode === "overlay";
  const win = pip || mode === "split" ? windows[mode] : undefined;
  const panel = mode === "split" ? "translate(0 480) scale(.5)" :
    pip && !card ? "translate(0 -740)" :
    legacyCard && mode === "overlay" ? "translate(0 1000)" :
    commercialCard && mode === "overlay" ? "translate(0 680)" :
    rail && mode === "overlay" ? "translate(0 1060)" : undefined;
  const contentHeight = pip ? 0.56 : mode === "overlay" ? 0.46 : 1;
  const t = palette.tokens;
  const timing = motion(shot, shot.startMs + timeMs);
  return renderToStaticMarkup(<svg xmlns="http://www.w3.org/2000/svg" width={width} height={height}
    viewBox="0 0 1080 1920" fontFamily={FONT_BODY}>
    {mode !== "overlay" && <path fillRule="evenodd" fill={t.bg} d={"M0 0H1080V1920H0Z" +
      (win ? "M" + win.x + " " + win.y + "h" + win.w + "v" + win.h + "h-" + win.w + "Z" : "")} />}
    {win && <rect x={win.x - 2} y={win.y - 2} width={win.w + 4} height={win.h + 4}
      stroke={t.accentSoft} opacity={timing.opacity} strokeWidth={6} fill="none" />}
    <g transform={panel}>
      {native.has(effect.id) || mode === "full-card" || mode === "split" ?
        <Preview transparentBg={transparentBg} contentHeight={contentHeight} timeMs={timeMs} durationMs={durationMs}
          timing={effect.timing} aspectRatio="9:16" palette={palette} params={mergedParams} /> :
        // Legacy previews may paint their own backdrop. Confine the entire SVG
        // to a lower third rather than stripping arbitrary shapes from its DOM.
        <svg x={64} y={1080} width={832} height={468}>
          <Preview transparentBg timeMs={timeMs} durationMs={durationMs} timing={effect.timing}
            aspectRatio={effect.supportedAspectRatios.includes("16:9") ? "16:9" : "9:16"}
            palette={palette} params={mergedParams} />
        </svg>}
      {overlay && <OverlayArt transparentBg timeMs={timeMs} durationMs={durationMs}
        overlay={overlay} palette={palette} aspectRatio="9:16" />}
    </g>
  </svg>);
}
