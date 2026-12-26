import React from "react";
import { resolvePhaseProgress, easeOutCubic, easeInCubic, easeInOutCubic, clamp, lerp } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { paramsSchema, type Params } from "./schema";

export function Preview({ timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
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
  const { heading, rows, highlight } = parsed.data;
  const left = w * 0.08;
  const top = h * 0.22;
  const tableW = w * 0.84;
  const rowH = (h * 0.64) / rows.length;
  const barMove = easeInOutCubic(clamp(hold / 0.6));
  const focusY = top + rowH * (highlight - 1);
  const barY = lerp(top, focusY, barMove);
  const deltaColor = (d: string) => (d.startsWith("-") || d.startsWith("−") ? c.danger : d.startsWith("+") ? c.success : c.inkMuted);
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fill={c.inkPrimary} fontWeight={600}>
      <rect width={w} height={h} fill={c.bg} />
      <g opacity={1 - easeInCubic(exit)}>
        <text x={w / 2} y={h * 0.12} textAnchor="middle" fontSize={Math.min(44, w * 0.8 / Math.max(1, heading.length))}>{heading}</text>
        <rect x={left} y={top} width={tableW} height={rowH * rows.length} rx={12} fill={c.surface} stroke={c.stroke} strokeWidth={2} />
        <rect x={left} y={barY} width={tableW} height={rowH} rx={10} fill={c.accentSoft} fillOpacity={0.55} />
        {rows.map((row, i) => {
          const reveal = clamp(enter * rows.length - i);
          const y = top + rowH * (i + 0.5);
          const isFocus = i === highlight - 1;
          const scale = isFocus ? lerp(1, 1.12, barMove) : 1;
          return (
            <g key={i} opacity={reveal} transform={`translate(${left + tableW / 2} ${y})`}>
              <g transform={`scale(${scale})`} textAnchor="middle">
                <text x={-tableW * 0.28} y={8} fontSize={Math.min(28, tableW * 0.3 / Math.max(1, row.label.length))} fill={isFocus ? c.inkPrimary : c.inkSecondary}>{row.label}</text>
                <text x={tableW * 0.1} y={8} fontSize={Math.min(30, tableW * 0.22 / Math.max(1, row.value.length))} fontWeight={800}>{row.value}</text>
                <text x={tableW * 0.4} y={8} fontSize={Math.min(26, tableW * 0.16 / Math.max(1, row.delta.length))} fill={deltaColor(row.delta)}>{row.delta}</text>
              </g>
              {i < rows.length - 1 && <path d={`M${-tableW / 2} ${rowH / 2}h${tableW}`} stroke={c.stroke} strokeWidth={1.5} />}
            </g>
          );
        })}
      </g>
    </svg>
  );
}

export default Preview;
