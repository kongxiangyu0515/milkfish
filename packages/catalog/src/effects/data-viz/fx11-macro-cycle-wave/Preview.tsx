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
  const { title, stages } = parsed.success ? parsed.data : defaultParams;
  const enterK = easeOutCubic(enter) * (1 - exit ** 2);

  const left = width * 0.1;
  const right = width * 0.9;
  const chartW = right - left;
  const midY = height * 0.54;
  const amp = Math.min(height * 0.17, chartW * 0.16);
  const waveY = (t: number) => midY - Math.sin(t * Math.PI * 3.2) * amp * (0.55 + 0.45 * Math.sin(t * Math.PI));
  const pts: string[] = [];
  for (let i = 0; i <= 160; i++) {
    const t = i / 160;
    pts.push(`${(left + t * chartW).toFixed(1)},${waveY(t).toFixed(1)}`);
  }
  const reveal = easeOutCubic(clamp(hold / 0.82));
  const reader = easeInOutCubic(clamp(hold * 1.04));
  const mx = left + reader * chartW;
  const my = waveY(reader);
  const active = Math.min(3, Math.floor(reader * 4));

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} textAnchor="middle" fill={c.inkPrimary}>
      <rect width={width} height={height} fill={c.bg} />
      <g opacity={enterK} transform={`translate(0 ${(1 - easeOutCubic(enter)) * u * 0.02})`}>
        <rect x={width * 0.05} y={height * 0.06} width={width * 0.9} height={height * 0.88} rx={u * 0.03}
          fill={c.surface} stroke={c.stroke} strokeWidth={2} />
        <text x={width / 2} y={height * 0.135} fontSize={fit(title, width * 0.72, u * 0.055)}>{title}</text>
        {stages.map((stage, i) => {
          const x = left + (chartW * i) / 4;
          return <rect key={stage} x={x} y={midY - amp * 1.6} width={chartW / 4} height={amp * 2.75}
            fill={i % 2 ? c.surfaceAlt : c.surface} opacity={0.5} />;
        })}
        <line x1={left} y1={midY} x2={right} y2={midY} stroke={c.stroke} strokeWidth={2} strokeDasharray="6 8" opacity={0.7} />
        <polyline points={pts.join(" ")} fill="none" stroke={c.accent} strokeWidth={Math.max(3, u * 0.006)}
          strokeLinejoin="round" strokeLinecap="round" pathLength={1000} strokeDasharray="1000 1000"
          strokeDashoffset={1000 * (1 - reveal)} />
        <g opacity={clamp(reveal * 3 - 1)}>
          <line x1={mx} y1={midY - amp * 1.5} x2={mx} y2={midY + amp * 1.2} stroke={c.accentAlt}
            strokeWidth={2} strokeDasharray="5 7" opacity={0.8} />
          <circle cx={mx} cy={my} r={u * 0.02} fill={c.highlight} stroke={c.accent} strokeWidth={4} />
        </g>
        {stages.map((stage, i) => {
          const on = i === active;
          const x = left + (chartW * (i + 0.5)) / 4;
          return <g key={stage + "-label"} opacity={clamp(reveal * 4 - i)}>
            <rect x={x - chartW / 10} y={midY + amp * 1.32} width={chartW / 5} height={u * 0.075} rx={u * 0.018}
              fill={on ? c.accentSoft : c.surfaceAlt} stroke={on ? c.accent : c.stroke} strokeWidth={on ? 4 : 2} />
            <text x={x} y={midY + amp * 1.32 + u * 0.05} fontSize={fit(stage, chartW / 5.6, u * 0.032)}
              fill={on ? c.inkPrimary : c.inkSecondary}>{stage}</text>
          </g>;
        })}
        <text x={left} y={height * 0.885} textAnchor="start" fontSize={u * 0.026} fill={c.inkMuted}>{locale === "en" ? "Time" : "时间推进"}</text>
      </g>
    </svg>
  );
}

export default Preview;