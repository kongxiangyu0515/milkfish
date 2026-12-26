import { Scene } from "../Scene";
import React from "react";
import { resolvePhaseProgress, easeInOutCubic, staggerProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import type { Params } from "./schema";

export function Preview({ timeMs, durationMs, timing, palette, params, aspectRatio, className }: EffectPreviewProps<Params>) {
  const { width: w, height: h, viewBox } = getViewport(aspectRatio);
  const c = palette.tokens;
  const { enterProgress: enter, exitProgress: exit } = resolvePhaseProgress(timeMs, durationMs, timing);
  const { sceneALabel, sceneBLabel, direction, bandCount, skewDeg } = params;
  const upward = direction === "bottom-to-top";
  const distance = upward ? h : w;
  const lane = (upward ? w : h) / bandCount;
  const slant = Math.tan(skewDeg * Math.PI / 180) * (lane+2);
  const travel = distance + slant + 4;
  const colors = [c.accent, c.accentAlt, c.highlight, c.surface, c.accentSoft];
  // Draw in forward travel coordinates, then orient the entire set of lanes.
  const orient = upward ? `translate(0 ${h}) rotate(-90)`
    : direction === "right-to-left" ? `translate(${w} 0) scale(-1 1)` : undefined;
  const incoming = enter >= 1;
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fill={c.inkPrimary} fontWeight={600}>
      <rect width={w} height={h} fill={c.bg} />
      <Scene w={w} h={h} tokens={c} incoming={incoming} label={incoming ? sceneBLabel : sceneALabel} />
      <g transform={orient}>
        {colors.slice(0,bandCount).map((color,i) => {
          const sweep = (t: number) => easeInOutCubic(staggerProgress(t,i,bandCount,0.65));
          const x = travel * (sweep(enter) + sweep(exit) - 1) - slant - 2;
          return (
            <path key={i} fill={color}
              d={`M${x} ${lane*i-1}h${travel}l${slant} ${lane+2}h${-travel}Z`} />
          );
        })}
      </g>
    </svg>
  );
}

export default Preview;
