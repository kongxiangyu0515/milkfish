import React from "react";
import { resolvePhaseProgress, easeOutCubic, easeInCubic, staggerProgress, clamp } from "@milkfish/schema";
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
  const { title, leftLabel, rightLabel, pros, cons } = parsed.data;
  const rows = Math.max(pros.length, cons.length);
  const panelW = w * 0.4;
  const gap = w * 0.04;
  const leftX = w / 2 - gap / 2 - panelW;
  const rightX = w / 2 + gap / 2;
  const top = h * (tall ? 0.2 : 0.26);
  const rowH = h * 0.1;
  const list = (items: string[], x: number, good: boolean) => items.map((text, i) => {
    const p = easeOutCubic(staggerProgress(enter, i, rows, 0.5));
    const y = top + rowH * (i + 0.6);
    const color = good ? c.success : c.danger;
    return (
      <g key={i} transform={`translate(${x} ${y})`} opacity={clamp(p)}>
        <rect width={panelW} height={rowH * 0.72} rx={10} fill={good ? c.accentSoft : c.surfaceAlt} opacity={p} />
        <text x={18} y={rowH * 0.46} fontSize={Math.min(24, panelW * 0.85 / Math.max(1, text.length))} fill={c.inkPrimary}>
          {good ? "✓ " : "× "}{text}
        </text>
        <circle cx={panelW - 22} cy={rowH * 0.24} r={10} fill={color} />
      </g>
    );
  });
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fill={c.inkPrimary} fontWeight={600}>
      <rect width={w} height={h} fill={c.bg} />
      <g opacity={1 - easeInCubic(exit)}>
        <text x={w / 2} y={h * 0.12} textAnchor="middle" fontSize={Math.min(44, w * 0.8 / Math.max(1, title.length))}>{title}</text>
        <text x={leftX + panelW / 2} y={top - 14} textAnchor="middle" fontSize={Math.min(30, panelW / Math.max(1, leftLabel.length))} fill={c.success} fontWeight={800}>{leftLabel}</text>
        <text x={rightX + panelW / 2} y={top - 14} textAnchor="middle" fontSize={Math.min(30, panelW / Math.max(1, rightLabel.length))} fill={c.danger} fontWeight={800}>{rightLabel}</text>
        {list(pros, leftX, true)}
        {list(cons, rightX, false)}
      </g>
    </svg>
  );
}

export default Preview;
