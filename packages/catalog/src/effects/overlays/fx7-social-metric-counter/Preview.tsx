import React from "react";
import { clamp, easeInCubic, easeOutBack, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { fit } from "../../../core/type-layout";
import type { Params } from "./schema";

export function Preview({ timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const { width: w, height: h, viewBox } = getViewport(aspectRatio);
  const c = palette.tokens;
  const { enterProgress, holdProgress, exitProgress } = resolvePhaseProgress(timeMs, durationMs, timing);
  const enter = easeOutBack(enterProgress);
  const exit = easeInCubic(exitProgress);
  const { label, value, suffix } = params;

  const count = easeOutCubic(clamp(holdProgress / 0.9));
  const shown = Math.round(value * count);
  const pulse = 1 + 0.06 * Math.sin(clamp(holdProgress) * Math.PI);

  const cardW = Math.min(w * 0.42, 520);
  const cardH = 200;
  const x = w * 0.5 - cardW / 2;
  const y = h * 0.42 - cardH / 2;

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%"
      className={className} fontFamily="Arial, sans-serif" fill={c.inkPrimary} fontWeight={700}>
      <rect width={w} height={h} fill={c.bg} />
      <g opacity={enter * (1 - exit)} transform={`translate(${x + cardW * (1 - enter) / 2} ${y}) scale(${0.7 + 0.3 * enter})`}>
        <rect width={cardW} height={cardH} rx={24} fill={c.surface} stroke={c.stroke} strokeWidth={2} />
        <rect x={0} y={0} width={cardW} height={10} rx={5} fill={c.accent} />
        <text x={40} y={70} fontSize={fit(label, cardW - 80, 30)} fill={c.inkSecondary}>{label}</text>
        <g transform={`translate(${40} ${cardH - 40}) scale(${pulse})`}>
          <text fontSize={64} fill={c.inkPrimary}>
            {shown}
            <tspan fontSize={40} fill={c.accent}>{suffix}</tspan>
          </text>
        </g>
      </g>
    </svg>
  );
}

export default Preview;
