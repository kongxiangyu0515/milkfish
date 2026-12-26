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
  const { title, brackets, current } = params;

  const rows = brackets.map(s => {
    const [cap = "0", rate = "0"] = s.split(",");
    return { cap: Number(cap), rate: Number(rate) };
  });
  const maxCap = rows[rows.length - 1]!.cap;
  const maxRate = Math.max(...rows.map(r => r.rate), 1);

  const padX = w * 0.13;
  const chartW = w - padX * 2;
  const baseY = h * 0.74;
  const chartH = h * 0.46;
  const x = (cap: number) => padX + (cap / maxCap) * chartW;
  const y = (rate: number) => baseY - (rate / maxRate) * chartH;

  const pts = [`${x(0).toFixed(1)},${y(rows[0]!.rate).toFixed(1)}`];
  rows.forEach((r, i) => {
    pts.push(`${x(r.cap).toFixed(1)},${y(r.rate).toFixed(1)}`);
    if (i < rows.length - 1) pts.push(`${x(r.cap).toFixed(1)},${y(rows[i + 1]!.rate).toFixed(1)}`);
  });

  const reveal = easeOutCubic(clamp(holdProgress / 0.9));
  const mx = padX + (Math.min(current, maxCap) / maxCap) * chartW;

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%"
      className={className} fontFamily="Arial, sans-serif" fill={c.inkPrimary} fontWeight={600}>
      <rect width={w} height={h} fill={c.bg} />
      <g opacity={enter * (1 - exit)}>
        <text x={padX} y={h * 0.11} fontSize={fit(title, chartW, 42)}>{title}</text>

        <line x1={padX} y1={baseY} x2={w - padX} y2={baseY} stroke={c.stroke} strokeWidth={2} />
        <line x1={padX} y1={baseY} x2={padX} y2={baseY - chartH} stroke={c.stroke} strokeWidth={2} />

        <polyline points={pts.join(" ")} fill="none" stroke={c.accent} strokeWidth={5}
          strokeLinejoin="round" strokeLinecap="round" pathLength={1}
          strokeDasharray="1 1" strokeDashoffset={1 - reveal} />

        {rows.map((r, i) => (
          <text key={i} x={x(r.cap)} y={baseY + 30} textAnchor="middle" fontSize={20} fill={c.inkSecondary}>
            {r.cap}
          </text>
        ))}

        <line x1={mx} y1={baseY - chartH} x2={mx} y2={baseY} stroke={c.danger} strokeWidth={3}
          strokeDasharray="6 6" opacity={reveal} />
        <text x={mx} y={baseY - chartH - 16} textAnchor="middle" fontSize={24} fill={c.danger} opacity={reveal}>
          {locale === "en" ? "Current" : "当前"} {current}
        </text>

        <text x={padX} y={h * 0.97} fontSize={20} fill={c.inkMuted}>{locale === "en" ? "Illustrative fees · See official rates" : "演示费率 · 具体以官方口径为准"}</text>
      </g>
    </svg>
  );
}

export default Preview;
