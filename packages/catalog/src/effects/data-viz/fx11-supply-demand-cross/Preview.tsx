import React from "react";
import { clamp, easeOutBack, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { fit } from "../../talking-head/type-layout";
import { paramsSchema, defaultParams, type Params } from "./schema";

export function Preview({ locale, timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const { width, height, viewBox } = getViewport(aspectRatio);
  const c = palette.tokens;
  const u = Math.min(width, height);
  const { enterProgress: enter, holdProgress: hold, exitProgress: exit } =
    resolvePhaseProgress(timeMs, durationMs, timing);
  const parsed = paramsSchema.safeParse(params);
  const { title, priceLabel, quantityLabel, note } = parsed.success ? parsed.data : defaultParams;
  const enterK = easeOutCubic(enter) * (1 - exit ** 2);

  const left = width * 0.16;
  const right = width * 0.88;
  const top = height * 0.24;
  const bottom = height * 0.82;
  const plotW = right - left;
  const plotH = bottom - top;
  const lineDraw = easeOutCubic(clamp(hold * 1.1 + enter * 0.45));
  const cross = clamp(hold * 1.8 - 0.55);
  const pop = easeOutBack(cross);
  const ex = left + plotW * 0.5;
  const ey = top + plotH * 0.5;

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} textAnchor="middle" fill={c.inkPrimary}>
      <rect width={width} height={height} fill={c.bg} />
      <g opacity={enterK}>
        <rect x={width * 0.05} y={height * 0.06} width={width * 0.9} height={height * 0.88} rx={u * 0.03}
          fill={c.surface} stroke={c.stroke} strokeWidth={2} />
        <text x={width / 2} y={height * 0.145} fontSize={fit(title, width * 0.7, u * 0.055)}>{title}</text>
        {[0.2, 0.4, 0.6, 0.8].map(v => (
          <g key={v}>
            <line x1={left} y1={top + plotH * v} x2={right} y2={top + plotH * v} stroke={c.stroke} strokeWidth={1} strokeDasharray="3 9" opacity={0.35} />
            <line x1={left + plotW * v} y1={top} x2={left + plotW * v} y2={bottom} stroke={c.stroke} strokeWidth={1} strokeDasharray="3 9" opacity={0.35} />
          </g>
        ))}
        <line x1={left} y1={top - u * 0.01} x2={left} y2={bottom} stroke={c.inkSecondary} strokeWidth={3} />
        <line x1={left} y1={bottom} x2={right + u * 0.01} y2={bottom} stroke={c.inkSecondary} strokeWidth={3} />
        <text x={left - u * 0.04} y={top + plotH * 0.2} textAnchor="end" fontSize={u * 0.028} fill={c.inkSecondary}>{priceLabel}</text>
        <text x={right} y={bottom + u * 0.05} textAnchor="end" fontSize={u * 0.028} fill={c.inkSecondary}>{quantityLabel}</text>
        <line x1={left + plotW * 0.08} y1={top + plotH * 0.22} x2={left + plotW * 0.08 + plotW * 0.84 * lineDraw}
          y2={top + plotH * 0.22 + plotH * 0.56 * lineDraw} stroke={c.accent} strokeWidth={Math.max(4, u * 0.007)} strokeLinecap="round" />
        <line x1={left + plotW * 0.08} y1={top + plotH * 0.8} x2={left + plotW * 0.08 + plotW * 0.84 * lineDraw}
          y2={top + plotH * 0.8 - plotH * 0.6 * lineDraw} stroke={c.accentAlt} strokeWidth={Math.max(4, u * 0.007)} strokeLinecap="round" />
        <g opacity={clamp(cross * 2)}>
          <line x1={left} y1={ey} x2={ex} y2={ey} stroke={c.inkMuted} strokeWidth={2} strokeDasharray="6 6" />
          <line x1={ex} y1={ey} x2={ex} y2={bottom} stroke={c.inkMuted} strokeWidth={2} strokeDasharray="6 6" />
          <circle cx={ex} cy={ey} r={u * 0.03 * pop} fill={c.highlight} stroke={c.accent} strokeWidth={4} />
          <circle cx={ex} cy={ey} r={u * 0.011 * pop} fill={c.inkPrimary} />
          <rect x={ex + u * 0.04} y={ey - u * 0.085} width={width * 0.2} height={u * 0.075} rx={u * 0.018}
            fill={c.surface} stroke={c.accent} strokeWidth={3} />
          <text x={ex + u * 0.04 + width * 0.1} y={ey - u * 0.085 + u * 0.048} fontSize={fit(note, width * 0.17, u * 0.032)}>{note}</text>
        </g>
        <g fontSize={u * 0.028} textAnchor="start">
          <circle cx={left + plotW * 0.14} cy={height * 0.9} r={u * 0.012} fill={c.accent} />
          <text x={left + plotW * 0.14 + u * 0.025} y={height * 0.9 + u * 0.01} fill={c.accent}>{locale === "en" ? "Demand" : "需求曲线"}</text>
          <circle cx={left + plotW * 0.36} cy={height * 0.9} r={u * 0.012} fill={c.accentAlt} />
          <text x={left + plotW * 0.36 + u * 0.025} y={height * 0.9 + u * 0.01} fill={c.accentAlt}>{locale === "en" ? "Supply" : "供给曲线"}</text>
        </g>
      </g>
    </svg>
  );
}

export default Preview;