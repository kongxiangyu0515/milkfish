import React from "react";
import { clamp, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { fit } from "../../talking-head/type-layout";
import { paramsSchema, type Params } from "./schema";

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
  const { title, left, right, middle } = parsed.data;
  const cx = w / 2, cy = h * .55;
  const r = Math.min(w * .235, h * .34);
  const d = r * 1.1;
  const slide = (1 - easeOutCubic(enter)) * w * .34;
  const lensY = Math.sqrt(Math.max(0, r * r - (d / 2) ** 2));
  const lens = `M0 ${cy - lensY} A${r} ${r} 0 0 1 0 ${cy + lensY} A${r} ${r} 0 0 1 0 ${cy - lensY}Z`;
  const bloom = easeOutCubic(clamp((hold - .18) / .3));
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} textAnchor="middle" fill={c.inkPrimary}>
      <rect width={width} height={height} fill={c.bg}/>
      <g transform={`scale(${scale})`} opacity={easeOutCubic(enter) * (1 - exit ** 2)}>
        <rect x={w * .06} y={h * .06} width={w * .88} height={h * .88} rx={32} fill={c.surface} stroke={c.stroke}/>
        <text x={w / 2} y={h * .14} fontSize={42} fontWeight={700}>{title}</text>
        <g transform={`translate(${cx - slide} ${cy})`}>
          <circle r={r} fill={c.accent} fillOpacity={.14} stroke={c.accent} strokeWidth={4}/>
          <text x={-r * .46} y={-r * .62} fontSize={fit(left, r * 1.2, 40)} fill={c.accent}>{left}</text>
        </g>
        <g transform={`translate(${cx + slide} ${cy})`}>
          <circle r={r} fill={c.accentAlt} fillOpacity={.14} stroke={c.accentAlt} strokeWidth={4}/>
          <text x={r * .46} y={-r * .62} fontSize={fit(right, r * 1.2, 40)} fill={c.accentAlt}>{right}</text>
        </g>
        <g transform={`translate(${cx} 0)`} opacity={bloom}>
          <path d={lens} fill={c.accentSoft} fillOpacity={.55 * bloom} stroke={c.accent} strokeWidth={3}/>
          <text y={cy + 12} fontSize={fit(middle, r * .8, 34)} fontWeight={700}>{middle}</text>
        </g>
      </g>
    </svg>
  );
}

export default Preview;