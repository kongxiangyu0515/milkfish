import React, { useId } from "react";
import { resolvePhaseProgress, easeOutCubic, easeInCubic, easeInOutCubic, clamp, lerp } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { paramsSchema, type Params } from "./schema";

export function Preview({ timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  // useId stays above the early return so the hook order never changes.
  const uid = "a" + useId().replace(/[^a-zA-Z0-9]/g, "");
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
  const { title, unit, focusFrom, focusTo, points } = parsed.data;
  const peak = Math.max(1, ...points.map(p => p.value));
  const low = Math.min(0, ...points.map(p => p.value));
  const range = peak - low || 1;
  const left = w * 0.08;
  const right = w * 0.92;
  const bottom = h * 0.78;
  const top = h * 0.2;
  const plotW = right - left;
  const plotH = bottom - top;
  const baseline = bottom - plotH * ((0 - low) / range);
  const xs = points.map((_, i) => left + plotW * (points.length === 1 ? 0.5 : i / (points.length - 1)));
  const ys = points.map(p => bottom - plotH * ((p.value - low) / range));
  const line = xs.map((x, i) => `${x},${ys[i]}`).join(" ");
  const area = `M${left} ${baseline} L${line} L${right} ${baseline} Z`;
  const reveal = easeOutCubic(enter);
  const maskMove = easeInOutCubic(clamp(hold / 0.5));
  const fromX = lerp(left, right, lerp(0.2, focusFrom, maskMove));
  const toX = lerp(left, right, lerp(0.5, focusTo, maskMove));
  const clipId = `area-clip-${uid}`;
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
        <text x={w / 2} y={h * 0.12} textAnchor="middle" fontSize={Math.min(46, w * 0.84 / Math.max(1, title.length))}>{title}</text>
        {[1, 2, 3, 4].map(i => (
          <path key={i} d={`M${left} ${bottom - plotH * i / 4}h${plotW}`} stroke={c.stroke} strokeDasharray="6 6" strokeWidth={1.5} />
        ))}
        <path d={`M${left} ${baseline}h${plotW}`} stroke={c.inkMuted} strokeWidth={2} />
        <g clipPath={`url(#${clipId})`}>
          <path d={area} fill={c.accentSoft} fillOpacity={0.45} />
          <path d={`M${left} ${baseline} L${line}`} fill="none" stroke={c.accent} strokeWidth={3} strokeLinejoin="round" />
        </g>
        <rect x={fromX} y={top} width={toX - fromX} height={bottom - top} fill={c.highlight} fillOpacity={0.18} />
        <rect x={fromX} y={top} width={toX - fromX} height={bottom - top} fill="none" stroke={c.accent} strokeWidth={2} strokeDasharray="8 6" />
        <rect x={left} y={top} width={fromX - left} height={bottom - top} fill={c.bg} fillOpacity={0.55} />
        <rect x={toX} y={top} width={right - toX} height={bottom - top} fill={c.bg} fillOpacity={0.55} />
        {points.map((p, i) => (
          <g key={i} opacity={clamp(reveal * points.length - i)}>
            <circle cx={xs[i]} cy={ys[i]} r={4} fill={c.surface} stroke={c.accent} strokeWidth={2} />
            <text x={xs[i]} y={baseline + 34} textAnchor="middle" fontSize={Math.min(22, plotW / points.length / Math.max(1, p.label.length))}
              fill={c.inkMuted}>{p.label}</text>
            <text x={xs[i]} y={ys[i]! - 14} textAnchor="middle" fontSize={Math.min(24, plotW / points.length / Math.max(1, (p.value + unit).length))}
              fill={c.inkSecondary}>{p.value}{unit}</text>
          </g>
        ))}
      </g>
    </svg>
  );
}

export default Preview;
