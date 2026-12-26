import React from "react";
import { resolvePhaseProgress, easeOutCubic, easeInCubic, staggerProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { paramsSchema, type Params } from "./schema";

export function Preview({ timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const { width: w, height: h, viewBox, isLandscape: wide } = getViewport(aspectRatio);
  const c = palette.tokens;
  const { enterProgress: enter, exitProgress: exit } = resolvePhaseProgress(timeMs, durationMs, timing);
  const parsed = paramsSchema.safeParse(params);
  if (!parsed.success) return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}>
      <rect width={w} height={h} fill={c.bg} />
      <text x={w / 2} y={h / 2} textAnchor="middle" fontSize={32} fill={c.inkPrimary}>No data</text>
    </svg>
  );
  const { title, centerLabel, unit, segments } = parsed.data;
  const colors = [c.accent, c.accentAlt, c.accentSoft, c.highlight, c.stroke, c.danger];
  const total = segments.reduce((s, x) => s + x.value, 0) || 1;
  const radius = wide ? h * 0.3 : Math.min(w, h) * 0.26;
  const cx = wide ? w * 0.28 : w / 2;
  const cy = wide ? h * 0.52 : h * 0.38;
  let cursor = 0;
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fill={c.inkPrimary} fontWeight={600}>
      <rect width={w} height={h} fill={c.bg} />
      <g opacity={1 - easeInCubic(exit)}>
        <text x={wide ? cx : w / 2} y={h * 0.12} textAnchor="middle" fontSize={Math.min(46, w * 0.8 / Math.max(1, title.length))}>{title}</text>
        <g transform={`translate(${cx} ${cy})`}>
          <circle r={radius} fill="none" stroke={c.surfaceAlt} strokeWidth={radius * 0.42} />
          {segments.map((seg, i) => {
            const frac = seg.value / total;
            const p = easeOutCubic(staggerProgress(enter, i, segments.length, 0.6));
            const dash = frac * p;
            const offset = -cursor;
            cursor += frac;
            const color = colors[i % colors.length] ?? c.accent;
            return (
              <circle key={seg.label} r={radius} fill="none" stroke={color} strokeWidth={radius * 0.42}
                transform="rotate(-90)" pathLength={1}
                strokeDasharray={`${dash} 1`} strokeDashoffset={offset} />
            );
          })}
          <text y={-6} textAnchor="middle" fontSize={radius * 0.52} fontWeight={800}>{total}{unit}</text>
          <text y={radius * 0.34} textAnchor="middle" fontSize={radius * 0.2} fill={c.inkSecondary}>{centerLabel}</text>
        </g>
        <g transform={`translate(${wide ? w * 0.56 : w * 0.1} ${wide ? h * 0.3 : h * 0.68})`}>
          {segments.map((seg, i) => {
            const color = colors[i % colors.length] ?? c.accent;
            const rowW = wide ? w * 0.36 : w * 0.8;
            return (
              <g key={i} transform={`translate(0 ${i * (wide ? 62 : 56)})`}>
                <rect y={-18} width={22} height={22} rx={5} fill={color} />
                <text x={34} y={0} fontSize={Math.min(28, rowW * 0.3 / Math.max(1, seg.label.length))} fill={c.inkSecondary}>{seg.label}</text>
                <text x={rowW} textAnchor="end" fontSize={30}>{Math.round(seg.value / total * 100)}%</text>
                <path d={`M0 26h${rowW}`} stroke={c.stroke} strokeWidth={1.5} />
              </g>
            );
          })}
        </g>
      </g>
    </svg>
  );
}

export default Preview;
