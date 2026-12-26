import React from "react";
import { clamp, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { paramsSchema, type Params } from "./schema";
import { fit } from "../../talking-head/type-layout";

export function Preview({ timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const { width, height, viewBox } = getViewport(aspectRatio);
  const scale = Math.min(width, height) / 1000;
  const w = width / scale, h = height / scale;
  const c = palette.tokens;
  const { enterProgress: enter, holdProgress: hold, exitProgress: exit } =
    resolvePhaseProgress(timeMs, durationMs, timing);
  const parsed = paramsSchema.safeParse(params);
  if (!parsed.success) return <svg viewBox={viewBox} className={className}>
    <rect width={width} height={height} fill={c.bg}/>
    <text x={width / 2} y={height / 2} textAnchor="middle" fontSize={32} fill={c.inkPrimary}>No data</text>
  </svg>;
  const { title, layers } = parsed.data;
  const n = layers.length;
  const top = h * .22, bottom = h * .86;
  const rowH = (bottom - top) / n;
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} textAnchor="middle" fill={c.inkPrimary}>
      <rect width={width} height={height} fill={c.bg}/>
      <g transform={`scale(${scale})`} opacity={easeOutCubic(enter) * (1 - exit ** 2)}>
        <rect x={w * .06} y={h * .06} width={w * .88} height={h * .88} rx={32} fill={c.surface} stroke={c.stroke}/>
        <text x={w / 2} y={h * .14} fontSize={42} fontWeight={700}>{title}</text>
        {layers.map((layer, i) => {
          const idx = n - 1 - i;
          const p = easeOutCubic(clamp((hold * n - idx) * 1.6));
          const y = top + rowH * i;
          const isTop = i === 0;
          return <g key={layer} opacity={clamp(p * 6)} transform={`translate(${(1 - p) * -w * .05} 0)`}>
            <rect x={w * .12} y={y + 6} width={w * .76} height={rowH - 12} rx={14}
              fill={isTop ? c.accentSoft : c.surfaceAlt} stroke={isTop ? c.accent : c.stroke} strokeWidth={2}/>
            <rect x={w * .12} y={y + 6} width={8} height={rowH - 12} rx={4} fill={c.accent}/>
            <text x={w * .16} y={y + rowH / 2 + 10} fontSize={26} fill={c.accent} fontWeight={900}>{idx + 1}</text>
            <text x={w * .24} y={y + rowH / 2 + 11} fontSize={fit(layer, w * .6, 34)} fill={c.inkPrimary}>{layer}</text>
          </g>;
        })}
      </g>
    </svg>
  );
}

export default Preview;
