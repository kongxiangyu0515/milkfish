import React from "react";
import { clamp, easeInCubic, easeInOutCubic, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { fit } from "../../talking-head/type-layout";
import { paramsSchema, defaultParams, type Params } from "./schema";

export function Preview({ timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const { width, height, viewBox } = getViewport(aspectRatio);
  const scale = Math.min(width, height) / 1000;
  const W = width / scale, H = height / scale;
  const c = palette.tokens;
  const phase = resolvePhaseProgress(timeMs, durationMs, timing);
  const enter = easeOutCubic(phase.enterProgress);
  const exit = easeInCubic(phase.exitProgress);
  const opacity = enter * (1 - exit);
  const input = paramsSchema.safeParse(params);
  const { label } = input.success ? input.data : defaultParams;
  const hold = phase.holdProgress;
  const btnW = Math.min(300, W * 0.44);
  const btnH = 108;
  const btnX = W * 0.68 - btnW / 2;
  const btnY = H * 0.5 - btnH / 2;
  const travel = easeInOutCubic(clamp(hold / 0.6));
  const startX = W * 0.14, startY = H * 0.38;
  const targetX = btnX + btnW * 0.5, targetY = btnY + btnH * 0.52;
  const cx = startX + (targetX - startX) * travel;
  const cy = startY + (targetY - startY) * travel - Math.sin(travel * Math.PI) * 42;
  const click = clamp((hold - 0.62) / 0.16);
  const press = easeOutCubic(clamp(click));
  const ripple = click * (1 - easeOutCubic(clamp((hold - 0.78) / 0.22)));
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} className={className} fontFamily="Arial, sans-serif">
      <rect width={W} height={H} fill={c.bg} />
      <g transform={`scale(${scale})`}>
        <g opacity={opacity}>
          <g transform={`translate(${btnX} ${btnY + 8 * (1 - press)}) scale(${1 - 0.04 * press})`}>
            <rect width={btnW} height={btnH} rx={26} fill={press > 0 ? c.accent : c.accentSoft}
              stroke={c.accent} strokeWidth={4} />
            <text x={btnW / 2} y={btnH / 2} textAnchor="middle" dominantBaseline="central"
              fontSize={fit(label, btnW - 40, 40)} fontWeight={700}
              fill={press > 0 ? c.surface : c.accent}>{label}</text>
          </g>
          {ripple > 0 && <circle cx={targetX} cy={targetY} r={18 + 130 * ripple} fill="none"
            stroke={c.accent} strokeWidth={6} opacity={1 - ripple} />}
          <g transform={`translate(${cx} ${cy})`}>
            <path d="M0 0 l0 54 l14 -12 l6 34 l12 -6 l-7 -34 l21 8 Z" fill={c.inkPrimary}
              stroke={c.bg} strokeWidth={3} />
            {click > 0 && <circle r={10 + 26 * click} fill="none" stroke={c.accent} strokeWidth={5}
              opacity={1 - click} />}
          </g>
        </g>
      </g>
    </svg>
  );
}

export default Preview;
