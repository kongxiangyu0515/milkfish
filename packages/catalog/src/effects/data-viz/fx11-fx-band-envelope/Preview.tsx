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
  const { title, pairLabel, upper, lower } = parsed.success ? parsed.data : defaultParams;
  const enterK = easeOutCubic(enter) * (1 - exit ** 2);

  const left = width * 0.12;
  const right = width * 0.84;
  const plotW = right - left;
  const midY = height * 0.5;
  const half = Math.max(u * 0.035, height * 0.2);
  const spreadK = clamp((upper - lower) / Math.max(0.5, upper));
  const opening = easeOutCubic(clamp(enter + hold * 0.4));
  const bandHalf = half * (0.55 + 0.45 * spreadK) * opening;
  const wave = (t: number) => Math.sin(t * Math.PI * 4.4) * bandHalf * 0.34 * Math.sin(t * Math.PI);
  const pts: Array<[number, number]> = [];
  for (let i = 0; i <= 120; i++) {
    const t = i / 120;
    pts.push([left + t * plotW, midY + wave(t)]);
  }
  const upperPts = pts.map(([x, y]) => `${x.toFixed(1)},${(y - bandHalf).toFixed(1)}`).join(" ");
  const lowerPts = pts.slice().reverse().map(([x, y]) => `${x.toFixed(1)},${(y + bandHalf).toFixed(1)}`).join(" ");
  const quote = pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  const draw = easeOutCubic(clamp(hold / 0.55 + enter * 0.4));
  const mid = (upper + lower) / 2;

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} fill={c.inkPrimary}>
      <rect width={width} height={height} fill={c.bg} />
      <g opacity={enterK}>
        <rect x={width * 0.05} y={height * 0.06} width={width * 0.9} height={height * 0.88} rx={u * 0.03}
          fill={c.surface} stroke={c.stroke} strokeWidth={2} />
        <text x={width / 2} y={height * 0.135} textAnchor="middle" fontSize={fit(title, width * 0.66, u * 0.055)}>{title}</text>
        <rect x={left} y={height * 0.165} width={width * 0.2} height={u * 0.06} rx={u * 0.015}
          fill={c.surfaceAlt} stroke={c.stroke} strokeWidth={2} />
        <text x={left + width * 0.1} y={height * 0.165 + u * 0.038} textAnchor="middle" fontSize={fit(pairLabel, width * 0.18, u * 0.03)}>
          {pairLabel}
        </text>
        {[0, 1, 2, 3, 4].map(i => {
          const x = left + (plotW * i) / 4;
          return <g key={i}>
            <line x1={x} y1={height * 0.26} x2={x} y2={height * 0.78} stroke={c.stroke} strokeWidth={1} strokeDasharray="3 9" opacity={0.4} />
            <text x={x} y={height * 0.815} textAnchor="middle" fontSize={u * 0.024} fill={c.inkMuted}>{[(locale === "en" ? "1" : "一"), (locale === "en" ? "2" : "二"), (locale === "en" ? "3" : "三"), (locale === "en" ? "4" : "四"), (locale === "en" ? "5" : "五")][i]}</text>
          </g>;
        })}
        <polygon points={`${upperPts} ${lowerPts}`} fill={c.accentSoft} opacity={0.7} />
        <polyline points={upperPts} fill="none" stroke={c.accent} strokeWidth={2} strokeDasharray="8 6" opacity={0.9} />
        <polyline points={lowerPts} fill="none" stroke={c.accentAlt} strokeWidth={2} strokeDasharray="8 6" opacity={0.9} />
        <polyline points={quote} fill="none" stroke={c.inkPrimary} strokeWidth={Math.max(3, u * 0.005)}
          strokeLinejoin="round" strokeLinecap="round" pathLength={1000} strokeDasharray="1000 1000"
          strokeDashoffset={1000 * (1 - draw)} />
        <g opacity={clamp(draw * 2 - 0.7)}>
          <rect x={width * 0.845} y={midY - bandHalf - u * 0.035} width={width * 0.1} height={u * 0.07} rx={u * 0.016}
            fill={c.surface} stroke={c.accent} strokeWidth={3} />
          <text x={width * 0.895} y={midY - bandHalf + u * 0.009} textAnchor="middle" fontSize={u * 0.032} fill={c.accent}>
            {upper.toFixed(2)}
          </text>
          <rect x={width * 0.845} y={midY + bandHalf - u * 0.035} width={width * 0.1} height={u * 0.07} rx={u * 0.016}
            fill={c.surface} stroke={c.accentAlt} strokeWidth={3} />
          <text x={width * 0.895} y={midY + bandHalf + u * 0.009} textAnchor="middle" fontSize={u * 0.032} fill={c.accentAlt}>
            {lower.toFixed(2)}
          </text>
          <circle cx={left + plotW * easeInOutCubic(clamp(hold))} cy={midY + wave(easeInOutCubic(clamp(hold)))} r={u * 0.018}
            fill={c.highlight} stroke={c.inkPrimary} strokeWidth={3} />
        </g>
        <text x={left} y={height * 0.885} fontSize={u * 0.026} fill={c.inkMuted}>{locale === "en" ? "Midpoint" : "区间中线"} {mid.toFixed(2)}</text>
      </g>
    </svg>
  );
}

export default Preview;