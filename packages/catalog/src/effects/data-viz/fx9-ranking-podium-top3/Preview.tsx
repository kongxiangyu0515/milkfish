import React from "react";
import { clamp, easeOutCubic, resolvePhaseProgress, staggerProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { fit } from "../../talking-head/type-layout";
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
  const { title, entries } = parsed.data;
  const ranked = entries.map(row => {
    const [name, value] = split(row);
    return { name: name!, value: Number(value) };
  }).sort((a, b) => b.value - a.value);
  const baseY = h * .76;
  const xs = [w * .5, w * .25, w * .75];
  const highs = [.32, .23, .17];
  const widths = [w * .18, w * .16, w * .16];
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} textAnchor="middle" fill={c.inkPrimary}>
      <rect width={width} height={height} fill={c.bg}/>
      <g transform={`scale(${scale})`} opacity={easeOutCubic(enter) * (1 - exit ** 2)}>
        <rect x={w * .05} y={h * .06} width={w * .9} height={h * .88} rx={32} fill={c.surface} stroke={c.stroke}/>
        <text x={w / 2} y={h * .14} fontSize={42} fontWeight={700}>{title}</text>
        <line x1={w * .1} y1={baseY} x2={w * .9} y2={baseY} stroke={c.stroke} strokeWidth={4}/>
        {ranked.map((item, rank) => {
          const order = 2 - rank;
          const p = easeOutCubic(staggerProgress(hold, order, 3, .5));
          const bw = widths[rank]!, bh = h * highs[rank]! * p;
          const gold = rank === 0;
          return <g key={item.name} transform={`translate(${xs[rank]} 0)`}>
            <rect x={-bw / 2} y={baseY - bh} width={bw} height={bh} rx={18}
              fill={gold ? c.accent : c.surfaceAlt} stroke={gold ? c.accent : c.stroke} strokeWidth={3}/>
            <g opacity={clamp(p * 2 - .5)}>
              <circle cy={baseY - bh - 184} r={32} fill={gold ? c.accent : c.surfaceAlt}
                stroke={gold ? c.accent : c.stroke} strokeWidth={3}/>
              <text y={baseY - bh - 173} fontSize={32} fontWeight={900} fill={gold ? c.bg : c.inkMuted}>
                {String(rank + 1)}
              </text>
              <text y={baseY - bh - 112} fontSize={fit(item.name, bw - 18, 34)}
                fill={gold ? c.inkPrimary : c.inkSecondary}>{item.name}</text>
              <text y={baseY - bh - 52} fontSize={40} fontWeight={900}
                fill={gold ? c.accent : c.inkPrimary}>{item.value}</text>
            </g>
            <text y={baseY + 56} fontSize={26} fill={gold ? c.accent : c.inkMuted}>{locale === "en" ? "Ch. " : "第"}{String(rank + 1)}{locale === "en" ? " places" : "名"}</text>
          </g>;
        })}
      </g>
    </svg>
  );
}

export default Preview;