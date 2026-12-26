import React from "react";
import { clamp, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { Label } from "../Label";
import { split } from "../fields";
import { paramsSchema, type Params } from "./schema";

export function Preview({ locale, timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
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
  const { title, columns, rows } = parsed.data;
  const mX = w * .14, aX = w * .52, bX = w * .78;
  const headY = h * .20;
  const first = h * .265, step = h * .61 / rows.length;
  const scan = clamp((hold - .2) / .55);
  const barY = first + (rows.length - 1) * step * scan;
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} textAnchor="middle" fill={c.inkPrimary}>
      <rect width={width} height={height} fill={c.bg}/>
      <g transform={`scale(${scale})`} opacity={easeOutCubic(enter) * (1 - exit ** 2)}>
        <rect x={w * .06} y={h * .06} width={w * .88} height={h * .88} rx={32} fill={c.surface} stroke={c.stroke}/>
        <Label x={w / 2} y={h * .12} width={w * .8} size={44}>{title}</Label>
        <path d={`M${w * .08} ${headY + 26}h${w * .84}`} stroke={c.stroke} strokeWidth={2}/>
        <Label x={mX} y={headY} width={w * .3} size={30} numeric>{locale === "en" ? "Metric" : "指标"}</Label>
        {columns.map((name, i) => (
          <g key={name}>
            <Label x={i ? bX : aX} y={headY} width={w * .22} size={34}>{name}</Label>
            <rect x={(i ? bX : aX) - 30} y={headY + 16} width={60} height={6} rx={3} fill={c.accent} opacity={.7}/>
          </g>
        ))}
        {scan > 0 && <rect x={w * .085} y={barY - step * .42} width={w * .83} height={step * .84} rx={14}
          fill={c.accentSoft} opacity={scan * .55}/>}
        {rows.map((row, i) => {
          const [metric, unit, a, b] = split(row);
          const p = easeOutCubic(clamp(hold * rows.length - i));
          const y = first + step * i;
          return <g key={metric} opacity={clamp(p * 5) * (1 - clamp(exit * 2 - i / rows.length))}>
            <rect x={w * .09} y={y - step * .34} width={w * .82} height={step * .68} rx={12}
              fill={i % 2 ? c.surfaceAlt : c.surface} opacity={.9}/>
            <Label x={mX - 60} y={y} width={w * .24} size={30}>{metric!}</Label>
            <text x={mX - 60} y={y + 34} fontSize={20} fill={c.inkMuted}>{unit}</text>
            <Label x={aX} y={y} width={w * .2} size={36} numeric>{a!}</Label>
            <Label x={bX} y={y} width={w * .2} size={36} numeric>{b!}</Label>
          </g>;
        })}
      </g>
    </svg>
  );
}

export default Preview;
