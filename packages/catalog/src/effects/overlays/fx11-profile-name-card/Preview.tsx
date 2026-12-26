import React from "react";
import { clamp, easeOutCubic, resolvePhaseProgress, springProgress } from "@milkfish/schema";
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
  const { name, role, highlights } = parsed.success ? parsed.data : defaultParams;
  const enterK = easeOutCubic(enter) * (1 - exit ** 2);
  const cardX = width * 0.08;
  const cardY = height * 0.22;
  const cardW = width * 0.84;
  const cardH = height * 0.56;
  const ringR = Math.min(cardW * 0.15, cardH * 0.2);
  const ringX = cardX + cardW * 0.2;
  const ringY = cardY + cardH * 0.44;
  const rowsX = cardX + cardW * 0.38;
  const rowsY = cardY + cardH * 0.46;
  const ringDraw = easeOutCubic(clamp(hold * 2.4 + enter * 0.6));
  const lift = springProgress(enter);

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} fill={c.inkPrimary}>
      <rect width={width} height={height} fill={c.bg} />
      <g opacity={enterK} transform={`translate(0 ${(1 - lift) * u * 0.06})`}>
        <rect x={cardX} y={cardY} width={cardW} height={cardH} rx={u * 0.03}
          fill={c.surface} stroke={c.stroke} strokeWidth={2} />
        <rect x={cardX} y={cardY} width={u * 0.014} height={cardH} rx={u * 0.007} fill={c.accent} />
        <circle cx={ringX} cy={ringY} r={ringR} fill={c.surfaceAlt} stroke={c.stroke} strokeWidth={2} />
        <circle cx={ringX} cy={ringY} r={ringR} fill="none" stroke={c.accent} strokeWidth={Math.max(3, u * 0.007)}
          pathLength={1000} strokeDasharray="1000 1000" strokeDashoffset={1000 * (1 - ringDraw)}
          transform={`rotate(-90 ${ringX} ${ringY})`} strokeLinecap="round" />
        <g fill={c.inkMuted} opacity={0.9}>
          <circle cx={ringX} cy={ringY - ringR * 0.18} r={ringR * 0.3} />
          <path d={`M${ringX - ringR * 0.52} ${ringY + ringR * 0.62}
            C${ringX - ringR * 0.42} ${ringY + ringR * 0.16} ${ringX + ringR * 0.42} ${ringY + ringR * 0.16}
            ${ringX + ringR * 0.52} ${ringY + ringR * 0.62} Z`} />
        </g>
        <text x={rowsX} y={cardY + cardH * 0.3} textAnchor="start" fontSize={fit(name, cardW * 0.5, u * 0.072)}>{name}</text>
        <text x={rowsX} y={cardY + cardH * 0.39} textAnchor="start" fontSize={fit(role, cardW * 0.52, u * 0.03)}
          fill={c.inkSecondary}>{role}</text>
        <line x1={rowsX} y1={cardY + cardH * 0.44} x2={rowsX + cardW * 0.48} y2={cardY + cardH * 0.44}
          stroke={c.stroke} strokeWidth={2} />
        {highlights.map((item, i) => {
          const show = clamp(hold * 3 - i * 0.55 - 0.15);
          const y = rowsY + i * (cardH * 0.155);
          return <g key={item} opacity={show} transform={`translate(${(1 - show) * u * 0.025} 0)`}>
            <circle cx={rowsX + u * 0.012} cy={y} r={u * 0.011} fill={i === 0 ? c.accent : c.accentAlt} />
            <text x={rowsX + u * 0.032} y={y + u * 0.01} textAnchor="start"
              fontSize={fit(item, cardW * 0.44, u * 0.029)} fill={c.inkSecondary}>{item}</text>
            <line x1={rowsX} y1={y + u * 0.026} x2={rowsX + cardW * (0.32 + 0.04 * i)} y2={y + u * 0.026}
              stroke={c.stroke} strokeWidth={1} strokeDasharray="3 6" opacity={0.45} />
          </g>;
        })}
        <g opacity={clamp(ringDraw * 2 - 1)}>
          <circle cx={cardX + cardW * 0.2} cy={cardY + cardH * 0.8} r={u * 0.028} fill={c.accentSoft}
            stroke={c.accent} strokeWidth={2} />
          <path d={`M${cardX + cardW * 0.2 - u * 0.012} ${cardY + cardH * 0.8}
            l${u * 0.008} ${u * 0.009} l${u * 0.016} ${-u * 0.018}`} fill="none" stroke={c.accent} strokeWidth={3}
            strokeLinecap="round" strokeLinejoin="round" />
          <text x={cardX + cardW * 0.2 + u * 0.04} y={cardY + cardH * 0.8 + u * 0.01} textAnchor="start"
            fontSize={u * 0.026} fill={c.inkMuted}>{locale === "en" ? "Verified" : "身份已核验"}</text>
        </g>
      </g>
    </svg>
  );
}

export default Preview;