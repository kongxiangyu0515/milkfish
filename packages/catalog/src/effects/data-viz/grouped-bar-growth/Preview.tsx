import React from "react";
import { resolvePhaseProgress, easeOutCubic, easeInCubic, staggerProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { paramsSchema, type Params } from "./schema";

export function Preview({ timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const { width: w, height: h, viewBox } = getViewport(aspectRatio);
  const c = palette.tokens;
  const { enterProgress: enter, exitProgress: exit } = resolvePhaseProgress(timeMs, durationMs, timing);
  const parsed = paramsSchema.safeParse(params);
  if (!parsed.success) return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}>
      <rect width={w} height={h} fill={c.bg} />
      <text x={w / 2} y={h / 2} textAnchor="middle" fontSize={32} fill={c.inkPrimary}>No data</text>
    </svg>
  );
  const { title, unit, legendA, legendB, seriesA, seriesB } = parsed.data;
  const labels = seriesA.map(r => r.label);
  const peak = Math.max(...seriesA.map(r => r.value), ...seriesB.map(r => r.value), 1);
  const bottom = h * 0.82;
  const plot = h * 0.32;
  const slot = w * 0.84 / seriesA.length;
  const bar = slot * 0.26;
  const reading = (v: number) => v + unit;
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fill={c.inkPrimary} fontWeight={600}>
      <rect width={w} height={h} fill={c.bg} />
      <g opacity={1 - easeInCubic(exit)}>
        <g transform={`translate(${w * 0.08} 0)`}>
          <text y={h * 0.16} fontSize={Math.min(48, w * 0.84 / Math.max(1, title.length))}>{title}</text>
          {[1, 2, 3, 4].map(i => (
            <path key={i} d={`M0 ${bottom - plot * i / 4}h${w * 0.84}`} stroke={c.stroke} strokeDasharray="8 8" strokeWidth={2} />
          ))}
          {seriesA.map((row, i) => {
            const progress = easeOutCubic(staggerProgress(enter, i, seriesA.length, 0.6));
            const a = Math.max(0, row.value) / peak * plot * progress;
            const b = Math.max(0, seriesB[i]!.value) / peak * plot * progress;
            const x = slot * (i + 0.5);
            const tallerA = row.value >= seriesB[i]!.value;
            return (
              <g key={i} transform={`translate(${x} 0)`} textAnchor="middle">
                <rect x={-bar - slot * 0.08} y={bottom - a} width={bar} height={a} rx={6}
                  fill={tallerA ? c.accent : c.accentSoft} stroke={c.stroke} strokeWidth={2} />
                <rect x={slot * 0.08} y={bottom - b} width={bar} height={b} rx={6}
                  fill={!tallerA ? c.accent : c.accentAlt} stroke={c.stroke} strokeWidth={2} />
                <text y={bottom - Math.max(a, b) - 16} opacity={progress} fontSize={Math.min(28, slot * 0.7 / Math.max(1, reading(Math.max(row.value, seriesB[i]!.value)).length))}>
                  {reading(Math.max(row.value, seriesB[i]!.value))}
                </text>
                <text y={bottom + 48} fontSize={Math.min(29, slot * 0.9 / Math.max(1, row.label.length))} fill={c.inkSecondary}>{row.label}</text>
              </g>
            );
          })}
          <path d={`M0 ${bottom}h${w * 0.84}`} stroke={c.inkMuted} strokeWidth={2} />
          <g transform={`translate(0 ${h * 0.9})`} fontSize={26}>
            <rect x={0} y={-18} width={18} height={18} rx={4} fill={c.accentSoft} stroke={c.stroke} />
            <text x={26} y={-2} fill={c.inkSecondary}>{legendA}</text>
            <rect x={150} y={-18} width={18} height={18} rx={4} fill={c.accentAlt} stroke={c.stroke} />
            <text x={176} y={-2} fill={c.inkSecondary}>{legendB}</text>
          </g>
        </g>
      </g>
    </svg>
  );
}

export default Preview;
