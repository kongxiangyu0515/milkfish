import React from "react";
import { clamp, easeInCubic, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { em, fit } from "../../talking-head/type-layout";
import { paramsSchema, defaultParams, type Params } from "./schema";

export function Preview({ timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const { width, height, viewBox } = getViewport(aspectRatio);
  const scale = Math.min(width, height) / 1000;
  const W = width / scale, H = height / scale;
  const c = palette.tokens;
  const phase = resolvePhaseProgress(timeMs, durationMs, timing);
  const enter = easeOutCubic(phase.enterProgress);
  const exit = easeInCubic(phase.exitProgress);
  const opacity = enter * (1 - exit);
  const input = paramsSchema.safeParse(params);
  const { url } = input.success ? input.data : defaultParams;
  const chars = Array.from(url);
  const hold = phase.holdProgress;
  const typed = clamp((hold - 0.08) / 0.45);
  const typedCount = Math.floor(typed * chars.length);
  const load = clamp((hold - 0.55) / 0.35);
  const done = load >= 1;
  const barW = Math.min(W * 0.9, 720);
  const barH = 98;
  const fontSize = fit(url, barW - 186, 34);
  const shown = chars.slice(0, typedCount).join("");
  const cursorX = 92 + em(shown) * fontSize + 3;
  const y = H * 0.08 - (1 - enter) * 60 - exit * 60;
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} className={className} fontFamily="Arial, sans-serif">
      <rect width={W} height={H} fill={c.bg} />
      <g transform={`scale(${scale})`}>
        <g transform={`translate(${(W - barW) / 2} ${y})`} opacity={opacity}>
          <rect x={0} y={8} width={barW} height={barH} rx={26} fill={c.inkMuted} opacity={0.16} />
          <rect width={barW} height={barH} rx={26} fill={c.surface} stroke={done ? c.accent : c.stroke} strokeWidth={3} />
          <g fill="none" stroke={c.inkSecondary} strokeWidth={5.5} strokeLinecap="round">
            <circle cx={46} cy={48} r={15} />
            <line x1={57} y1={59} x2={72} y2={74} />
          </g>
          <text x={92} y={49} dominantBaseline="central" fontSize={fontSize} fontWeight={600} fill={c.inkPrimary}>
            {shown}
          </text>
          {!done && <line x1={cursorX} y1={30} x2={cursorX} y2={68} stroke={c.accent} strokeWidth={4} opacity={0.9} />}
          {done && (
            <g transform={`translate(${barW - 58} 48)`}>
              <circle r={24} fill={c.success} opacity={0.16} />
              <path d="M-11 1 l8 8 l15 -17" fill="none" stroke={c.success} strokeWidth={6}
                strokeLinecap="round" strokeLinejoin="round" />
            </g>
          )}
          <rect x={1.5} y={barH - 12} width={barW - 3} height={10} rx={5} fill={c.surfaceAlt} />
          <rect x={1.5} y={barH - 12} width={(barW - 3) * load} height={10} rx={5} fill={c.accent} />
        </g>
      </g>
    </svg>
  );
}

export default Preview;
