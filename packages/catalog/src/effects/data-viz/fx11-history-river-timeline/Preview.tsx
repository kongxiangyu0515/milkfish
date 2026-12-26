import React from "react";
import { clamp, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { fit } from "../../talking-head/type-layout";
import { split } from "../fields";
import { paramsSchema, defaultParams, type Params } from "./schema";

export function Preview({ locale, timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const { width, height, viewBox } = getViewport(aspectRatio);
  const c = palette.tokens;
  const u = Math.min(width, height);
  const { enterProgress: enter, holdProgress: hold, exitProgress: exit } =
    resolvePhaseProgress(timeMs, durationMs, timing);
  const parsed = paramsSchema.safeParse(params);
  const { title, events } = parsed.success ? parsed.data : defaultParams;
  const enterK = easeOutCubic(enter) * (1 - exit ** 2);
  const rows = events.map(row => {
    const [year, event] = split(row);
    return { year: year!, event: event! };
  });

  const left = width * 0.09;
  const right = width * 0.91;
  const baseY = height * 0.56;
  const amplitude = height * 0.075;
  const riverY = (t: number) => baseY + Math.sin(t * Math.PI * 2) * amplitude;
  const path = Array.from({ length: 121 }, (_, i) => {
    const t = i / 120;
    return `${(left + t * (right - left)).toFixed(1)},${riverY(t).toFixed(1)}`;
  }).reduce((acc, point, i) => acc + (i ? " L" : "M") + point, "");
  const draw = easeOutCubic(clamp(hold * 0.6 + enter * 0.5));
  const cardW = width * 0.2;
  const cardH = u * 0.15;
  const n = rows.length;

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} textAnchor="middle" fill={c.inkPrimary}>
      <rect width={width} height={height} fill={c.bg} />
      <g opacity={enterK}>
        <rect x={width * 0.05} y={height * 0.06} width={width * 0.9} height={height * 0.88} rx={u * 0.03}
          fill={c.surface} stroke={c.stroke} strokeWidth={2} />
        <text x={width / 2} y={height * 0.145} fontSize={fit(title, width * 0.7, u * 0.055)}>{title}</text>
        <path d={path} fill="none" stroke={c.accentSoft} strokeWidth={u * 0.075} strokeLinecap="round" opacity={0.55} />
        <path d={path} fill="none" stroke={c.stroke} strokeWidth={2} strokeDasharray="8 10" opacity={0.6} />
        <path d={path} fill="none" stroke={c.accent} strokeWidth={3} strokeLinecap="round" pathLength={1000}
          strokeDasharray="1000 1000" strokeDashoffset={1000 * (1 - draw)} />
        {rows.map((row, i) => {
          const t = n === 1 ? 0.5 : 0.08 + (0.84 * i) / (n - 1);
          const x = left + t * (right - left);
          const y = riverY(t);
          const drop = easeOutCubic(clamp(draw * 2.4 - i * 0.3));
          const up = i % 2 === 0;
          const cardY = up ? y - cardH - u * 0.06 : y + u * 0.06;
          return <g key={row.year} opacity={clamp(drop * 2.5 - 0.2)}>
            <line x1={x} y1={y} x2={x} y2={up ? cardY + cardH : cardY} stroke={c.inkMuted} strokeWidth={2}
              strokeDasharray="4 5" opacity={0.8} />
            <circle cx={x} cy={y} r={u * 0.018 * drop} fill={c.highlight} stroke={c.accent} strokeWidth={3} />
            <g transform={`translate(0 ${(1 - drop) * -u * 0.05})`}>
              <rect x={x - cardW / 2} y={cardY} width={cardW} height={cardH} rx={u * 0.018}
                fill={up ? c.surfaceAlt : c.surface} stroke={up ? c.stroke : c.accent} strokeWidth={2} />
              <text x={x} y={cardY + cardH * 0.4} fontSize={u * 0.038} fill={c.accent}>{row.year}</text>
              <text x={x} y={cardY + cardH * 0.4 + u * 0.038} fontSize={fit(row.event, cardW * 0.9, u * 0.028)}
                fill={c.inkPrimary}>{row.event}</text>
            </g>
          </g>;
        })}
        <text x={width / 2} y={height * 0.9} fontSize={u * 0.024} fill={c.inkMuted}>{locale === "en" ? "Events in sequence" : "沿河回望 · 事件依次落点"}</text>
      </g>
    </svg>
  );
}

export default Preview;