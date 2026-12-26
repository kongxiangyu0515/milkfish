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
  const { title, segments } = parsed.data;
  const colors = [c.accent, c.accentAlt, c.accentSoft];
  const total = segments.reduce((sum, s) => sum + s.value, 0) || 1;
  const barX = w * 0.1;
  const barY = h * 0.38;
  const barW = w * 0.8;
  const barH = h * 0.22;
  let cursor = 0;
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fill={c.inkPrimary} fontWeight={600}>
      <rect width={w} height={h} fill={c.bg} />
      <g opacity={1 - easeInCubic(exit)}>
        <text x={w / 2} y={h * 0.18} textAnchor="middle" fontSize={Math.min(48, w * 0.8 / Math.max(1, title.length))}>{title}</text>
        <rect x={barX} y={barY} width={barW} height={barH} rx={14} fill={c.surface} stroke={c.stroke} strokeWidth={2} />
        {segments.map((seg, i) => {
          const p = easeOutCubic(staggerProgress(enter, i, segments.length, 0.5));
          const width = barW * (seg.value / total) * p;
          const x = barX + cursor;
          cursor += barW * (seg.value / total);
          const pct = Math.round(seg.value / total * 100);
          const color = colors[i % colors.length] ?? c.accent;
          const cx = x + width / 2;
          return (
            <g key={seg.label} opacity={p}>
              <rect x={x} y={barY} width={Math.max(0, width)} height={barH} fill={color} />
              <text x={cx} y={barY + barH / 2 + 12} textAnchor="middle" fontSize={Math.min(34, barH * 0.4)} fill={c.surface}>
                {pct}%
              </text>
            </g>
          );
        })}
        {segments.map((seg, i) => {
          const rowY = h * 0.72 + i * h * 0.07;
          const color = colors[i % colors.length] ?? c.accent;
          return (
            <g key={i} transform={`translate(${barX} ${rowY})`}>
              <rect y={-20} width={20} height={20} rx={5} fill={color} />
              <text x={34} y={-2} fontSize={Math.min(30, w * 0.24 / Math.max(1, seg.label.length))} fill={c.inkSecondary}>{seg.label}</text>
              <text x={barW} textAnchor="end" fontSize={30}>{seg.value}%</text>
            </g>
          );
        })}
      </g>
    </svg>
  );
}

export default Preview;
