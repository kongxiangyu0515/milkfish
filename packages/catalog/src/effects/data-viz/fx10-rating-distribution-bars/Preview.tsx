import React from "react";
import { clamp, easeInCubic, easeOutCubic, resolvePhaseProgress, staggerProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { paramsSchema, defaultParams, type Params } from "./schema";

const thousands = (value: number) => String(Math.round(value)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");

function starPath(radius: number) {
  const points: string[] = [];
  for (let i = 0; i < 10; i += 1) {
    const angle = (Math.PI * i) / 5 - Math.PI / 2;
    const r = i % 2 === 0 ? radius : radius * 0.44;
    points.push(`${(Math.cos(angle) * r).toFixed(2)} ${(Math.sin(angle) * r).toFixed(2)}`);
  }
  return "M" + points.join(" L") + " Z";
}

export function Preview({ locale, timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const { width, height, viewBox, isPortrait: tall } = getViewport(aspectRatio);
  const scale = Math.min(width, height) / 1000;
  const w = width / scale, h = height / scale;
  const c = palette.tokens;
  const { enterProgress: enter, holdProgress: hold, exitProgress: exit } = resolvePhaseProgress(timeMs, durationMs, timing);
  const parsed = paramsSchema.safeParse(params);
  if (!parsed.success) return <svg viewBox={viewBox} className={className}>
    <rect width={width} height={height} fill={c.bg} />
    <text x={width / 2} y={height / 2} textAnchor="middle" fontSize={32} fill={c.inkPrimary}>No data</text>
  </svg>;
  const { title, ratings } = parsed.data;

  const panelW = tall ? w * 0.86 : w * 0.72;
  const rowH = tall ? 88 : 74;
  const headH = tall ? 128 : 110;
  const footH = tall ? 108 : 92;
  const panelH = headH + rowH * ratings.length + footH;
  const x = (w - panelW) / 2, y = (h - panelH) / 2;
  const total = ratings.reduce((sum, row) => sum + row.value, 0);
  const average = total === 0 ? 0 : ratings.reduce((sum, row, i) => sum + row.value * (5 - i), 0) / total;
  const fade = easeOutCubic(enter) * (1 - clamp(exit) ** 2);
  const barMax = panelW - (tall ? 220 : 196);
  const scaleX = easeOutCubic(clamp(hold / 0.55));
  const starSize = tall ? 22 : 19;

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} fill={c.inkPrimary}>
      <rect width={width} height={height} fill={c.bg} />
      <g transform={`scale(${scale})`} opacity={fade}>
        <g transform={`translate(0 ${easeInCubic(clamp(exit)) * 40})`}>
          <rect x={x} y={y} width={panelW} height={panelH} rx={28} fill={c.surface} stroke={c.stroke} strokeWidth={2.2} />
          <text x={x + 34} y={y + (tall ? 70 : 60)} fontSize={tall ? 34 : 30} fontWeight={800} fill={c.inkPrimary} textAnchor="start" opacity={clamp(enter * 2)}>{title}</text>
          <g opacity={clamp((enter - 0.3) * 2)}>
            <rect x={x + panelW - (tall ? 214 : 190)} y={y + (tall ? 34 : 28)} width={tall ? 180 : 160} height={tall ? 52 : 44} rx={tall ? 26 : 22} fill={c.accentSoft} />
            <text x={x + panelW - (tall ? 124 : 110)} y={y + (tall ? 69 : 58)} fontSize={tall ? 27 : 24} fontWeight={800} fill={c.accent} textAnchor="middle">
              {`${locale === "en" ? "Average" : "平均"} ${average.toFixed(1)} ${locale === "en" ? " stars" : "星"}`}
            </text>
          </g>
          {ratings.map((row, i) => {
            const p = easeOutCubic(clamp(staggerProgress(clamp(hold * 2.4), i, ratings.length, 0.45)));
            const share = total === 0 ? 0 : row.value / total;
            const rowY = y + headH + rowH * i;
            const shownValue = Math.round(row.value * easeOutCubic(clamp((hold - i * 0.04) / 0.42)));
            return (
              <g key={row.label} opacity={clamp(p * 1.5)}>
                <g transform={`translate(${x + 34} ${rowY + rowH * 0.2 + starSize * 0.5})`}>
                  {[0, 1, 2, 3, 4].map(k => (
                    <path key={k} d={starPath(starSize * 0.5)} transform={`translate(${k * starSize * 2.1} 0)`}
                      fill={k < 5 - i ? c.accent : c.stroke} opacity={k < 5 - i ? 0.95 : 0.3} />
                  ))}
                </g>
                <rect x={x + 34} y={rowY + rowH * 0.56} width={barMax} height={tall ? 24 : 20} rx={tall ? 12 : 10} fill={c.stroke} opacity={0.18} />
                <rect x={x + 34} y={rowY + rowH * 0.56} width={barMax * share * scaleX} height={tall ? 24 : 20} rx={tall ? 12 : 10}
                  fill={i === 0 ? c.accent : i < 2 ? c.accentAlt : c.inkMuted} opacity={i < 2 ? 1 : 0.55} />
                <text x={x + panelW - 34} y={rowY + rowH * 0.56 + (tall ? 19 : 16)} fontSize={tall ? 22 : 20} fontWeight={800}
                  fill={c.inkSecondary} textAnchor="end">{`${Math.round(share * 100)}%`}</text>
                <text x={x + panelW - 34} y={rowY + rowH * 0.2 + 2} fontSize={tall ? 20 : 18} fill={c.inkMuted} textAnchor="end">
                  {`${thousands(shownValue)} ${locale === "en" ? " entries" : "条"}`}
                </text>
              </g>
            );
          })}
          <g opacity={clamp((hold - 0.5) / 0.25)}>
            <rect x={x + 34} y={y + panelH - footH / 2 - 26} width={panelW - 68} height={2} fill={c.stroke} opacity={0.3} />
            <text x={x + 34} y={y + panelH - footH / 2 + 16} fontSize={tall ? 23 : 20} fill={c.accent} fontWeight={800} textAnchor="start">
              {`${locale === "en" ? "Positive reviews" : "好评占比"} ${Math.round(ratings.slice(0, 2).reduce((sum, row) => sum + row.value, 0) / Math.max(1, total) * 100)}%`}
            </text>
            <text x={x + panelW - 34} y={y + panelH - footH / 2 + 16} fontSize={tall ? 21 : 19} fill={c.inkMuted} textAnchor="end">
              {`${locale === "en" ? "Total " : "共"} ${thousands(total)} ${locale === "en" ? " reviews" : "条评价"}`}
            </text>
          </g>
        </g>
      </g>
    </svg>
  );
}

export default Preview;