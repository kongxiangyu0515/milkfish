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
  const { title, principal, ratePct, years, showSimple } = params;

  const rate = ratePct / 100;
  const valueAt = (yr: number) => principal * Math.pow(1 + rate, yr);
  const simpleAt = (yr: number) => principal * (1 + rate * yr);
  const maxValue = Math.max(valueAt(years), showSimple ? simpleAt(years) : valueAt(years));

  const padX = w * 0.11;
  const chartW = w - padX * 2;
  const baseY = h * 0.76;
  const chartH = h * 0.5;
  const x = (yr: number) => padX + (yr / years) * chartW;
  const y = (val: number) => baseY - (val / maxValue) * chartH;

  const samples = 120;
  const reveal = easeOutCubic(clamp(holdProgress / 0.85));
  const shown = Math.max(1, Math.round(reveal * samples));
  const shownYr = (shown / samples) * years;

  const curve: string[] = [];
  const area: string[] = [`${padX.toFixed(1)},${baseY.toFixed(1)}`];
  for (let i = 0; i <= shown; i++) {
    const yr = (i / samples) * years;
    const val = valueAt(yr);
    curve.push(`${x(yr).toFixed(1)},${y(val).toFixed(1)}`);
    area.push(`${x(yr).toFixed(1)},${y(val).toFixed(1)}`);
  }
  area.push(`${x(shownYr).toFixed(1)},${baseY.toFixed(1)}`);

  const simple: string[] = [];
  for (let i = 0; i <= samples; i++) {
    const yr = (i / samples) * years;
    simple.push(`${x(yr).toFixed(1)},${y(simpleAt(yr)).toFixed(1)}`);
  }

  const ballR = (12 + 26 * reveal);
  const ballX = x(shownYr);
  const ballY = y(valueAt(shownYr));
  const current = Math.round(valueAt(shownYr));
  const final = Math.round(valueAt(years));

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%"
      className={className} fontFamily="Arial, sans-serif" fill={c.inkPrimary} fontWeight={600}>
      <rect width={w} height={h} fill={c.bg} />
      <g opacity={enter * (1 - exit)}>
        <text x={padX} y={h * 0.12} fontSize={fit(title, chartW, 44)}>{title}</text>

        <line x1={padX} y1={baseY} x2={padX + chartW} y2={baseY} stroke={c.stroke} strokeWidth={2} />
        <line x1={padX} y1={baseY} x2={padX} y2={baseY - chartH} stroke={c.stroke} strokeWidth={2} />

        {showSimple && (
          <polyline points={simple.join(" ")} fill="none" stroke={c.inkMuted} strokeWidth={3}
            strokeDasharray="8 8" />
        )}

        <polygon points={area.join(" ")} fill={c.accentSoft} fillOpacity={0.55} />
        <polyline points={curve.join(" ")} fill="none" stroke={c.accent} strokeWidth={5}
          strokeLinejoin="round" strokeLinecap="round" />

        <circle cx={ballX} cy={ballY} r={ballR} fill={c.accent} opacity={reveal} />
        <circle cx={ballX} cy={ballY} r={ballR * 0.45} fill={c.highlight} opacity={reveal} />

        <text x={x(0)} y={baseY + 34} fontSize={22} fill={c.inkSecondary}>0</text>
        <text x={x(years)} y={baseY + 34} textAnchor="end" fontSize={22} fill={c.inkSecondary}>{years} {locale === "en" ? " yr" : "年"}</text>
        <text x={x(0)} y={baseY - chartH - 16} fontSize={22} fill={c.inkSecondary}>{locale === "en" ? "Amount" : "金额"}</text>

        <g transform={`translate(${padX} ${h * 0.9})`}>
          <rect y={-16} width={20} height={20} rx={5} fill={c.accent} />
          <text x={32} fontSize={24} fill={c.inkSecondary}>{locale === "en" ? "Compound" : "复利"}</text>
          {showSimple && (
            <>
              <rect x={140} y={-16} width={20} height={20} rx={5} fill={c.inkMuted} />
              <text x={172} fontSize={24} fill={c.inkSecondary}>{locale === "en" ? "Simple" : "单利"}</text>
            </>
          )}
          <text x={w - padX * 2} textAnchor="end" fontSize={26} fill={c.inkPrimary}>
            {locale === "en" ? "Total ≈ " : "本息约"} {current} {locale === "en" ? "· Final ≈ " : "· 期末约"} {final}
          </text>
        </g>

        <text x={padX} y={h * 0.97} fontSize={20} fill={c.inkMuted}>{locale === "en" ? "Illustration only · Returns may vary" : "演示数据 · 不构成收益承诺 · 仅供说明"}</text>
      </g>
    </svg>
  );
}

export default Preview;
