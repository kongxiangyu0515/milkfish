import React from "react";
import { resolvePhaseProgress, easeOutCubic, easeInCubic } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import type { Params } from "./schema";

export function Preview({ timeMs, durationMs, timing, palette, params, aspectRatio, className }: EffectPreviewProps<Params>) {
  const { width: w, height: h, viewBox, isLandscape: wide } = getViewport(aspectRatio);
  const c = palette.tokens;
  const { enterProgress: enter, exitProgress: exit } = resolvePhaseProgress(timeMs, durationMs, timing);
  const { title, percentage, primaryLabel, secondaryLabel, footnote } = params;
  const value = percentage * easeOutCubic(enter);
  const shown = Math.round(value);
  const radius = wide ? 196 : Math.min(w*0.29,h*0.19);
  const span = wide ? 470 : w*0.78;
  const legendX = wide ? w*0.54 : (w-span)/2;
  const legendY = wide ? h*0.46 : h*0.75;
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fill={c.inkPrimary} fontWeight={600}>
      <rect width={w} height={h} fill={c.bg} />
      <g opacity={1 - easeInCubic(exit)}>
        <text x={wide ? legendX : w/2} y={wide ? h*0.29 : h*0.105} textAnchor={wide ? "start" : "middle"}
          fontSize={Math.min(46,span/Math.max(1,title.length))}>{title}</text>
        <g transform={`translate(${wide ? w*0.28 : w/2} ${wide ? h/2 : h*0.405})`}>
          {Array.from({length:60},(_,i) => (
            <path key={i} transform={`rotate(${i*6})`} d={`M0 ${-radius-32}v${i%5 ? -8 : -17}`}
              stroke={c.inkMuted} strokeWidth={i%5 ? 2 : 4} />
          ))}
          <g fill="none" strokeWidth={36}>
            <circle r={radius} stroke={c.accentSoft} />
            <circle r={radius} stroke={c.accent} transform="rotate(-90)" pathLength={1}
              strokeDasharray="1 1" strokeDashoffset={1-value/100} />
          </g>
          <text y={30} textAnchor="middle" fontSize={92}>{shown}%</text>
        </g>
        <g transform={`translate(${legendX} ${legendY})`}>
          {[primaryLabel,secondaryLabel].map((label,i) => (
            <g key={i} transform={`translate(0 ${i*76})`}>
              <rect y={-24} width={24} height={24} rx={6} fill={i ? c.accentSoft : c.accent} />
              <text x={42} fontSize={Math.min(30,(span-150)/Math.max(1,label.length))}>{label}</text>
              <text x={span} textAnchor="end" fontSize={34}>{i ? 100-shown : shown}%</text>
              <path d={`M0 24h${span}`} stroke={c.stroke} strokeWidth={2} />
            </g>
          ))}
          <text y={154} fill={c.inkSecondary} fontSize={Math.min(24,span/Math.max(1,footnote.length))}>{footnote}</text>
        </g>
      </g>
    </svg>
  );
}

export default Preview;
