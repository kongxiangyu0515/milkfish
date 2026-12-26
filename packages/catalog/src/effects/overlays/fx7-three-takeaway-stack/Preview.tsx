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
  const { title, items } = params;

  const padX = w * 0.1;
  const cardW = w - padX * 2;
  const cardH = Math.min(112, h * 0.16);
  const gap = 20;
  const topY = h * 0.24;

  const pop = (i: number) => {
    const p = clamp((holdProgress - i * 0.55 / items.length) / 0.22);
    return easeOutBack(p);
  };

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%"
      className={className} fontFamily="Arial, sans-serif" fill={c.inkPrimary} fontWeight={600}>
      <rect width={w} height={h} fill={c.bg} />
      <g opacity={enter * (1 - exit)}>
        <text x={padX} y={h * 0.13} fontSize={fit(title, cardW, 44)}>{title}</text>

        {items.map((item, i) => {
          const p = pop(i);
          const y = topY + i * (cardH + gap);
          return (
            <g key={i} opacity={p} transform={`translate(${padX + (cardW * (1 - p)) / 2} ${y}) scale(${0.7 + 0.3 * p})`}>
              <rect width={cardW * p} height={cardH} rx={18} fill={c.surface} stroke={c.stroke} strokeWidth={2} />
              <circle cx={48} cy={cardH / 2} r={24} fill={c.accent} />
              <text x={48} y={cardH / 2 + 10} textAnchor="middle" fontSize={26} fill={c.highlight}>0{i + 1}</text>
              <text x={92} y={cardH / 2 + 12} fontSize={fit(item, cardW - 140, 32)}>{item}</text>
            </g>
          );
        })}
      </g>
    </svg>
  );
}

export default Preview;
