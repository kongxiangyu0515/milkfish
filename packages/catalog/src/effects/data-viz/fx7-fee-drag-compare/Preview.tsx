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
  const { title, principal, ratePct, feePct, years } = params;

  const rate = ratePct / 100;
  const netRate = Math.max(0, (ratePct - feePct) / 100);
  const noFee = (yr: number) => principal * Math.pow(1 + rate, yr);
  const withFee = (yr: number) => principal * Math.pow(1 + netRate, yr);
  const maxVal = noFee(years);

  const padX = w * 0.11;
  const chartW = w - padX * 2;
  const baseY = h * 0.74;
  const chartH = h * 0.48;
  const x = (yr: number) => padX + (yr / years) * chartW;
  const y = (val: number) => baseY - (val / maxVal) * chartH;

  const samples = 120;
  const reveal = easeOutCubic(clamp(holdProgress / 0.9));
  const shown = Math.max(1, Math.round(reveal * samples));

  const a: string[] = [];
  const b: string[] = [];
  const area: string[] = [];
  for (let i = 0; i <= shown; i++) {
    const yr = (i / samples) * years;
    a.push(`${x(yr).toFixed(1)},${y(noFee(yr)).toFixed(1)}`);
    b.push(`${x(yr).toFixed(1)},${y(withFee(yr)).toFixed(1)}`);
    area.push(`${x(yr).toFixed(1)},${y(noFee(yr)).toFixed(1)}`);
  }
  for (let i = shown; i >= 0; i--) {
    const yr = (i / samples) * years;
    area.push(`${x(yr).toFixed(1)},${y(withFee(yr)).toFixed(1)}`);
  }

  const drag = Math.round(noFee(years) - withFee(years));

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%"
      className={className} fontFamily="Arial, sans-serif" fill={c.inkPrimary} fontWeight={600}>
      <rect width={w} height={h} fill={c.bg} />
      <g opacity={enter * (1 - exit)}>
        <text x={padX} y={h * 0.1} fontSize={fit(title, chartW, 42)}>{title}</text>

        <line x1={padX} y1={baseY} x2={w - padX} y2={baseY} stroke={c.stroke} strokeWidth={2} />
        <line x1={padX} y1={baseY} x2={padX} y2={baseY - chartH} stroke={c.stroke} strokeWidth={2} />

        <polygon points={area.join(" ")} fill={c.accentSoft} fillOpacity={0.6} />
        <polyline points={b.join(" ")} fill="none" stroke={c.danger} strokeWidth={4} strokeLinejoin="round" />
        <polyline points={a.join(" ")} fill="none" stroke={c.accent} strokeWidth={5} strokeLinejoin="round" />

        <text x={x(0)} y={baseY + 32} fontSize={22} fill={c.inkSecondary}>0</text>
        <text x={x(years)} y={baseY + 32} textAnchor="end" fontSize={22} fill={c.inkSecondary}>{years} {locale === "en" ? " yr" : "年"}</text>

        <g transform={`translate(${padX} ${h * 0.86})`}>
          <rect y={-16} width={20} height={20} rx={5} fill={c.accent} />
          <text x={32} fontSize={24} fill={c.inkSecondary}>{locale === "en" ? "No fees" : "无费率"}</text>
          <rect x={150} y={-16} width={20} height={20} rx={5} fill={c.danger} />
          <text x={182} fontSize={24} fill={c.inkSecondary}>{locale === "en" ? "After fees" : "扣费后"}</text>
          <text x={w - padX * 2} textAnchor="end" fontSize={26} fill={c.inkPrimary}>{locale === "en" ? "Long-term cost " : "长期损耗约"} {drag}</text>
        </g>

        <text x={padX} y={h * 0.97} fontSize={20} fill={c.inkMuted}>{locale === "en" ? "Annual fee " : "按年费率"} {feePct}{locale === "en" ? "% · Illustration only" : "% 演示 · 不构成收益承诺"}</text>
      </g>
    </svg>
  );
}

export default Preview;
