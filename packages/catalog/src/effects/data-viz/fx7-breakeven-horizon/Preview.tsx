import React from "react";
import { clamp, easeInCubic, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { fit } from "../../../core/type-layout";
import type { Params } from "./schema";

export function Preview({ timeMs, durationMs, timing, aspectRatio, palette, params, className, locale }: EffectPreviewProps<Params>) {
  const en = locale === "en";
  const { width: w, height: h, viewBox } = getViewport(aspectRatio);
  const c = palette.tokens;
  const { enterProgress, holdProgress, exitProgress } = resolvePhaseProgress(timeMs, durationMs, timing);
  const enter = easeOutCubic(enterProgress);
  const exit = easeInCubic(exitProgress);
  const { title, principal, annualBenefit } = params;

  const breakevenYear = Math.ceil(principal / annualBenefit);
  const horizon = Math.max(2, breakevenYear + 1);

  const padX = w * 0.12;
  const chartW = w - padX * 2;
  const baseY = h * 0.6;
  const chartH = h * 0.3;
  const x = (yr: number) => padX + (yr / horizon) * chartW;
  const y = (val: number) => baseY - (Math.min(val, principal) / principal) * chartH;

  const reveal = easeOutCubic(clamp(holdProgress / 0.9));
  const shown = Math.max(1, Math.round(reveal * 120));
  const samples = 120;
  const pts: string[] = [];
  for (let i = 0; i <= shown; i++) {
    const yr = (i / samples) * horizon;
    pts.push(`${x(yr).toFixed(1)},${y(annualBenefit * yr).toFixed(1)}`);
  }

  const bx = x(breakevenYear);

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%"
      className={className} fontFamily="Arial, sans-serif" fill={c.inkPrimary} fontWeight={600}>
      <rect width={w} height={h} fill={c.bg} />
      <g opacity={enter * (1 - exit)}>
        <text x={padX} y={h * 0.12} fontSize={fit(title, chartW, 44)}>{title}</text>

        <line x1={padX} y1={baseY} x2={w - padX} y2={baseY} stroke={c.stroke} strokeWidth={2} />
        <line x1={padX} y1={baseY} x2={padX} y2={baseY - chartH} stroke={c.stroke} strokeWidth={2} />

        <line x1={padX} y1={y(principal)} x2={w - padX} y2={y(principal)} stroke={c.stroke}
          strokeWidth={2} strokeDasharray="6 6" />
        <text x={padX - 12} y={y(principal) + 6} textAnchor="end" fontSize={22} fill={c.inkSecondary}>{en ? "Cost" : "投入"}</text>

        <polyline points={pts.join(" ")} fill="none" stroke={c.accent} strokeWidth={5}
          strokeLinejoin="round" strokeLinecap="round" />

        <g opacity={reveal}>
          <line x1={bx} y1={baseY - chartH - 6} x2={bx} y2={baseY} stroke={c.danger} strokeWidth={3} />
          <circle cx={bx} cy={y(principal)} r={12} fill={c.highlight} stroke={c.danger} strokeWidth={4} />
          <text x={bx} y={baseY - chartH - 20} textAnchor="middle" fontSize={26} fill={c.danger}>{en ? "Break-even" : "回本"}</text>
        </g>

        <text x={x(0)} y={baseY + 32} fontSize={22} fill={c.inkSecondary}>0 {en ? "yr" : "年"}</text>
        <text x={x(horizon)} y={baseY + 32} textAnchor="end" fontSize={22} fill={c.inkSecondary}>{horizon} {en ? "yr" : "年"}</text>

        <text x={w / 2} y={h * 0.86} textAnchor="middle" fontSize={26} fill={c.inkPrimary}>
          {en ? `Break-even in ~${breakevenYear} years · ${annualBenefit} per year`
            : `约 ${breakevenYear} 年回本 · 每年回收 ${annualBenefit}`}
        </text>

        <text x={padX} y={h * 0.97} fontSize={20} fill={c.inkMuted}>{en ? "Example only · Returns are not guaranteed" : "演示数据 · 不构成收益承诺"}</text>
      </g>
    </svg>
  );
}

export default Preview;
