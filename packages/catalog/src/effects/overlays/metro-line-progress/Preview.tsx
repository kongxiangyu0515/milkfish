import React from "react";
import { easeInCubic, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { fit } from "../../talking-head/type-layout";
import { paramsSchema, defaultParams, type Params } from "./schema";

export function Preview({ timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const { width, height, viewBox } = getViewport(aspectRatio);
  const scale = Math.min(width, height) / 1000;
  const W = width / scale, H = height / scale;
  const c = palette.tokens;
  const phase = resolvePhaseProgress(timeMs, durationMs, timing);
  const enter = easeOutCubic(phase.enterProgress);
  const exit = easeInCubic(phase.exitProgress);
  const opacity = phase.enterProgress * (1 - exit);
  const input = paramsSchema.safeParse(params);
  const stations = input.success ? input.data.stations : defaultParams.stations;
  const n = stations.length;
  const p = phase.holdProgress;
  const x0 = W * 0.1;
  const x1 = W * 0.9;
  const y = H * 0.42;
  const span = x1 - x0;
  const spacing = span / (n - 1);
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} className={className} fontFamily="Arial, sans-serif">
      <rect width={W} height={H} fill={c.bg} />
      <g transform={`scale(${scale})`} opacity={opacity}>
        <line x1={x0} y1={y} x2={x1} y2={y} stroke={c.stroke} strokeWidth={10} strokeLinecap="round" opacity={0.4} />
        <line x1={x0} y1={y} x2={x0 + span * p} y2={y} stroke={c.accent} strokeWidth={10} strokeLinecap="round" />
        {stations.map((station, i) => {
          const x = x0 + spacing * i;
          const reached = i <= p * (n - 1) + 1e-6;
          return (
            <g key={i}>
              <circle cx={x} cy={y} r={reached ? 18 : 15} fill={reached ? c.accent : c.surface}
                stroke={reached ? c.accent : c.stroke} strokeWidth={5} />
              {reached && <path d={`M${x - 7} ${y} l5 6 l9 -12`} fill="none" stroke={c.surface} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" />}
              <text x={x} y={y + 66} textAnchor="middle" fontSize={fit(station, spacing * 0.92, 30)}
                fontWeight={reached ? 700 : 400} fill={reached ? c.inkPrimary : c.inkMuted}>{station}</text>
            </g>
          );
        })}
        <circle cx={x0 + span * p} cy={y} r={26} fill={c.accentSoft} stroke={c.accent} strokeWidth={6} />
        <circle cx={x0 + span * p} cy={y} r={8} fill={c.accent} />
      </g>
    </svg>
  );
}

export default Preview;
