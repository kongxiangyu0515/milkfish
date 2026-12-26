import React from "react";
import { easeInCubic, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { fit } from "../../../core/type-layout";
import type { Params } from "./schema";

export function Preview({ timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const { width: w, height: h, viewBox } = getViewport(aspectRatio);
  const c = palette.tokens;
  const { enterProgress, exitProgress } = resolvePhaseProgress(timeMs, durationMs, timing);
  const enter = easeOutCubic(enterProgress);
  const exit = easeInCubic(exitProgress);
  const { quote, author, role } = params;

  const stripW = Math.min(w * 0.84, 980);
  const stripH = 180;
  const x = (w - stripW) / 2;
  const y = h * 0.44;
  const slide = (w * 0.3) * (1 - enter);

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%"
      className={className} fontFamily="Arial, sans-serif" fill={c.inkPrimary} fontWeight={600}>
      <rect width={w} height={h} fill={c.bg} />
      <g transform={`translate(${x - slide} ${y})`} opacity={enter * (1 - exit)}>
        <rect width={stripW} height={stripH} rx={24} fill={c.surface} stroke={c.stroke} strokeWidth={2} />
        <rect x={0} y={0} width={12} height={stripH} rx={6} fill={c.accent} />
        <text x={44} y={92} fontSize={92} fill={c.accent} fontWeight={800}>“</text>
        <text x={130} y={86} fontSize={fit(quote, stripW - 360, 40)}>{quote}</text>
        <text x={stripW - 40} y={132} textAnchor="end" fontSize={30} fill={c.inkSecondary}>—— {author}</text>
        <text x={stripW - 40} y={164} textAnchor="end" fontSize={fit(role, stripW * 0.3, 24)} fill={c.inkMuted}>{role}</text>
      </g>
    </svg>
  );
}

export default Preview;
