import React from "react";
import { clamp, easeInCubic, easeOutBack, easeOutCubic, resolvePhaseProgress, staggerProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { paramsSchema, defaultParams, type Params } from "./schema";

const angleAt = (index: number, total: number) => (Math.PI * 2 * index) / total - Math.PI / 2;
const pointAt = (cx: number, cy: number, radius: number, index: number, total: number) => {
  const angle = angleAt(index, total);
  return { x: cx + Math.cos(angle) * radius, y: cy + Math.sin(angle) * radius };
};

export function Preview({ locale, timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const { width, height, viewBox, isPortrait: tall } = getViewport(aspectRatio);
  const scale = Math.min(width, height) / 1000;
  const w = width / scale, h = height / scale;
  const c = palette.tokens;
  const { enterProgress: enter, holdProgress: hold, exitProgress: exit } = resolvePhaseProgress(timeMs, durationMs, timing);
  const parsed = paramsSchema.safeParse(params);
  if (!parsed.success) return <svg viewBox={viewBox} className={className}>
    <rect width={width} height={height} fill={c.bg} />
    <text x={width / 2} y={height / 2} textAnchor="middle" fontSize={32} fill={c.inkPrimary}>No data</text>
  </svg>;
  const { title, scores } = parsed.data;

  const total = scores.length;
  const cx = w / 2;
  const cy = h * (tall ? 0.55 : 0.53);
  const radius = Math.min(w * 0.38, h * 0.32);
  const fade = easeOutCubic(enter) * (1 - clamp(exit) ** 2);
  const gridIn = easeOutCubic(clamp(enter * 1.5));
  const grow = easeOutCubic(clamp(hold / 0.6));
  const shrink = easeInCubic(clamp(exit));
  const shape = clamp(grow * (1 - shrink));

  const vertex = scores.map((row, i) => {
    const r = radius * (row.value / 100) * shape;
    return { ...pointAt(cx, cy, r, i, total), row, i };
  });

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} fill={c.inkPrimary}>
      <rect width={width} height={height} fill={c.bg} />
      <g transform={`scale(${scale})`} opacity={fade}>
        <text x={cx} y={cy - radius - (tall ? 92 : 76)} fontSize={tall ? 34 : 30} fontWeight={800} fill={c.inkPrimary}
          textAnchor="middle" opacity={gridIn}>{title}</text>
        <g opacity={gridIn}>
          {[0.25, 0.5, 0.75, 1].map(level => (
            <polygon key={level} points={Array.from({ length: total }, (_, i) => pointAt(cx, cy, radius * level, i, total))
              .map(pt => `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`).join(" ")}
              fill="none" stroke={c.stroke} strokeWidth={level === 1 ? 2.4 : 1.4} opacity={level === 1 ? 0.55 : 0.3} />
          ))}
          {scores.map((row, i) => {
            const end = pointAt(cx, cy, radius, i, total);
            return <line key={row.label} x1={cx} y1={cy} x2={end.x} y2={end.y} stroke={c.stroke} strokeWidth={1.4} opacity={0.35} />;
          })}
          {scores.map((row, i) => {
            const end = pointAt(cx, cy, radius * 1.13, i, total);
            const anchor = Math.abs(end.x - cx) < 6 ? "middle" : end.x > cx ? "start" : "end";
            return <text key={row.label} x={end.x} y={end.y + 8} fontSize={tall ? 24 : 21} fill={c.inkSecondary} textAnchor={anchor}>{row.label}</text>;
          })}
        </g>
        <polygon points={vertex.map(pt => `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`).join(" ")} fill={c.accent} opacity={0.22} />
        <polygon points={vertex.map(pt => `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`).join(" ")} fill="none" stroke={c.accent} strokeWidth={3.4} />
        {vertex.map((pt) => {
          const p = easeOutBack(clamp(staggerProgress(clamp(hold * 2.4), pt.i, total, 0.5) * 1.4));
          return (
            <g key={pt.row.label} opacity={clamp(p * 1.5)} transform={`translate(${pt.x} ${pt.y}) scale(${0.5 + 0.5 * p})`}>
              <circle r={tall ? 11 : 9} fill={c.bg} stroke={c.accent} strokeWidth={3} />
              <circle r={tall ? 4 : 3.4} fill={c.accent} />
              <text x={0} y={tall ? -22 : -18} fontSize={tall ? 24 : 21} fontWeight={800} fill={c.accent} textAnchor="middle">{Math.round(pt.row.value)}</text>
            </g>
          );
        })}
        <g opacity={clamp((hold - 0.4) / 0.25)}>
          <rect x={cx - 96} y={cy + radius * 1.1 + (tall ? 50 : 42)} width={192} height={40} rx={20} fill={c.accentSoft} />
          <text x={cx} y={cy + radius * 1.1 + (tall ? 77 : 69)} fontSize={tall ? 22 : 20} fill={c.accent} fontWeight={800} textAnchor="middle">{locale === "en" ? "Six dimensions" : "六维综合能力"}</text>
        </g>
      </g>
    </svg>
  );
}

export default Preview;