import React from "react";
import { clamp, easeInCubic, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { fit } from "../../talking-head/type-layout";
import type { Params } from "./schema";

export function Preview({ timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const viewport = getViewport(aspectRatio);
  const scale = Math.min(viewport.width, viewport.height) / 720;
  const w = viewport.width / scale;
  const h = viewport.height / scale;
  const c = palette.tokens;
  const phase = resolvePhaseProgress(timeMs, durationMs, timing);
  const enter = phase.enterProgress;
  const exit = easeInCubic(phase.exitProgress);
  const { chapters, placement, activeProgressOverride, showPercent } = params;
  const progress = activeProgressOverride < 0 ? phase.rawProgress : clamp(activeProgressOverride / 100);
  const cursor = progress * chapters.length;
  const active = Math.min(Math.floor(cursor), chapters.length - 1);
  const width = w * 0.88;
  const slot = (width - 36) / chapters.length;
  const slide = Math.max(0, active - 1 + easeOutCubic(clamp((cursor - active) * 5)));
  const top = placement === "top";
  const rise = easeOutCubic(enter);
  const y = (top ? h * 0.07 : h * 0.93 - 152) + (top ? -32 : 32) * (1 - rise + exit);
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewport.viewBox} width="100%" height="100%"
      className={className} fontFamily="Arial, sans-serif" fill={c.inkPrimary}>
      <rect width="100%" height="100%" fill={c.bg} />
      <g transform={`scale(${scale})`}>
        <g transform={`translate(${w * 0.06} ${y})`} opacity={rise * (1 - exit)}>
          <rect width={width} height={152} rx={24} fill={c.surface} stroke={c.stroke} strokeWidth={2} />
          <g fontFamily="monospace" fontSize={21} fontWeight={700}>
            <text x={24} y={40} fill={c.inkSecondary}>CH 0{active + 1} / 0{chapters.length}</text>
            <text x={width - 24} y={40} textAnchor="end">
              {(progress * durationMs / 1000).toFixed(1)}s
              {showPercent && <tspan dx={22} fill={c.accent}>{Math.round(progress * 100)}%</tspan>}
            </text>
          </g>
          <rect x={24 + slide * slot} y={58} width={slot - 12} height={44} rx={22}
            fill={c.accentSoft} stroke={c.accent} strokeWidth={1.4}/>
          {chapters.map((chapter, i) => (
            <g key={i} transform={`translate(${24 + i * slot} 58)`}>
              <text x={(slot - 12) / 2} y={30} textAnchor="middle" fontWeight={active === i ? 700 : 500}
                fill={active === i ? c.inkPrimary : c.inkSecondary} fontSize={fit(chapter, slot - 26, 23)}>{chapter}</text>
              <rect y={58} width={slot - 12} height={10} rx={5} fill={c.surfaceAlt} />
              <rect y={58} width={(slot - 12) * clamp(cursor - i)} height={10} rx={5} fill={c.accent} />
            </g>
          ))}
        </g>
      </g>
    </svg>
  );
}

export default Preview;
