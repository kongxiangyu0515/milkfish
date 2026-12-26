import React from "react";
import { resolvePhaseProgress, easeInOutCubic, easeInCubic, clamp } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { paramsSchema, type Params } from "./schema";

export function Preview({ timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const { width: w, height: h, viewBox } = getViewport(aspectRatio);
  const c = palette.tokens;
  const { enterProgress: enter, holdProgress: hold, exitProgress: exit } = resolvePhaseProgress(timeMs, durationMs, timing);
  const parsed = paramsSchema.safeParse(params);
  if (!parsed.success) return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}>
      <rect width={w} height={h} fill={c.bg} />
      <text x={w / 2} y={h / 2} textAnchor="middle" fontSize={32} fill={c.inkPrimary}>No data</text>
    </svg>
  );
  const { title, chartTitle, metric } = parsed.data;
  const scroll = easeInOutCubic(clamp(enter));
  const dim = clamp(hold / 0.5);
  const chartX = w * 0.12;
  const chartY = h * 0.3;
  const chartW = w * 0.76;
  const chartH = h * 0.4;
  const bars = [0.35, 0.55, 0.42, 0.7, 0.62, 0.85, 0.74];
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fill={c.inkPrimary} fontWeight={600}>
      <rect width={w} height={h} fill={c.bg} />
      <g opacity={1 - easeInCubic(exit)}>
        <g transform={`translate(0 ${-scroll * h * 0.5})`}>
          <text x={w * 0.08} y={h * 0.16} fontSize={Math.min(34, w * 0.84 / Math.max(1, title.length))} fontWeight={800}>{title}</text>
          <rect x={w * 0.08} y={h * 0.24} width={w * 0.84} height={8} rx={4} fill={c.surfaceAlt} />
          <rect x={w * 0.08} y={h * 0.3} width={w * 0.6} height={8} rx={4} fill={c.surfaceAlt} />
          <rect x={chartX} y={chartY + h * 0.5} width={chartW} height={chartH} rx={12} fill={c.surface} stroke={c.stroke} strokeWidth={2} />
          <text x={chartX + 20} y={chartY + h * 0.5 + 40} fontSize={24} fill={c.inkSecondary}>{chartTitle}</text>
          {bars.map((b, i) => (
            <rect key={i} x={chartX + 24 + i * (chartW - 48) / bars.length} y={chartY + h * 0.5 + chartH - chartH * b}
              width={(chartW - 48) / bars.length * 0.6} height={chartH * b} rx={4} fill={i === bars.length - 1 ? c.accent : c.accentSoft} />
          ))}
          <rect x={w * 0.08} y={chartY + h * 0.5 + chartH + 40} width={w * 0.84} height={8} rx={4} fill={c.surfaceAlt} />
          <rect x={w * 0.08} y={chartY + h * 0.5 + chartH + 60} width={w * 0.7} height={8} rx={4} fill={c.surfaceAlt} />
        </g>
        <rect x={0} y={0} width={w} height={h} fill={c.inkPrimary} fillOpacity={0.35 * dim} />
        <rect x={chartX} y={chartY} width={chartW} height={chartH + h * 0.5} fill={c.bg} fillOpacity={0} />
        <g opacity={dim}>
          <rect x={chartX} y={chartY} width={chartW} height={chartH} fill="none" stroke={c.highlight} strokeWidth={6} rx={12} />
          <text x={w / 2} y={chartY + chartH / 2 - 40} textAnchor="middle" fontSize={Math.min(56, chartW * 0.7 / Math.max(1, metric.length))}
            fill={c.accent} fontWeight={800}>{metric}</text>
          <text x={w / 2} y={chartY + chartH / 2 + 30} textAnchor="middle" fontSize={26} fill={c.inkSecondary}>{chartTitle}</text>
        </g>
      </g>
    </svg>
  );
}

export default Preview;
