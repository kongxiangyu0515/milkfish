import React from "react";
import { clamp, easeInOutCubic, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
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
  const { title, highLabel, lowLabel, spread } = parsed.success ? parsed.data : defaultParams;
  const enterK = easeOutCubic(enter) * (1 - exit ** 2);
  const open = clamp(easeInOutCubic(hold) * 0.92 + easeOutCubic(enter) * 0.08);
  const draw = easeOutCubic(clamp(hold / 0.35 + enter));

  const hubX = width * 0.17;
  const hubY = height * 0.54;
  const endX = width * 0.74;
  const upY = hubY - height * 0.21 * open;
  const lowY = hubY + height * 0.17 * open;

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} textAnchor="middle" fill={c.inkPrimary}>
      <rect width={width} height={height} fill={c.bg} />
      <g opacity={enterK}>
        <rect x={width * 0.05} y={height * 0.06} width={width * 0.9} height={height * 0.88} rx={u * 0.03}
          fill={c.surface} stroke={c.stroke} strokeWidth={2} />
        <text x={width / 2} y={height * 0.135} fontSize={fit(title, width * 0.7, u * 0.055)}>{title}</text>
        <line x1={hubX} y1={hubY - height * 0.28} x2={hubX} y2={hubY + height * 0.24}
          stroke={c.stroke} strokeWidth={2} strokeDasharray="5 7" opacity={0.7} />
        <path d={`M${hubX} ${hubY} L${endX} ${upY} L${endX} ${lowY} Z`} fill={c.accentSoft} opacity={0.55 * open} />
        {[1, 2, 3, 4].map(i => (
          <line key={i} x1={hubX} y1={hubY - height * 0.24 + (height * 0.48 * i) / 5}
            x2={width * 0.9} y2={hubY - height * 0.24 + (height * 0.48 * i) / 5}
            stroke={c.stroke} strokeWidth={1} strokeDasharray="3 9" opacity={0.35} />
        ))}
        <line x1={hubX} y1={hubY} x2={hubX + (endX - hubX) * draw} y2={hubY - (hubY - upY) * draw}
          stroke={c.accent} strokeWidth={Math.max(4, u * 0.0075)} strokeLinecap="round" />
        <line x1={hubX} y1={hubY} x2={hubX + (endX - hubX) * draw} y2={hubY + (lowY - hubY) * draw}
          stroke={c.accentAlt} strokeWidth={Math.max(4, u * 0.0075)} strokeLinecap="round" />
        <circle cx={hubX} cy={hubY} r={u * 0.022} fill={c.surface} stroke={c.inkPrimary} strokeWidth={3} />
        <circle cx={hubX} cy={hubY} r={u * 0.009} fill={c.inkPrimary} />
        <g opacity={clamp(draw * 2 - 0.6)}>
          <rect x={endX - width * 0.02} y={upY - u * 0.045} width={width * 0.19} height={u * 0.085} rx={u * 0.02}
            fill={c.accentSoft} stroke={c.accent} strokeWidth={3} />
          <text x={endX - width * 0.02 + width * 0.095} y={upY + u * 0.004} fontSize={fit(highLabel, width * 0.16, u * 0.032)}>
            {highLabel}
          </text>
          <rect x={endX - width * 0.02} y={lowY - u * 0.04} width={width * 0.19} height={u * 0.085} rx={u * 0.02}
            fill={c.surfaceAlt} stroke={c.accentAlt} strokeWidth={3} />
          <text x={endX - width * 0.02 + width * 0.095} y={lowY + u * 0.009} fontSize={fit(lowLabel, width * 0.16, u * 0.032)}>
            {lowLabel}
          </text>
          <line x1={width * 0.845} y1={upY} x2={width * 0.845} y2={lowY} stroke={c.danger} strokeWidth={3} />
          <line x1={width * 0.835} y1={upY} x2={width * 0.855} y2={upY} stroke={c.danger} strokeWidth={3} />
          <line x1={width * 0.835} y1={lowY} x2={width * 0.855} y2={lowY} stroke={c.danger} strokeWidth={3} />
          <rect x={width * 0.805} y={(upY + lowY) / 2 - u * 0.045} width={width * 0.13} height={u * 0.09} rx={u * 0.02}
            fill={c.surface} stroke={c.danger} strokeWidth={3} />
          <text x={width * 0.87} y={(upY + lowY) / 2 + u * 0.012} fontSize={u * 0.036} fill={c.danger}>
            {spread.toFixed(1)}
          </text>
        </g>
        <text x={width / 2} y={height * 0.885} fontSize={u * 0.028} fill={c.inkMuted}>{locale === "en" ? "A widening gap from the same start" : "同一起点分叉 · 差额走阔"}</text>
      </g>
    </svg>
  );
}

export default Preview;