import React from "react";
import { clamp, easeInCubic, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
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

  const padX = w * 0.12;
  const cardW = w - padX * 2;
  const rowH = Math.min(92, h * 0.13);
  const gap = 14;
  const topY = h * 0.24;

  const check = (i: number) => easeOutCubic(clamp((holdProgress - i * 0.6 / items.length) / 0.14));
  const doneCount = items.reduce((s, _, i) => s + (check(i) >= 0.999 ? 1 : 0), 0);

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%"
      className={className} fontFamily="Arial, sans-serif" fill={c.inkPrimary} fontWeight={600}>
      <rect width={w} height={h} fill={c.bg} />
      <g opacity={enter * (1 - exit)}>
        <text x={padX} y={h * 0.13} fontSize={fit(title, cardW * 0.6, 42)}>{title}</text>
        <text x={w - padX} y={h * 0.13} textAnchor="end" fontSize={34} fill={c.accent}>
          {doneCount}/{items.length}
        </text>

        {items.map((item, i) => {
          const p = check(i);
          const y = topY + i * (rowH + gap);
          return (
            <g key={i} opacity={Math.min(1, p + 0.001)} transform={`translate(${padX} ${y})`}>
              <rect width={cardW} height={rowH} rx={16} fill={c.surface} stroke={c.stroke} strokeWidth={2} />
              <rect x={22} y={rowH / 2 - 22} width={44} height={44} rx={10}
                fill={p > 0.5 ? c.success : c.surfaceAlt} stroke={p > 0.5 ? c.success : c.stroke} strokeWidth={2} />
              <path d={`M${22 + 11} ${rowH / 2} L${22 + 20} ${rowH / 2 + 10} L${22 + 35} ${rowH / 2 - 11}`}
                fill="none" stroke={c.highlight} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round"
                opacity={p > 0.5 ? 1 : 0} />
              <text x={92} y={rowH / 2 + 12} fontSize={fit(item, cardW - 150, 30)}>{item}</text>
            </g>
          );
        })}
      </g>
    </svg>
  );
}

export default Preview;
