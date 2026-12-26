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
  const { title, principal, ratePct, years } = params;

  const rows = years.map(y => Number(y));
  const values = rows.map(y => principal * Math.pow(1 + ratePct / 100, y));
  const maxVal = Math.max(...values, 1);
  const doubleIdx = values.findIndex(v => v >= principal * 2);

  const padX = w * 0.1;
  const chartW = w - padX * 2;
  const baseY = h * 0.74;
  const chartH = h * 0.46;
  const colW = chartW / rows.length;
  const barW = Math.min(colW * 0.6, 150);

  const reveal = (i: number) => easeOutCubic(clamp((holdProgress - i * 0.6 / rows.length) / 0.18));

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%"
      className={className} fontFamily="Arial, sans-serif" fill={c.inkPrimary} fontWeight={600}>
      <rect width={w} height={h} fill={c.bg} />
      <g opacity={enter * (1 - exit)}>
        <text x={padX} y={h * 0.11} fontSize={fit(title, chartW, 42)}>{title}</text>

        <line x1={padX} y1={baseY} x2={w - padX} y2={baseY} stroke={c.stroke} strokeWidth={2} />

        {rows.map((yr, i) => {
          const p = reveal(i);
          const hgt = (values[i]! / maxVal) * chartH;
          const cx = padX + colW * i + colW / 2;
          const doubled = i === doubleIdx;
          return (
            <g key={i} transform={`translate(${cx} ${baseY})`} textAnchor="middle">
              <rect x={-barW / 2} y={-hgt * p} width={barW} height={hgt * p} rx={10}
                fill={doubled ? c.accent : c.accentAlt} />
              <text y={-hgt - 12} fontSize={26} fill={c.inkPrimary}>{Math.round(values[i]!)}</text>
              <text y={34} fontSize={24} fill={c.inkSecondary}>{locale === "en" ? "Ch. " : "第"}{yr}{locale === "en" ? " yr" : "年"}</text>
              {doubled && (
                <text y={-hgt - 46} fontSize={24} fill={c.highlight}>{locale === "en" ? "Double" : "翻倍"}</text>
              )}
            </g>
          );
        })}

        <text x={padX} y={h * 0.97} fontSize={20} fill={c.inkMuted}>{locale === "en" ? "IRR " : "按内部收益率"} {ratePct}{locale === "en" ? "% · Illustration only" : "% 演示 · 不构成收益承诺"}</text>
      </g>
    </svg>
  );
}

export default Preview;
