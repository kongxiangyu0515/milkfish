import React from "react";
import { clamp, easeOutBack, easeOutCubic, lerp, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { Label } from "../Label";
import { split } from "../fields";
import { paramsSchema, type Params } from "./schema";

export function Preview({ locale, timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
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
  const { title, xLabel, yLabel, points } = parsed.data;
  const rows = points.map(point => {
    const parts = split(point);
    return { label: parts[0]!, x: Number(parts[1]), y: Number(parts[2]) };
  });
  const maxX = Math.max(1, ...rows.map(row => row.x));
  const maxY = Math.max(1, ...rows.map(row => row.y));
  const left = w * .16, right = w * .9;
  const top = h * .24, bottom = h * .76;
  const px = (value: number) => lerp(left, right, clamp(value / maxX));
  const py = (value: number) => lerp(bottom, top, clamp(value / maxY));
  const zone = easeOutCubic(clamp((hold - .5) / .26));
  const zoneRight = px(maxX * .42);
  const zoneTop = py(maxY * .44);
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} textAnchor="middle" fill={c.inkPrimary}>
      <rect width={width} height={height} fill={c.bg}/>
      <g transform={`scale(${scale})`} opacity={easeOutCubic(enter) * (1 - exit ** 2)}>
        <rect x={w * .05} y={h * .06} width={w * .9} height={h * .88} rx={30} fill={c.surface} stroke={c.stroke}/>
        <Label x={w / 2} y={h * .14} width={w * .74} size={38}>{title}</Label>
        {[0, .25, .5, .75, 1].map(f => (
          <g key={f}>
            <line x1={left} y1={lerp(bottom, top, f)} x2={right} y2={lerp(bottom, top, f)}
              stroke={c.stroke} strokeWidth={1.3} opacity={.45} strokeDasharray="5 9"/>
            <line x1={lerp(left, right, f)} y1={top} x2={lerp(left, right, f)} y2={bottom}
              stroke={c.stroke} strokeWidth={1.3} opacity={.45} strokeDasharray="5 9"/>
          </g>
        ))}
        <rect x={left} y={zoneTop} width={Math.max(0, (zoneRight - left) * zone)} height={bottom - zoneTop}
          fill={c.accentSoft} opacity={.7}/>
        <rect x={left} y={zoneTop} width={Math.max(0, (zoneRight - left) * zone)} height={bottom - zoneTop}
          fill="none" stroke={c.accent} strokeWidth={2} strokeDasharray="8 6" opacity={zone}/>
        <text x={left + 10} y={zoneTop - 12} fontSize={22} fill={c.accent} textAnchor="start">{(locale === "en" ? "Optimal range" : "最优区间")}</text>
        <line x1={left} y1={top - 10} x2={left} y2={bottom} stroke={c.inkMuted} strokeWidth={2.4}/>
        <line x1={left} y1={bottom} x2={right + 14} y2={bottom} stroke={c.inkMuted} strokeWidth={2.4}/>
        <path d={"M" + (right + 14) + " " + bottom + "l-14 -7v14Z"} fill={c.inkMuted}/>
        <path d={"M" + left + " " + (top - 10) + "l-7 14h14Z"} fill={c.inkMuted}/>
        <text x={w / 2} y={bottom + 48} fontSize={26} fill={c.inkSecondary}>{xLabel}</text>
        <text x={left - 46} y={(top + bottom) / 2} fontSize={26} fill={c.inkSecondary}
          transform={"rotate(-90 " + (left - 46) + " " + (top + bottom) / 2 + ")"}>{yLabel}</text>
        {rows.map((row, i) => {
          const pop = easeOutBack(clamp(hold * 2.2 - i * .18));
          const x = px(row.x), y = py(row.y);
          return <g key={row.label} opacity={clamp(pop * 2)}>
            <circle cx={x} cy={y} r={Math.min(w * .016, 18) * clamp(pop)} fill={c.accent} stroke={c.bg} strokeWidth={3}/>
            <circle cx={x} cy={y} r={Math.min(w * .03, 34) * clamp(pop)} fill="none" stroke={c.accent} strokeWidth={1.6} opacity={.4}/>
            <Label x={x} y={y - Math.min(w * .03, 34) - 14} width={tall ? w * .3 : w * .18} size={24}>{row.label}</Label>
          </g>;
        })}
      </g>
    </svg>
  );
}

export default Preview;