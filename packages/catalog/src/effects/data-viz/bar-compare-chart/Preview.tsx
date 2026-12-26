import React from "react";
import { resolvePhaseProgress, easeOutCubic, easeInCubic, staggerProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import type { Params } from "./schema";

export function Preview({ timeMs, durationMs, timing, palette, params, aspectRatio, className }: EffectPreviewProps<Params>) {
  const { width: w, height: h, viewBox, isLandscape: wide } = getViewport(aspectRatio);
  const c = palette.tokens;
  const { enterProgress: enter, exitProgress: exit } = resolvePhaseProgress(timeMs, durationMs, timing);
  const { title, series, unit, highlightMax } = params;
  const peak = Math.max(...series.map(item => item.value));
  const selected = highlightMax ? series.findIndex(item => item.value === peak) : -1;
  const floor = Math.min(0, ...series.map(item => item.value));
  const ceiling = Math.max(0, peak);
  const bottom = h * (floor < 0 ? 0.76 : 0.82);
  const plot = bottom - h * 0.32;
  const range = ceiling - floor || 1;
  const baseline = bottom + floor / range * plot;
  const slot = w * 0.84 / series.length;
  const bar = slot * 0.61;
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fill={c.inkPrimary} fontWeight={600}>
      <rect width={w} height={h} fill={c.bg} />
      <g opacity={1 - easeInCubic(exit)}>
        <g transform={`translate(${w*0.08} 0)`}>
          <text y={h*0.16} fontSize={Math.min(48,w*0.84/Math.max(1,title.length))}>{title}</text>
          {[1,2,3,4].map(i => (
            <path key={i} d={`M0 ${bottom-plot*i/4}h${w*0.84}`} stroke={c.stroke} strokeDasharray="8 8" strokeWidth={2} />
          ))}
          {series.map(({label,value},i) => {
            const progress = easeOutCubic(staggerProgress(enter,i,series.length,0.6));
            const height = Math.abs(value / range) * plot * progress;
            const top = value < 0 ? baseline : baseline - height;
            const active = selected === i;
            const reading = value + unit;
            return (
              <g key={i} transform={`translate(${slot*(i+0.5)} 0)`} textAnchor="middle">
                <rect x={-bar/2} y={top} width={bar} height={height} rx={8}
                  fill={active ? c.accent : c.accentSoft} stroke={active ? c.accent : c.stroke} strokeWidth={2} />
                <text y={value < 0 ? baseline + height + 38 : top - 20} opacity={progress} fontSize={Math.min(36,slot*0.9/reading.length)}>{reading}</text>
                <text y={bottom + (floor < 0 ? 86 : 48)} fontSize={Math.min(29,slot*0.9/label.length)} fill={c.inkSecondary}>{label}</text>
              </g>
            );
          })}
          <path d={`M0 ${baseline}h${w*0.84}`} stroke={c.inkMuted} strokeWidth={2} />
        </g>
      </g>
    </svg>
  );
}

export default Preview;
