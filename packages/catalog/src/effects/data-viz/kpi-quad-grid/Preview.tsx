import React from "react";
import { resolvePhaseProgress, easeOutCubic, easeInCubic, staggerProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { paramsSchema, type Params } from "./schema";

export function Preview({ timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const { width: w, height: h, viewBox, isPortrait: tall } = getViewport(aspectRatio);
  const c = palette.tokens;
  const { enterProgress: enter, exitProgress: exit } = resolvePhaseProgress(timeMs, durationMs, timing);
  const parsed = paramsSchema.safeParse(params);
  if (!parsed.success) return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}>
      <rect width={w} height={h} fill={c.bg} />
      <text x={w / 2} y={h / 2} textAnchor="middle" fontSize={32} fill={c.inkPrimary}>No data</text>
    </svg>
  );
  const { title, cards: metrics } = parsed.data;
  const cols = tall ? 1 : 2;
  const rows = tall ? 4 : 2;
  const cardW = w * (cols === 2 ? 0.42 : 0.84);
  const cardH = h * (tall ? 0.16 : 0.28);
  const gapX = w * (cols === 2 ? 0.06 : 0.08);
  const gapY = h * (tall ? 0.035 : 0.055);
  const originX = w * (cols === 2 ? 0.06 : 0.08);
  const originY = h * (tall ? 0.2 : 0.3);
  const trendColor = (t: string) => (t === "up" ? c.success : t === "down" ? c.danger : c.inkMuted);
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fill={c.inkPrimary} fontWeight={600}>
      <rect width={w} height={h} fill={c.bg} />
      <g opacity={1 - easeInCubic(exit)}>
        <text x={w / 2} y={h * 0.1} textAnchor="middle" fontSize={Math.min(46, w * 0.8 / Math.max(1, title.length))}>{title}</text>
        {metrics.map((m, i) => {
          const p = easeOutCubic(staggerProgress(enter, i, metrics.length, 0.5));
          const col = i % cols;
          const row = Math.floor(i / cols);
          const x = originX + col * (cardW + gapX);
          const y = originY + row * (cardH + gapY);
          return (
            <g key={i} transform={`translate(${x} ${y})`} opacity={p}>
              <rect width={cardW} height={cardH} rx={20} fill={c.surface} stroke={c.stroke} strokeWidth={2} />
              <rect width={cardW} height={10} rx={5} fill={trendColor(m.trend)} />
              <text x={cardW / 2} y={cardH * 0.52} textAnchor="middle" fontSize={Math.min(56, cardW * 0.62 / Math.max(1, m.value.length))}
                fontWeight={800}>{m.value}</text>
              <text x={cardW / 2} y={cardH * 0.74} textAnchor="middle" fontSize={Math.min(26, cardW * 0.7 / Math.max(1, m.label.length))}
                fill={c.inkSecondary}>{m.label}</text>
              <rect x={cardW * 0.68} y={cardH * 0.16} width={cardW * 0.26} height={cardH * 0.2} rx={cardH * 0.1}
                fill={trendColor(m.trend)} fillOpacity={0.15} />
              <text x={cardW * 0.81} y={cardH * 0.29} textAnchor="middle" fontSize={Math.min(24, cardW * 0.2 / Math.max(1, m.delta.length))}
                fill={trendColor(m.trend)}>{m.delta}</text>
            </g>
          );
        })}
      </g>
    </svg>
  );
}

export default Preview;
