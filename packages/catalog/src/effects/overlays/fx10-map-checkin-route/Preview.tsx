import React from "react";
import { clamp, easeInCubic, easeOutBack, easeOutCubic, resolvePhaseProgress, staggerProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { paramsSchema, defaultParams, type Params } from "./schema";

const positions = [
  { x: 0.1, y: 0.8 }, { x: 0.33, y: 0.5 }, { x: 0.58, y: 0.66 }, { x: 0.78, y: 0.28 }, { x: 0.88, y: 0.16 },
];

export function Preview({ locale, timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const { width, height, viewBox, isPortrait: tall } = getViewport(aspectRatio);
  const scale = Math.min(width, height) / 1000;
  const w = width / scale, h = height / scale;
  const c = palette.tokens;
  const { enterProgress: enter, holdProgress: hold, exitProgress: exit, rawProgress } =
    resolvePhaseProgress(timeMs, durationMs, timing);
  const parsed = paramsSchema.safeParse(params);
  if (!parsed.success) return <svg viewBox={viewBox} className={className}>
    <rect width={width} height={height} fill={c.bg} />
    <text x={width / 2} y={height / 2} textAnchor="middle" fontSize={32} fill={c.inkPrimary}>No data</text>
  </svg>;
  const { place, stops, distance } = parsed.data;

  const mapW = tall ? w * 0.88 : w * 0.66;
  const mapH = tall ? h * 0.62 : h * 0.76;
  const mx = (w - mapW) / 2, my = (h - mapH) / 2;
  const places = [...stops, place];
  const pts = places.map((_, i) => {
    const slot = positions[i] ?? positions[positions.length - 1]!;
    return { x: mx + mapW * slot.x, y: my + mapH * slot.y };
  });
  const segments = pts.slice(1).map((pt, i) => {
    const from = pts[i]!;
    return { from, to: pt, length: Math.hypot(pt.x - from.x, pt.y - from.y) };
  });
  const total = segments.reduce((sum, seg) => sum + seg.length, 0);
  const reveal = easeOutCubic(clamp((hold - 0.01) / 0.5));
  const target = total * reveal;
  let used = 0;
  const route = segments.map(seg => {
    if (used >= target) return "";
    const left = target - used;
    const to = left >= seg.length ? seg.to
      : { x: seg.from.x + (seg.to.x - seg.from.x) * (left / seg.length), y: seg.from.y + (seg.to.y - seg.from.y) * (left / seg.length) };
    used += seg.length;
    return `M${seg.from.x.toFixed(1)} ${seg.from.y.toFixed(1)} L${to.x.toFixed(1)} ${to.y.toFixed(1)}`;
  }).join(" ");
  const fade = easeOutCubic(clamp(enter * 1.4)) * (1 - clamp(exit) ** 2);
  const drift = easeInCubic(clamp(exit)) * h * 0.08;
  const blocks = [0, 1, 2, 3, 4, 5].map(i => ({
    x: mx + mapW * ((i * 0.19 + 0.06) % 0.82),
    y: my + mapH * (0.1 + ((i * 0.29) % 0.72)),
    w: mapW * (0.08 + (i % 3) * 0.04),
    h: mapH * (0.06 + (i % 2) * 0.05),
  }));
  const dial = 0.32 + 0.16 * Math.sin(rawProgress * Math.PI * 2);

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} fill={c.inkPrimary}>
      <rect width={width} height={height} fill={c.bg} />
      <g transform={`scale(${scale})`} opacity={fade}>
        <g transform={`translate(0 ${drift})`}>
          <rect x={mx} y={my} width={mapW} height={mapH} rx={30} fill={c.surface} stroke={c.stroke} strokeWidth={2.4} />
          <g opacity={clamp(enter * 1.6)}>
            {[0, 1, 2, 3, 4, 5, 6].map(i => (
              <g key={i}>
                <line x1={mx + mapW * (i / 7)} y1={my + 18} x2={mx + mapW * (i / 7)} y2={my + mapH - 18} stroke={c.stroke} strokeWidth={1.2} opacity={0.22} />
                <line x1={mx + 18} y1={my + mapH * (i / 7)} x2={mx + mapW - 18} y2={my + mapH * (i / 7)} stroke={c.stroke} strokeWidth={1.2} opacity={0.22} />
              </g>
            ))}
            {blocks.map((block, i) => (
              <rect key={i} x={block.x} y={block.y} width={block.w} height={block.h} rx={6} fill={c.surfaceAlt} stroke={c.stroke} strokeWidth={1.2} opacity={0.9} />
            ))}
          </g>
          <path d={`M${mx} ${my + mapH * 0.86} C${mx + mapW * 0.26} ${my + mapH * 0.7} ${mx + mapW * 0.42} ${my + mapH * 0.9} ${mx + mapW * 0.62} ${my + mapH * 0.78} S${mx + mapW * 0.9} ${my + mapH * 0.62} ${mx + mapW} ${my + mapH * 0.68}`}
            fill="none" stroke={c.accentAlt} strokeWidth={mapH * 0.05} strokeLinecap="round" opacity={0.18} />
          {segments.map((seg, i) => {
            const p = easeOutCubic(clamp(staggerProgress(clamp(hold * 2.4), i, Math.max(1, segments.length), 0.15)));
            return <path key={i} d={`M${seg.from.x} ${seg.from.y} L${seg.to.x} ${seg.to.y}`} stroke={c.accentSoft} strokeWidth={9}
              strokeLinecap="round" opacity={0.5 * p} />;
          })}
          <path d={route} fill="none" stroke={c.accent} strokeWidth={6} strokeLinecap="round"
            strokeDasharray="0.1 14" opacity={clamp(reveal * 1.4)} />
          {places.map((label, i) => {
            const p = easeOutBack(clamp(staggerProgress(clamp(hold * 2.4), i, places.length, 0.35) * 1.2));
            const pt = pts[i]!;
            const last = i === places.length - 1;
            const badgeW = Math.max(96, (Array.from(label).length + 2) * (tall ? 24 : 21));
            return (
              <g key={label} opacity={clamp(p * 1.4)}>
                <g transform={`translate(${pt.x} ${pt.y}) scale(${0.4 + 0.6 * p})`}>
                  <circle r={last ? 20 : 15} fill={last ? c.accent : c.surface} stroke={last ? c.accent : c.stroke} strokeWidth={3} />
                  <circle r={last ? 8 : 6} fill={last ? c.bg : c.accent} />
                </g>
                <g transform={`translate(${pt.x + (last ? -badgeW * 0.5 : 22)} ${pt.y - (tall ? 58 : 52)})`}>
                  <rect width={badgeW} height={tall ? 42 : 37} rx={tall ? 21 : 18} fill={last ? c.accent : c.surface} stroke={c.stroke} strokeWidth={1.8} />
                  <text x={badgeW / 2} y={tall ? 28 : 25} fontSize={tall ? 22 : 20} fontWeight={800} fill={last ? c.bg : c.inkPrimary} textAnchor="middle">{label}</text>
                </g>
              </g>
            );
          })}
          <g transform={`translate(${mx + mapW * 0.5} ${my + mapH - 46})`} opacity={clamp((hold - 0.4) / 0.2)}>
            <rect x={-160} y={-24} width={320} height={44} rx={22} fill={c.bg} opacity={0.82} />
            <circle cx={-132} cy={-2} r={9} fill={c.accent} />
            <text x={12} y={7} fontSize={tall ? 24 : 21} fill={c.inkSecondary} textAnchor="middle">{`${places.length} ${locale === "en" ? " stops · " : "个打卡点 ·"} ${distance}`}</text>
          </g>
          <g transform={`translate(${mx + mapW - 58} ${my + 58})`} opacity={clamp(enter * 2)}>
            <circle r={30} fill={c.surfaceAlt} stroke={c.stroke} strokeWidth={1.8} />
            <path d={`M0 ${-22 * dial} L${14 * dial} 0 L0 ${22 * dial} L${-14 * dial} 0 Z`} fill={c.accent} />
            <text y={-36} fontSize={18} fill={c.accent} textAnchor="middle">{locale === "en" ? "N" : "北"}</text>
          </g>
        </g>
      </g>
    </svg>
  );
}

export default Preview;