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
  const { title, guaranteeLabel, demoLabel, guaranteePct, demoPct, note } = params;

  const padX = w * 0.12;
  const barW = w - padX * 2;
  const unit = barW / 100;
  const layerH = 86;
  const gap = 22;
  const topY = h * 0.36;

  const g = easeOutCubic(clamp(holdProgress / 0.5));
  const d = easeOutCubic(clamp((holdProgress - 0.35) / 0.5));
  const explode = easeOutCubic(clamp((holdProgress - 0.3) / 0.4));

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%"
      className={className} fontFamily="Arial, sans-serif" fill={c.inkPrimary} fontWeight={600}>
      <rect width={w} height={h} fill={c.bg} />
      <g opacity={enter * (1 - exit)}>
        <text x={padX} y={h * 0.14} fontSize={fit(title, barW, 44)}>{title}</text>

        <g transform={`translate(${padX} ${topY + gap * explode})`}>
          <rect x={0} y={0} width={unit * demoPct * d} height={layerH} rx={12} fill={c.accentSoft}
            stroke={c.accentAlt} strokeWidth={3} strokeDasharray="10 8" />
          <text x={16} y={layerH / 2 + 10} fontSize={30} fill={c.inkSecondary}>{demoLabel} · {demoPct}%</text>
        </g>

        <g transform={`translate(${padX} ${topY + layerH + gap * (1 - explode)})`}>
          <rect x={0} y={0} width={unit * guaranteePct * g} height={layerH} rx={12} fill={c.success} />
          <text x={16} y={layerH / 2 + 10} fontSize={30} fill={c.inkPrimary}>{guaranteeLabel} · {guaranteePct}%</text>
        </g>

        <text x={w / 2} y={h * 0.78} textAnchor="middle" fontSize={24} fill={c.inkMuted}>{note}</text>
        <text x={padX} y={h * 0.97} fontSize={20} fill={c.inkMuted}>{locale === "en" ? "Illustration only · Returns may vary" : "演示数据 · 不构成收益承诺"}</text>
      </g>
    </svg>
  );
}

export default Preview;
