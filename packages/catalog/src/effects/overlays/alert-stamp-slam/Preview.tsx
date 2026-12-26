import React from "react";
import { clamp, easeInCubic, easeOutBack, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { fit } from "../../talking-head/type-layout";
import { paramsSchema, defaultParams, type Params } from "./schema";

export function Preview({ timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const { width, height, viewBox } = getViewport(aspectRatio);
  const scale = Math.min(width, height) / 1000;
  const W = width / scale, H = height / scale;
  const c = palette.tokens;
  const phase = resolvePhaseProgress(timeMs, durationMs, timing);
  const enter = easeOutBack(phase.enterProgress);
  const exit = easeInCubic(phase.exitProgress);
  const opacity = phase.enterProgress * (1 - exit);
  const input = paramsSchema.safeParse(params);
  const { label } = input.success ? input.data : defaultParams;
  const hold = phase.holdProgress;
  const pulse = 1 + 0.035 * Math.sin(hold * Math.PI * 2);
  const s = (2.4 - 1.4 * enter) * pulse * (1 - 0.1 * exit);
  const rot = (1 - enter) * -10 + exit * 6;
  const shake = Math.sin(phase.enterProgress * Math.PI * 6) * (1 - phase.enterProgress) * 16;
  const size = Math.min(W * 0.5, 480);
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} className={className} fontFamily="Arial, sans-serif">
      <rect width={W} height={H} fill={c.bg} />
      <g transform={`scale(${scale})`}>
        <g transform={`translate(${W / 2 + shake} ${H / 2}) scale(${s}) rotate(${rot})`} opacity={opacity}>
          <rect x={-size / 2} y={-size / 2} width={size} height={size} rx={30} fill={c.danger} opacity={0.12} />
          <rect x={-size / 2 + 16} y={-size / 2 + 16} width={size - 32} height={size - 32} rx={24}
            fill="none" stroke={c.danger} strokeWidth={14} />
          <rect x={-size / 2 + 40} y={-size / 2 + 40} width={size - 80} height={size - 80} rx={18}
            fill="none" stroke={c.danger} strokeWidth={5} />
          <text textAnchor="middle" dominantBaseline="central" fontSize={fit(label, size - 100, 88)}
            fontWeight={900} fill={c.danger} letterSpacing={6}>{label}</text>
        </g>
      </g>
    </svg>
  );
}

export default Preview;
