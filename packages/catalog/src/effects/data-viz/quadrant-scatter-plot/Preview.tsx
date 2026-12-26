import React from "react";
import { resolvePhaseProgress, easeOutBack, easeInCubic, clamp } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { paramsSchema, type Params } from "./schema";

export function Preview({ locale, timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const { width: w, height: h, viewBox } = getViewport(aspectRatio);
  const c = palette.tokens;
  const { enterProgress: enter, exitProgress: exit } = resolvePhaseProgress(timeMs, durationMs, timing);
  const parsed = paramsSchema.safeParse(params);
  if (!parsed.success) return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}>
      <rect width={w} height={h} fill={c.bg} />
      <text x={w / 2} y={h / 2} textAnchor="middle" fontSize={32} fill={c.inkPrimary}>No data</text>
    </svg>
  );
  const { title, xLabel, yLabel, points } = parsed.data;
  const left = w * 0.12;
  const right = w * 0.88;
  const top = h * 0.2;
  const bottom = h * 0.78;
  const plotW = right - left;
  const plotH = bottom - top;
  const px = (x: number) => left + plotW * x / 100;
  const py = (y: number) => bottom - plotH * y / 100;
  const mx = px(50);
  const my = py(50);
  const corners = [
    { x: left, y: top, text: (locale === "en" ? "High impact / Easy" : "高影响·低投入") },
    { x: mx, y: top, text: (locale === "en" ? "High impact / Hard" : "高影响·高投入") },
    { x: left, y: my, text: (locale === "en" ? "Low impact / Easy" : "低影响·低投入") },
    { x: mx, y: my, text: (locale === "en" ? "Low impact / Hard" : "低影响·高投入") },
  ];
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fill={c.inkPrimary} fontWeight={600}>
      <rect width={w} height={h} fill={c.bg} />
      <g opacity={1 - easeInCubic(exit)}>
        <text x={w / 2} y={h * 0.11} textAnchor="middle" fontSize={Math.min(44, w * 0.8 / Math.max(1, title.length))}>{title}</text>
        <rect x={left} y={top} width={plotW} height={plotH} fill={c.surface} stroke={c.stroke} strokeWidth={2} rx={8} />
        <line x1={mx} y1={top} x2={mx} y2={bottom} stroke={c.stroke} strokeWidth={2} strokeDasharray="6 6" />
        <line x1={left} y1={my} x2={right} y2={my} stroke={c.stroke} strokeWidth={2} strokeDasharray="6 6" />
        {corners.map((q, i) => (
          <text key={i} x={q.x + 10} y={q.y + 24} fontSize={Math.min(18, plotW * 0.12 / Math.max(1, q.text.length))} fill={c.inkMuted}>{q.text}</text>
        ))}
        <text x={w / 2} y={bottom + 44} textAnchor="middle" fontSize={Math.min(26, w * 0.5 / Math.max(1, xLabel.length))} fill={c.inkSecondary}>{xLabel} →</text>
        <text x={left - 18} y={top + plotH / 2} textAnchor="middle" fontSize={Math.min(26, plotH * 0.5 / Math.max(1, yLabel.length))} fill={c.inkSecondary}
          transform={`rotate(-90 ${left - 18} ${top + plotH / 2})`}>{yLabel} →</text>
        {points.map((p, i) => {
          const pop = easeOutBack(clamp(enter * points.length / 2 - i / 2));
          const dotX = px(p.x);
          const nearRight = dotX > w * 0.78;
          return (
            <g key={p.label} opacity={pop} transform={`translate(${dotX} ${py(p.y)})`}>
              <circle r={9} fill={c.accent} stroke={c.surface} strokeWidth={3} />
              <text x={nearRight ? -14 : 14} y={4} textAnchor={nearRight ? "end" : "start"} fontSize={Math.min(22, plotW * 0.2 / Math.max(1, p.label.length))} fill={c.inkPrimary}>{p.label}</text>
            </g>
          );
        })}
      </g>
    </svg>
  );
}

export default Preview;
