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
  const { title, riskLabel, rewardLabel, riskLevel, rewardLevel } = params;

  const padX = w * 0.14;
  const trackW = w - padX * 2;
  const trackH = 40;
  const sweep = easeOutCubic(clamp(holdProgress / 0.9));

  const gauge = (label: string, value: number, color: string, y: number) => {
    const x = padX + (value / 100) * trackW * sweep;
    return (
      <g key={label} transform={`translate(0 ${y})`}>
        <text x={padX} y={-14} fontSize={28} fill={c.inkSecondary}>{label}</text>
        <text x={padX + trackW} y={-14} textAnchor="end" fontSize={24} fill={c.inkMuted}>{locale === "en" ? "High" : "高"}</text>
        <text x={padX} y={-14} fontSize={24} fill={c.inkMuted}>{locale === "en" ? "Low" : "低"}</text>
        <rect x={padX} y={0} width={trackW} height={trackH} rx={20} fill={c.surfaceAlt} />
        <rect x={padX} y={0} width={x - padX} height={trackH} rx={20} fill={color} fillOpacity={0.35} />
        <line x1={x} y1={-10} x2={x} y2={trackH + 10} stroke={color} strokeWidth={6} strokeLinecap="round" />
        <text x={x} y={trackH + 42} textAnchor="middle" fontSize={26} fill={c.inkPrimary}>{Math.round(value)}</text>
      </g>
    );
  };

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%"
      className={className} fontFamily="Arial, sans-serif" fill={c.inkPrimary} fontWeight={600}>
      <rect width={w} height={h} fill={c.bg} />
      <g opacity={enter * (1 - exit)}>
        <text x={padX} y={h * 0.14} fontSize={fit(title, trackW, 44)}>{title}</text>
        {gauge(riskLabel, riskLevel, c.danger, h * 0.32)}
        {gauge(rewardLabel, rewardLevel, c.accent, h * 0.56)}
        <text x={padX} y={h * 0.97} fontSize={20} fill={c.inkMuted}>{locale === "en" ? "Illustration only · Returns may vary" : "示意刻度 · 不构成收益承诺 · 仅供说明"}</text>
      </g>
    </svg>
  );
}

export default Preview;
