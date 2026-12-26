import React from "react";
import { clamp, easeOutCubic, resolvePhaseProgress, staggerProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { Label } from "../../data-viz/Label";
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
  const { title, version, items } = parsed.data;
  const n = items.length;
  const pillW = Math.max(126, Array.from(version).length * 26 + 54);
  const first = h * .31, step = (h * .48) / Math.max(1, n);
  const railTop = h * .285, railLen = step * (n - .4);
  const grow = easeOutCubic(clamp((hold - .02) / .5));
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} textAnchor="middle" fill={c.inkPrimary}>
      <rect width={width} height={height} fill={c.bg}/>
      <g transform={`scale(${scale}) translate(0 ${exit * 40})`} opacity={easeOutCubic(enter) * (1 - exit ** 2)}>
        <rect x={w * .06} y={h * .06} width={w * .88} height={h * .88} rx={32} fill={c.surface} stroke={c.stroke}/>
        <g transform={`translate(${w * .1} ${h * .13})`}>
          <rect width={pillW} height={56} rx={28} fill={c.accent}/>
          <text x={pillW / 2} y={37} fontSize={30} fontWeight={900} fill={c.bg}>{version}</text>
        </g>
        <Label x={w * .58} y={h * .155} width={w * .5} size={40}>{title}</Label>
        <path d={`M${w * .12} ${railTop}v${railLen * grow}`} stroke={c.stroke} strokeWidth={4}
          strokeLinecap="round" fill="none"/>
        <path d={`M${w * .12} ${railTop}v${railLen * grow}`} stroke={c.accent} strokeWidth={4}
          strokeLinecap="round" strokeDasharray="2 14" fill="none" opacity={.9}/>
        {items.map((item, i) => {
          const p = staggerProgress(hold, i, n, .55);
          const y = first + step * i;
          return <g key={i} opacity={clamp(p * 3)}>
            <rect x={w * .1} y={y - step * .34} width={w * .8} height={step * .68} rx={16}
              fill={p < .99 ? c.surfaceAlt : c.accentSoft} opacity={.42 + .46 * p}/>
            <g transform={`translate(${w * .12} ${y}) scale(${clamp(p * 2)})`}>
              <circle r={23} fill={c.accentSoft} stroke={c.accent} strokeWidth={2}/>
              <path d="M-9 1L-2 8L10 -7" fill="none" stroke={c.success} strokeWidth={4.5}
                strokeLinecap="round" strokeLinejoin="round"/>
            </g>
            <Label x={w * .34} y={y} width={w * .52} size={28}>{item}</Label>
          </g>;
        })}
      </g>
    </svg>
  );
}

export default Preview;