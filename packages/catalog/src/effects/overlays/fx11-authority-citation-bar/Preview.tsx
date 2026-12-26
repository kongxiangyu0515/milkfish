import React from "react";
import { clamp, easeOutBack, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { fit } from "../../talking-head/type-layout";
import { paramsSchema, defaultParams, type Params } from "./schema";

export function Preview({ timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const { width, height, viewBox } = getViewport(aspectRatio);
  const c = palette.tokens;
  const u = Math.min(width, height);
  const { enterProgress: enter, holdProgress: hold, exitProgress: exit } =
    resolvePhaseProgress(timeMs, durationMs, timing);
  const parsed = paramsSchema.safeParse(params);
  const { text, source, date } = parsed.success ? parsed.data : defaultParams;
  const slideIn = easeOutCubic(enter);
  const slideOut = easeOutCubic(exit);
  const barX = width * 0.05;
  const barW = width * 0.9;
  const barH = height * 0.2;
  const barY = height * 0.68 + (1 - slideIn) * barH * 1.15 + slideOut * barH * 1.15;
  const rule = easeOutCubic(clamp(hold * 2.2 + enter * 0.5));
  const seal = easeOutBack(clamp(hold * 2.6 - 0.7));
  const detail = clamp(hold * 2.4 - 0.3);

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} fill={c.inkPrimary}>
      <rect width={width} height={height} fill={c.bg} />
      <g opacity={clamp(slideIn * 1.4) * (1 - slideOut ** 2)}>
        <rect x={barX} y={barY} width={barW} height={barH} rx={u * 0.02} fill={c.surface} stroke={c.stroke} strokeWidth={2} />
        <rect x={barX} y={barY} width={u * 0.013} height={barH} rx={u * 0.006} fill={c.accent} />
        <text x={barX + u * 0.06} y={barY + barH * 0.62} fontFamily="Georgia, serif" fontSize={u * 0.1}
          fill={c.accent} opacity={0.85}>“</text>
        <text x={barX + u * 0.14} y={barY + barH * 0.45} textAnchor="start" fontSize={fit(text, barW * 0.72, u * 0.036)}>{text}</text>
        <line x1={barX + u * 0.14} y1={barY + barH * 0.58} x2={barX + u * 0.14 + barW * 0.66 * rule} y2={barY + barH * 0.58}
          stroke={c.accent} strokeWidth={3} />
        <g opacity={detail}>
          <rect x={barX + u * 0.14} y={barY + barH * 0.68} width={width * 0.24} height={u * 0.06} rx={u * 0.03}
            fill={c.accentSoft} stroke={c.accent} strokeWidth={2} />
          <text x={barX + u * 0.14 + width * 0.12} y={barY + barH * 0.68 + u * 0.04} textAnchor="middle"
            fontSize={fit(source, width * 0.21, u * 0.03)} fill={c.accent}>{source}</text>
          <text x={barX + u * 0.14 + width * 0.27} y={barY + barH * 0.68 + u * 0.04} textAnchor="start"
            fontSize={fit(date, width * 0.18, u * 0.028)} fill={c.inkSecondary}>{date}</text>
        </g>
        <g opacity={clamp(seal * 1.1)} transform={`translate(${barX + barW - u * 0.085} ${barY + barH * 0.38})
          rotate(${-8 + 8 * seal}) scale(${0.65 + 0.35 * seal})`}>
          <circle r={u * 0.062} fill={c.surface} stroke={c.accent} strokeWidth={4} />
          <circle r={u * 0.048} fill="none" stroke={c.accent} strokeWidth={1.5} strokeDasharray="4 4" />
          <path d={`M${-u * 0.02} 0 l${u * 0.014} ${u * 0.016} l${u * 0.028} ${-u * 0.032}`} fill="none"
            stroke={c.accent} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" />
        </g>
      </g>
    </svg>
  );
}

export default Preview;