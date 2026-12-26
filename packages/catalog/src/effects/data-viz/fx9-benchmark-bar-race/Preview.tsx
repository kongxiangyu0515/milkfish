import React from "react";
import { clamp, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { Label } from "../Label";
import { split } from "../fields";
import { paramsSchema, type Params } from "./schema";

export function Preview({ timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const { width, height, viewBox, isPortrait: tall } = getViewport(aspectRatio);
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
  const { title, bars } = parsed.data;
  const values = bars.map(s => Number(split(s)[1]));
  const max = Math.max(...values);
  const labelX = w * .16, trackX = w * .24, trackW = w * .58;
  const first = h * .24, step = h * .58 / bars.length;
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} textAnchor="middle" fill={c.inkPrimary}>
      <rect width={width} height={height} fill={c.bg}/>
      <g transform={`scale(${scale})`} opacity={easeOutCubic(enter) * (1 - exit ** 2)}>
        <rect x={w * .06} y={h * .06} width={w * .88} height={h * .88} rx={32} fill={c.surface} stroke={c.stroke}/>
        <Label x={w / 2} y={h * .13} width={w * .8} size={42}>{title}</Label>
        {[0, .25, .5, .75, 1].map(f => (
          <line key={f} x1={trackX + trackW * f} y1={h * .175} x2={trackX + trackW * f} y2={first + step * (bars.length - .5)}
            stroke={c.stroke} strokeWidth={1.5} opacity={.5}/>
        ))}
        {bars.map((bar, i) => {
          const [label, value] = split(bar);
          const v = Number(value);
          const lead = v === max;
          const p = easeOutCubic(clamp((hold * .8 * bars.length - i) / (bars.length - 1) * 1.4));
          const y = first + step * i;
          return <g key={label}>
            <Label x={labelX - 30} y={y} width={w * .13} size={30}>{label!}</Label>
            <rect x={trackX} y={y - 24} width={trackW} height={48} rx={24} fill={c.surfaceAlt}/>
            <rect x={trackX} y={y - 24} width={trackW * (v / max) * p} height={48} rx={24}
              fill={lead ? c.accent : c.accentSoft}/>
            {lead && <text x={trackX + trackW * (v / max) * p - 26} y={y + 11} fontSize={30} fill={c.bg}>★</text>}
            <Label x={w * .93} y={y} width={w * .1} size={30} numeric>{value!}</Label>
          </g>;
        })}
      </g>
    </svg>
  );
}

export default Preview;
