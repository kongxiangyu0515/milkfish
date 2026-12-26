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
  const { leftTitle, rightTitle, leftPoints, rightPoints } = parsed.success ? parsed.data : defaultParams;
  const enterK = easeOutCubic(enter) * (1 - exit ** 2);

  const top = height * 0.2;
  const panelH = height * 0.62;
  const gap = width * 0.04;
  const panelW = (width * 0.86 - gap) / 2;
  const leftX = width * 0.07;
  const rightX = leftX + panelW + gap;
  const badgeX = width / 2;
  const badgeY = top + panelH * 0.5;
  const badgeR = Math.min(u * 0.075, panelW * 0.22);
  const pop = easeOutBack(clamp(hold * 2.2 - 0.4));

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} textAnchor="middle" fill={c.inkPrimary}>
      <rect width={width} height={height} fill={c.bg} />
      <g opacity={enterK}>
        {[
          { x: leftX, title: leftTitle, points: leftPoints, tone: c.accent, soft: c.accentSoft },
          { x: rightX, title: rightTitle, points: rightPoints, tone: c.danger, soft: c.surfaceAlt },
        ].map((side, s) => (
          <g key={side.title}>
            <rect x={side.x} y={top} width={panelW} height={panelH} rx={u * 0.022}
              fill={c.surface} stroke={side.tone} strokeWidth={3} />
            <path d={`M${side.x} ${top + u * 0.09} L${side.x} ${top + u * 0.022}
              Q${side.x} ${top} ${side.x + u * 0.022} ${top} L${side.x + panelW - u * 0.022} ${top}
              Q${side.x + panelW} ${top} ${side.x + panelW} ${top + u * 0.022} L${side.x + panelW} ${top + u * 0.09} Z`}
              fill={side.tone} />
            <text x={side.x + panelW / 2} y={top + u * 0.062} fontSize={fit(side.title, panelW * 0.8, u * 0.038)} fill={c.bg}>
              {side.title}
            </text>
            {side.points.map((point, i) => {
              const show = clamp(hold * 3.4 - i * 0.45 - s * 0.22 - 0.2);
              const y = top + u * 0.22 + i * u * 0.12;
              return <g key={point} opacity={show} transform={`translate(${(1 - show) * (s ? 1 : -1) * u * 0.03} 0)`}>
                <rect x={side.x + u * 0.03} y={y - u * 0.048} width={panelW - u * 0.06} height={u * 0.088}
                  rx={u * 0.018} fill={side.soft} stroke={c.stroke} strokeWidth={1.5} />
                <circle cx={side.x + u * 0.06} cy={y - u * 0.004} r={u * 0.011} fill={side.tone} />
                <text x={side.x + panelW / 2 + u * 0.016} y={y + u * 0.008}
                  fontSize={fit(point, panelW - u * 0.12, u * 0.029)} fill={c.inkSecondary}>{point}</text>
              </g>;
            })}
            <rect x={side.x + panelW * 0.2} y={top + panelH - u * 0.06} width={panelW * 0.6} height={u * 0.008}
              rx={u * 0.004} fill={side.tone} opacity={0.55} />
          </g>
        ))}
        <g opacity={clamp(pop * 1.2)}>
          <circle cx={badgeX} cy={badgeY} r={badgeR * pop} fill={c.surface} stroke={c.inkPrimary} strokeWidth={4} />
          <circle cx={badgeX} cy={badgeY} r={badgeR * pop * 0.78} fill={c.inkPrimary} />
          <text x={badgeX} y={badgeY + badgeR * 0.16} fontSize={badgeR * pop * 0.46} fill={c.bg}>{locale === "en" ? "Versus" : "对垒"}</text>
        </g>
        <text x={width / 2} y={height * 0.9} fontSize={u * 0.024} fill={c.inkMuted}>{locale === "en" ? "Two views with evidence" : "两种主张 · 各自举证"}</text>
      </g>
    </svg>
  );
}

export default Preview;