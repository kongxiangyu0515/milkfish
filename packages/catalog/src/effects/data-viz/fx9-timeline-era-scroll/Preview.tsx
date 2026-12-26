import React from "react";
import { clamp, easeInOutCubic, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { fit } from "../../talking-head/type-layout";
import { split } from "../fields";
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
  const { title, eras } = parsed.data;
  const rows = eras.map(row => {
    const [year, label] = split(row);
    return { year: year!, label: label! };
  });
  const n = rows.length;
  const pan = easeInOutCubic(hold) * w * .06;
  const baseY = h * .6;
  const x0 = w * .22;
  const step = (w * .56) / (n - 1);
  const active = Math.min(n - 1, Math.floor(hold * n));
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} textAnchor="middle" fill={c.inkPrimary}>
      <rect width={width} height={height} fill={c.bg}/>
      <g transform={`scale(${scale})`} opacity={easeOutCubic(enter) * (1 - exit ** 2)}>
        <rect x={w * .05} y={h * .06} width={w * .9} height={h * .88} rx={32} fill={c.surface} stroke={c.stroke}/>
        <text x={w / 2} y={h * .14} fontSize={42} fontWeight={700}>{title}</text>
        <g transform={`translate(${-pan} 0)`}>
          <line x1={w * .08} y1={baseY} x2={w * .92} y2={baseY} stroke={c.stroke} strokeWidth={5} strokeLinecap="round"/>
          <line x1={w * .08} y1={baseY} x2={w * .08 + (w * .84) * easeOutCubic(clamp((hold - .02) / .4))} y2={baseY}
            stroke={c.accent} strokeWidth={5} strokeLinecap="round"/>
          {Array.from({ length: 13 }, (_, i) => {
            const x = w * .1 + (w * .8 * i) / 12;
            return <line key={i} x1={x} y1={baseY - (i % 3 ? 10 : 18)} x2={x} y2={baseY}
              stroke={c.stroke} strokeWidth={3} opacity={.7}/>;
          })}
          {rows.map((era, i) => {
            const x = x0 + step * i;
            const on = i === active;
            const p = easeOutCubic(clamp(hold * n * 1.4 - i * 1.4));
            return <g key={era.year} transform={`translate(${x} 0)`}>
              <line y1={baseY} y2={baseY - 52} stroke={on ? c.accent : c.stroke} strokeWidth={on ? 5 : 3}/>
              <circle cy={baseY} r={on ? 17 : 11} fill={on ? c.accent : c.surfaceAlt}
                stroke={on ? c.accent : c.stroke} strokeWidth={3}/>
              <g transform={`translate(0 ${(1 - p) * 34})`} opacity={clamp(p * 2.5)}>
                <rect x={-w * .105} y={baseY - 52 - h * .17} width={w * .21} height={h * .15} rx={18}
                  fill={on ? c.accentSoft : c.surfaceAlt} stroke={on ? c.accent : c.stroke} strokeWidth={on ? 4 : 2}/>
                <text y={baseY - 52 - h * .17 + h * .062} fontSize={fit(era.label, w * .185, 30)}
                  fill={on ? c.inkPrimary : c.inkSecondary}>{era.label}</text>
                <rect x={-w * .045} y={baseY - 52 - h * .17 + h * .085} width={w * .09} height={h * .012} rx={h * .006}
                  fill={on ? c.accent : c.stroke} opacity={.6}/>
              </g>
              <text y={baseY + 54} fontSize={30} fill={on ? c.accent : c.inkMuted}>{era.year}</text>
            </g>;
          })}
        </g>
      </g>
    </svg>
  );
}

export default Preview;