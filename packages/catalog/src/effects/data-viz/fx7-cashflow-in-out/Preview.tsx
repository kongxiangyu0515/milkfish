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
  const { title, incomeLabel, expenseLabel, periods } = params;

  const rows = periods.map(p => {
    const [a = "0", b = "0"] = p.split(",");
    return { income: Number(a), expense: Number(b) };
  });
  const maxVal = Math.max(1, ...rows.map(r => Math.max(r.income, r.expense)));

  const padX = w * 0.1;
  const chartW = w - padX * 2;
  const axisY = h * 0.52;
  const armH = h * 0.3;
  const colW = chartW / rows.length;
  const barW = Math.min(colW * 0.5, 72);

  const reveal = (i: number) => easeOutCubic(clamp((holdProgress - i * 0.55 / rows.length) / 0.16));

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%"
      className={className} fontFamily="Arial, sans-serif" fill={c.inkPrimary} fontWeight={600}>
      <rect width={w} height={h} fill={c.bg} />
      <g opacity={enter * (1 - exit)}>
        <text x={padX} y={h * 0.1} fontSize={fit(title, chartW, 42)}>{title}</text>

        <line x1={padX} y1={axisY} x2={w - padX} y2={axisY} stroke={c.stroke} strokeWidth={2} />

        {rows.map((r, i) => {
          const p = reveal(i);
          const cx = padX + colW * i + colW / 2;
          const inH = (r.income / maxVal) * armH * p;
          const outH = (r.expense / maxVal) * armH * p;
          return (
            <g key={i} transform={`translate(${cx} ${axisY})`} textAnchor="middle">
              <rect x={-barW / 2} y={-inH} width={barW} height={inH} rx={6} fill={c.accent} />
              <rect x={-barW / 2} y={0} width={barW} height={outH} rx={6} fill={c.danger} />
              <text y={-inH - 12} fontSize={20} fill={c.inkSecondary}>{r.income}</text>
              <text y={outH + 26} fontSize={20} fill={c.inkSecondary}>{r.expense}</text>
              <text y={axisY === axisY ? h * 0.8 - axisY : 0} x={0} fontSize={22} fill={c.inkPrimary}>
                {locale === "en" ? "Ch. " : "第"}{i + 1}{locale === "en" ? " periods" : "期"}
              </text>
            </g>
          );
        })}

        <g transform={`translate(${padX} ${h * 0.88})`}>
          <rect y={-16} width={20} height={20} rx={5} fill={c.accent} />
          <text x={32} fontSize={24} fill={c.inkSecondary}>{incomeLabel}</text>
          <rect x={140} y={-16} width={20} height={20} rx={5} fill={c.danger} />
          <text x={172} fontSize={24} fill={c.inkSecondary}>{expenseLabel}</text>
          <text x={w - padX * 2} textAnchor="end" fontSize={22} fill={c.inkMuted}>
            {locale === "en" ? "Balance" : "结余"} {rows.reduce((s, r) => s + r.income - r.expense, 0)}
          </text>
        </g>

        <text x={padX} y={h * 0.97} fontSize={20} fill={c.inkMuted}>{locale === "en" ? "Illustrative cash flow" : "演示数据 · 仅作现金流示意"}</text>
      </g>
    </svg>
  );
}

export default Preview;
