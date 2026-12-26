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
  const enter = easeOutCubic(phase.enterProgress);
  const exit = easeInCubic(phase.exitProgress);
  const opacity = enter * (1 - exit);
  const input = paramsSchema.safeParse(params);
  const { label, count } = input.success ? input.data : defaultParams;
  const hold = phase.holdProgress;
  const bump = easeOutBack(clamp((hold - 0.15) / 0.55));
  const badge = 0.6 + 0.4 * bump;
  const icon = Math.max(130, Math.min(190, W * 0.18));
  const x = W / 2 - icon - 40;
  const y = H / 2 - icon / 2;
  const badgeR = icon * 0.24;
  const bcx = x + icon - 14 + badgeR;
  const bcy = y - 12 + badgeR;
  const ringT = clamp((hold - 0.15) / 0.55);
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} className={className} fontFamily="Arial, sans-serif">
      <rect width={W} height={H} fill={c.bg} />
      <g transform={`scale(${scale})`}>
        <g opacity={opacity}>
          <rect x={x} y={y + 8} width={icon} height={icon} rx={icon * 0.24} fill={c.inkMuted} opacity={0.16} />
          <rect x={x} y={y} width={icon} height={icon} rx={icon * 0.24} fill={c.surface} stroke={c.stroke} strokeWidth={3} />
          <circle cx={x + icon / 2} cy={y + icon / 2} r={icon * 0.3} fill={c.accentSoft} stroke={c.accent} strokeWidth={3} />
          <text x={x + icon / 2} y={y + icon / 2} textAnchor="middle" dominantBaseline="central"
            fontSize={icon * 0.3} fontWeight={700} fill={c.accent}>{Array.from(label)[0]}</text>
          {hold >= 0.15 && (
            <circle cx={bcx} cy={bcy} r={badgeR * (1 + 0.85 * ringT)} fill="none"
              stroke={c.danger} strokeWidth={5} opacity={0.5 * (1 - ringT)} />
          )}
          <g transform={`translate(${x + icon - 14} ${y - 12}) scale(${badge})`}>
            <circle cx={badgeR} cy={badgeR} r={badgeR} fill={c.danger} stroke={c.bg} strokeWidth={4} />
            <text x={badgeR} y={badgeR} textAnchor="middle" dominantBaseline="central" fontSize={badgeR * 1.02}
              fontWeight={700} fill={c.bg}>{count}</text>
          </g>
          <text x={x + icon + 48} y={y + icon / 2} dominantBaseline="central"
            fontSize={fit(label, W * 0.42, 52)} fontWeight={700} fill={c.inkPrimary}>{label}</text>
        </g>
      </g>
    </svg>
  );
}

export default Preview;
