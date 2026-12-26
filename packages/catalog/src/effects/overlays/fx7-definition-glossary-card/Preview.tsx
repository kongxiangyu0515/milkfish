import React from "react";
import { clamp, easeInCubic, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { fit, wrap } from "../../../core/type-layout";
import type { Params } from "./schema";

export function Preview({ locale, timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const { width: w, height: h, viewBox } = getViewport(aspectRatio);
  const c = palette.tokens;
  const { enterProgress, holdProgress, exitProgress } = resolvePhaseProgress(timeMs, durationMs, timing);
  const enter = easeOutCubic(enterProgress);
  const exit = easeInCubic(exitProgress);
  const { term, definition } = params;

  const t = easeOutCubic(clamp(holdProgress / 0.4));
  const d = easeOutCubic(clamp((holdProgress - 0.35) / 0.5));

  const cardW = Math.min(w * 0.72, 860);
  const cardH = 260;
  const x = (w - cardW) / 2;
  const y = h * 0.38;
  const lines = wrap(definition, cardW / 34);

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%"
      className={className} fontFamily="Arial, sans-serif" fill={c.inkPrimary} fontWeight={600}>
      <rect width={w} height={h} fill={c.bg} />
      <g opacity={enter * (1 - exit)} transform={`translate(${x} ${y})`}>
        <rect width={cardW} height={cardH} rx={24} fill={c.surface} stroke={c.stroke} strokeWidth={2} />
        <rect x={0} y={0} width={10} height={cardH} rx={5} fill={c.accent} />
        <text x={44} y={72} fontSize={fit(term, cardW - 88, 52)} fill={c.accent} opacity={t} fontWeight={800}>{term}</text>
        <line x1={44} y1={100} x2={cardW - 44} y2={100} stroke={c.stroke} strokeWidth={2} opacity={t} />
        <text x={44} y={136} fontSize={24} fill={c.inkSecondary} opacity={d}>{locale === "en" ? "In plain words" : "白话解释"}</text>
        {lines.map((line, i) => (
          <text key={i} x={44} y={176 + i * 40} fontSize={30} fill={c.inkPrimary} opacity={d}>{line}</text>
        ))}
      </g>
    </svg>
  );
}

export default Preview;
