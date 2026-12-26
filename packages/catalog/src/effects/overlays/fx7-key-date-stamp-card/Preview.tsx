import React from "react";
import { clamp, easeInCubic, easeOutBack, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { fit } from "../../../core/type-layout";
import type { Params } from "./schema";

export function Preview({ timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const { width: w, height: h, viewBox } = getViewport(aspectRatio);
  const c = palette.tokens;
  const { enterProgress, holdProgress, exitProgress } = resolvePhaseProgress(timeMs, durationMs, timing);
  const enter = easeOutCubic(enterProgress);
  const exit = easeInCubic(exitProgress);
  const { year, title, note } = params;

  const stamp = easeOutBack(clamp(holdProgress / 0.5));
  const text = easeOutCubic(clamp((holdProgress - 0.3) / 0.5));

  const cardW = Math.min(w * 0.68, 820);
  const cardH = 240;
  const x = (w - cardW) / 2;
  const y = h * 0.4;
  const ringX = 130;

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%"
      className={className} fontFamily="Arial, sans-serif" fill={c.inkPrimary} fontWeight={600}>
      <rect width={w} height={h} fill={c.bg} />
      <g opacity={enter * (1 - exit)} transform={`translate(${x} ${y})`}>
        <rect width={cardW} height={cardH} rx={24} fill={c.surface} stroke={c.stroke} strokeWidth={2} />

        <g transform={`translate(${ringX} ${cardH / 2}) scale(${stamp})`} textAnchor="middle">
          <circle r={82} fill="none" stroke={c.accent} strokeWidth={4} strokeDasharray="10 10" />
          <circle r={64} fill={c.accentSoft} />
          <text fontSize={30} fill={c.inkPrimary}>{year}</text>
        </g>

        <g opacity={text}>
          <text x={250} y={104} fontSize={fit(title, cardW - 290, 44)} fontWeight={800}>{title}</text>
          <line x1={250} y1={128} x2={cardW - 40} y2={128} stroke={c.stroke} strokeWidth={2} />
          <text x={250} y={176} fontSize={fit(note, cardW - 290, 30)} fill={c.inkSecondary}>{note}</text>
        </g>
      </g>
    </svg>
  );
}

export default Preview;
