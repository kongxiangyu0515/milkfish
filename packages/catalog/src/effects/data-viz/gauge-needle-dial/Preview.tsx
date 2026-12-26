import React from "react";
import { resolvePhaseProgress, easeOutCubic, easeInCubic } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { paramsSchema, type Params } from "./schema";

const RAD = Math.PI / 180;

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
  const { title, value, band, unit } = parsed.data;
  const cx = w / 2;
  const cy = h * 0.5;
  const R = Math.min(w, h) * 0.32;
  const angle = (v: number) => 180 - (v / 100) * 180;
  const point = (deg: number, r: number) => [cx + r * Math.cos(deg * RAD), cy - r * Math.sin(deg * RAD)];
  const shown = value * easeOutCubic(enter);
  const endAngle = angle(shown);
  const [ex, ey] = point(endAngle, R);
  const arc = `M ${cx - R} ${cy} A ${R} ${R} 0 0 1 ${ex} ${ey}`;
  const track = `M ${cx - R} ${cy} A ${R} ${R} 0 0 1 ${cx + R} ${cy}`;
  const [nx, ny] = point(endAngle, R - 30);
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fill={c.inkPrimary} fontWeight={600}>
      <rect width={w} height={h} fill={c.bg} />
      <g opacity={1 - easeInCubic(exit)}>
        <text x={cx} y={h * 0.13} textAnchor="middle" fontSize={Math.min(46, w * 0.8 / Math.max(1, title.length))}>{title}</text>
        <path d={track} fill="none" stroke={c.surfaceAlt} strokeWidth={R * 0.24} strokeLinecap="round" />
        {[0, 15, 30, 45, 60, 75, 90, 100].map(t => {
          const [x1, y1] = point(angle(t), R - R * 0.14);
          const [x2, y2] = point(angle(t), R - R * 0.02);
          return <line key={t} x1={x1} y1={y1} x2={x2} y2={y2} stroke={t === 0 || t === 100 ? c.inkMuted : c.stroke} strokeWidth={t % 50 === 0 ? 4 : 2} />;
        })}
        {shown > 0 && <path d={arc} fill="none" stroke={c.accent} strokeWidth={R * 0.24} strokeLinecap="round" />}
        <line x1={cx} y1={cy} x2={nx} y2={ny} stroke={c.inkPrimary} strokeWidth={6} strokeLinecap="round" />
        <circle cx={cx} cy={cy} r={R * 0.08} fill={c.inkPrimary} />
        <circle cx={cx} cy={cy} r={R * 0.04} fill={c.surface} />
        <text x={cx} y={cy + R * 0.5} textAnchor="middle" fontSize={R * 0.42} fontWeight={800}>{Math.round(shown)}{unit}</text>
        <text x={cx} y={cy + R * 0.72} textAnchor="middle" fontSize={Math.min(26, R * 0.2)} fill={c.inkSecondary}>{band}</text>
      </g>
    </svg>
  );
}

export default Preview;
