import React from "react";
import { clamp, easeInCubic, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { fit } from "../../../core/type-layout";
import type { Params } from "./schema";

export function Preview({ locale, timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const { width: w, height: h, viewBox } = getViewport(aspectRatio);
  const c = palette.tokens;
  const { enterProgress, holdProgress, exitProgress } = resolvePhaseProgress(timeMs, durationMs, timing);
  const enter = easeOutCubic(enterProgress);
  const exit = easeInCubic(exitProgress);
  const { title, myth, fact } = params;

  const wide = aspectRatio === "16:9";
  const m = easeOutCubic(clamp(holdProgress / 0.5));
  const f = easeOutCubic(clamp((holdProgress - 0.35) / 0.5));

  const padX = w * 0.08;
  const cardW = w - padX * 2;
  const gap = 20;
  const colW = wide ? (cardW - gap) / 2 : cardW;
  const colH = wide ? h * 0.4 : h * 0.27;
  const topY = h * 0.22;
  const col2Y = wide ? topY : topY + colH + gap;

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%"
      className={className} fontFamily="Arial, sans-serif" fill={c.inkPrimary} fontWeight={600}>
      <rect width={w} height={h} fill={c.bg} />
      <g opacity={enter * (1 - exit)}>
        <text x={padX} y={h * 0.13} fontSize={fit(title, cardW, 44)}>{title}</text>

        <g opacity={m} transform={`translate(${padX} ${topY})`}>
          <rect width={colW} height={colH} rx={20} fill={c.surface} stroke={c.danger} strokeWidth={3} />
          <circle cx={52} cy={52} r={22} fill={c.danger} />
          <path d="M42 42 L62 62 M62 42 L42 62" stroke={c.highlight} strokeWidth={5} strokeLinecap="round" />
          <text x={88} y={62} fontSize={fit((locale === "en" ? "Myth" : "误区"), colW - 120, 34)} fill={c.danger}>{locale === "en" ? "Myth" : "误区"}</text>
          <text x={40} y={colH / 2 + 44} fontSize={fit(myth, colW - 80, 30)} fill={c.inkPrimary}>{myth}</text>
        </g>

        <g opacity={f} transform={`translate(${wide ? padX + colW + gap : padX} ${col2Y})`}>
          <rect width={colW} height={colH} rx={20} fill={c.surface} stroke={c.success} strokeWidth={3} />
          <circle cx={52} cy={52} r={22} fill={c.success} />
          <path d="M41 52 L49 60 L63 43" fill="none" stroke={c.highlight} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />
          <text x={88} y={62} fontSize={fit((locale === "en" ? "Fact" : "真相"), colW - 120, 34)} fill={c.success}>{locale === "en" ? "Fact" : "真相"}</text>
          <text x={40} y={colH / 2 + 44} fontSize={fit(fact, colW - 80, 30)} fill={c.inkPrimary}>{fact}</text>
        </g>
      </g>
    </svg>
  );
}

export default Preview;
