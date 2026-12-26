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
  const { title, unit, items } = parsed.data;
  const peak = Math.max(1, ...items.map(i => Math.abs(i.value)));
  const cx = w / 2;
  const span = w * 0.36;
  const top = h * 0.22;
  const rowH = (h * 0.68) / items.length;
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fill={c.inkPrimary} fontWeight={600}>
      <rect width={w} height={h} fill={c.bg} />
      <g opacity={1 - easeInCubic(exit)}>
        <text x={cx} y={h * 0.12} textAnchor="middle" fontSize={Math.min(46, w * 0.8 / Math.max(1, title.length))}>{title}</text>
        <path d={`M${cx} ${top - 10}V${top + h * 0.68 + 10}`} stroke={c.inkMuted} strokeWidth={3} />
        {items.map((item, i) => {
          const p = easeOutCubic(staggerProgress(enter, i, items.length, 0.5));
          const len = Math.abs(item.value) / peak * span * p;
          const y = top + rowH * (i + 0.5);
          const pos = item.value >= 0;
          const x = pos ? cx : cx - len;
          return (
            <g key={item.label}>
              <rect x={x} y={y - rowH * 0.3} width={len} height={rowH * 0.6} rx={8}
                fill={pos ? c.accent : c.accentAlt} stroke={c.stroke} strokeWidth={1.5} opacity={p} />
              <text x={pos ? cx + len + 16 : cx - len - 16} y={y + 8} textAnchor={pos ? "start" : "end"}
                fontSize={Math.min(28, span * 0.4 / Math.max(1, (item.value + unit).length))} opacity={p}>
                {item.value}{unit}
              </text>
              <text x={pos ? cx - 16 : cx + 16} y={y + 8} textAnchor={pos ? "end" : "start"}
                fontSize={Math.min(26, rowH * 0.7)} fill={c.inkSecondary}>{item.label}</text>
            </g>
          );
        })}
      </g>
    </svg>
  );
}

export default Preview;
