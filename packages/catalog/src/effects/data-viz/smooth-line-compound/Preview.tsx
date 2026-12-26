import React, { useId } from "react";
import { resolvePhaseProgress, easeOutCubic, easeInCubic, clamp } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { paramsSchema, type Params } from "./schema";

type Pt = [number, number];

function smoothPath(pts: Pt[]): string {
  if (pts.length === 0) return "";
  if (pts.length === 1) return `M${pts[0]![0]} ${pts[0]![1]}`;
  let d = `M${pts[0]![0]} ${pts[0]![1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)]!;
    const p1 = pts[i]!;
    const p2 = pts[i + 1]!;
    const p3 = pts[Math.min(pts.length - 1, i + 2)]!;
    const c1x = p1[0] + (p2[0] - p0[0]) / 6;
    const c1y = p1[1] + (p2[1] - p0[1]) / 6;
    const c2x = p2[0] - (p3[0] - p1[0]) / 6;
    const c2y = p2[1] - (p3[1] - p1[1]) / 6;
    d += ` C${c1x} ${c1y}, ${c2x} ${c2y}, ${p2[0]} ${p2[1]}`;
  }
  return d;
}

export function Preview({ timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  // useId stays above the early return so the hook order never changes.
  const uid = "s" + useId().replace(/[^a-zA-Z0-9]/g, "");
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
  const { title, unit, highlightLast, points } = parsed.data;
  const peak = Math.max(1, ...points.map(p => p.value));
  const low = Math.min(0, ...points.map(p => p.value));
  const range = peak - low || 1;
  const left = w * 0.1;
  const right = w * 0.9;
  const bottom = h * 0.8;
  const top = h * 0.22;
  const plotW = right - left;
  const plotH = bottom - top;
  const pt = (v: number, i: number): Pt => [
    left + plotW * (points.length === 1 ? 0.5 : i / (points.length - 1)),
    bottom - plotH * ((v - low) / range),
  ];
  const coords = points.map((p, i) => pt(p.value, i));
  const path = smoothPath(coords);
  const area = `${path} L${coords[coords.length - 1]![0]} ${bottom} L${coords[0]![0]} ${bottom} Z`;
  const reveal = easeOutCubic(enter);
  const clipId = `smooth-clip-${uid}`;
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fill={c.inkPrimary} fontWeight={600}>
      <rect width={w} height={h} fill={c.bg} />
      <defs>
        <clipPath id={clipId}>
          <rect x={0} y={0} width={left + plotW * reveal} height={h} />
        </clipPath>
      </defs>
      <g opacity={1 - easeInCubic(exit)}>
        <text x={w / 2} y={h * 0.12} textAnchor="middle" fontSize={Math.min(46, w * 0.8 / Math.max(1, title.length))}>{title}</text>
        {[1, 2, 3, 4].map(i => (
          <path key={i} d={`M${left} ${bottom - plotH * i / 4}h${plotW}`} stroke={c.stroke} strokeDasharray="6 6" strokeWidth={1.5} />
        ))}
        <g clipPath={`url(#${clipId})`}>
          <path d={area} fill={c.accentSoft} fillOpacity={0.4} />
          <path d={path} fill="none" stroke={c.accent} strokeWidth={4} strokeLinejoin="round" />
        </g>
        {coords.map(([x, y], i) => {
          const isLast = i === coords.length - 1;
          const active = highlightLast && isLast;
          return (
            <g key={i} opacity={clamp(reveal * points.length - i)}>
              <circle cx={x} cy={y} r={active ? 9 : 5} fill={active ? c.accent : c.surface}
                stroke={active ? c.accent : c.stroke} strokeWidth={3} />
              <text x={x} y={y - 16} textAnchor="middle" fontSize={Math.min(26, plotW / points.length / Math.max(1, (points[i]!.value + unit).length))}
                fill={active ? c.accent : c.inkSecondary}>{points[i]!.value}{unit}</text>
              <text x={x} y={bottom + 34} textAnchor="middle" fontSize={Math.min(24, plotW / points.length / Math.max(1, points[i]!.label.length))}
                fill={c.inkMuted}>{points[i]!.label}</text>
            </g>
          );
        })}
      </g>
    </svg>
  );
}

export default Preview;
