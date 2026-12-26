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
  const { title, baseAmount, inflationPct, years } = params;

  const real = baseAmount / Math.pow(1 + inflationPct / 100, years);
  const ratio = real / baseAmount;
  const eroded = Math.round((1 - ratio) * 100);

  const padX = w * 0.16;
  const axisY = h * 0.78;
  const chartH = h * 0.46;
  const barW = Math.min(180, w * 0.2);
  const colW = (w - padX * 2) / 2;
  const grow = easeOutCubic(clamp(holdProgress / 0.9));

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%"
      className={className} fontFamily="Arial, sans-serif" fill={c.inkPrimary} fontWeight={600}>
      <rect width={w} height={h} fill={c.bg} />
      <g opacity={enter * (1 - exit)}>
        <text x={padX} y={h * 0.12} fontSize={fit(title, w - padX * 2, 44)}>{title}</text>

        <line x1={padX} y1={axisY} x2={w - padX} y2={axisY} stroke={c.stroke} strokeWidth={2} />

        <g transform={`translate(${padX + colW * 0.5} ${axisY})`} textAnchor="middle">
          <rect x={-barW / 2} y={-chartH * grow} width={barW} height={chartH * grow} rx={10} fill={c.accent} />
          <text y={-chartH - 14} fontSize={30} fill={c.inkPrimary}>{baseAmount}</text>
          <text y={32} fontSize={26} fill={c.inkSecondary}>{locale === "en" ? "Nominal" : "当年名义"}</text>
        </g>

        <g transform={`translate(${padX + colW * 1.5} ${axisY})`} textAnchor="middle">
          <rect x={-barW / 2} y={-chartH * ratio * grow} width={barW} height={chartH * ratio * grow} rx={10} fill={c.inkMuted} />
          <text y={-chartH * ratio - 14} fontSize={30} fill={c.inkPrimary}>{Math.round(real * 10) / 10}</text>
          <text y={32} fontSize={26} fill={c.inkSecondary}>{years} {locale === "en" ? " yr later" : "年后实际"}</text>
        </g>

        <g transform={`translate(${w / 2} ${h * 0.28})`} textAnchor="middle">
          <rect x={-150} y={-34} width={300} height={62} rx={16} fill={c.surfaceAlt} opacity={grow} />
          <text fontSize={30} fill={c.danger} opacity={grow}>{locale === "en" ? "Loss of " : "缩水约"} {eroded}%</text>
        </g>

        <text x={padX} y={h * 0.97} fontSize={20} fill={c.inkMuted}>{locale === "en" ? "Assumed inflation " : "假设通胀率恒定为"} {inflationPct}{locale === "en" ? "% · Example" : "% · 演示"}</text>
      </g>
    </svg>
  );
}

export default Preview;
