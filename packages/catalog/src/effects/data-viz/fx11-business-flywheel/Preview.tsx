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
  const { title, steps } = parsed.success ? parsed.data : defaultParams;
  const enterK = easeOutCubic(enter) * (1 - exit ** 2);
  const cx = width / 2;
  const cy = height * 0.54;
  const radius = Math.min(width * 0.2, height * 0.23);
  const arcStroke = radius * 0.15;
  const colors = [c.accent, c.accentAlt, c.stroke, c.danger];
  const draw = easeOutCubic(clamp(hold * 0.9 + enter * 0.4));
  const spin = hold * 360;

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} textAnchor="middle" fill={c.inkPrimary}>
      <rect width={width} height={height} fill={c.bg} />
      <g opacity={enterK}>
        <rect x={width * 0.05} y={height * 0.06} width={width * 0.9} height={height * 0.88} rx={u * 0.03}
          fill={c.surface} stroke={c.stroke} strokeWidth={2} />
        <text x={width / 2} y={height * 0.145} fontSize={fit(title, width * 0.7, u * 0.055)}>{title}</text>
        <circle cx={cx} cy={cy} r={radius} fill="none" stroke={c.surfaceAlt} strokeWidth={arcStroke} />
        {steps.map((step, i) => {
          const start = i * 90 + 8;
          const visible = 90 - 16;
          const on = clamp(draw * 4 - i);
          const angle = ((start + visible / 2) * Math.PI) / 180;
          const tx = cx + Math.cos(angle) * radius;
          const ty = cy + Math.sin(angle) * radius;
          const headAngle = ((start + visible + 4) * Math.PI) / 180;
          const hx = cx + Math.cos(headAngle) * radius;
          const hy = cy + Math.sin(headAngle) * radius;
          const tanX = -Math.sin(headAngle);
          const tanY = Math.cos(headAngle);
          const halfLen = u * 0.024;
          const halfWide = u * 0.017;
          const ax = hx + tanX * halfLen;
          const ay = hy + tanY * halfLen;
          const b1x = hx - tanX * halfLen - Math.cos(headAngle) * halfWide;
          const b1y = hy - tanY * halfLen - Math.sin(headAngle) * halfWide;
          const b2x = hx - tanX * halfLen + Math.cos(headAngle) * halfWide;
          const b2y = hy - tanY * halfLen + Math.sin(headAngle) * halfWide;
          return <g key={step}>
            <circle cx={cx} cy={cy} r={radius} fill="none" stroke={colors[i]} strokeWidth={arcStroke}
              pathLength={100} strokeDasharray={`${(visible / 360) * 100 * on} 100`}
              strokeDashoffset={-(start / 360) * 100} transform={`rotate(0 ${cx} ${cy})`} />
            <polygon points={`${ax},${ay} ${b1x},${b1y} ${b2x},${b2y}`} fill={colors[i]} opacity={on}
              stroke={c.surface} strokeWidth={2} />
            <circle cx={tx} cy={ty} r={u * 0.006} fill={c.surface} opacity={on} />
          </g>;
        })}
        <circle cx={cx} cy={cy} r={radius * 0.52} fill={c.surface} stroke={c.stroke} strokeWidth={2} />
        <g transform={`rotate(${spin * 0.35} ${cx} ${cy})`} opacity={0.9}>
          <circle cx={cx} cy={cy - radius * 0.2} r={u * 0.012} fill={c.accent} />
          <circle cx={cx + radius * 0.17} cy={cy + radius * 0.1} r={u * 0.012} fill={c.accentAlt} />
          <circle cx={cx - radius * 0.17} cy={cy + radius * 0.1} r={u * 0.012} fill={c.stroke} />
        </g>
        <text x={cx} y={cy + radius * 0.78} fontSize={u * 0.024} fill={c.inkMuted}>{locale === "en" ? "Loop" : "循环"}</text>
        {steps.map((step, i) => {
          const angle = ((i * 90 + 8 + 37) * Math.PI) / 180;
          const lx = cx + Math.cos(angle) * (radius + u * 0.11);
          const ly = cy + Math.sin(angle) * (radius + u * 0.11);
          const pop = clamp(draw * 3 - i * 0.6 - 0.3);
          return <g key={step + "-chip"} opacity={pop}>
            <rect x={lx - width * 0.085} y={ly - u * 0.035} width={width * 0.17} height={u * 0.07} rx={u * 0.018}
              fill={c.surfaceAlt} stroke={colors[i]} strokeWidth={3} />
            <text x={lx} y={ly + u * 0.011} fontSize={fit(step, width * 0.15, u * 0.032)}>{step}</text>
          </g>;
        })}
        <g opacity={clamp(draw * 2 - 0.9)} transform={`rotate(${spin} ${cx} ${cy})`}>
          <circle cx={cx} cy={cy - radius} r={arcStroke * 0.34} fill={c.highlight} stroke={c.inkPrimary} strokeWidth={2} />
        </g>
        <text x={width / 2} y={height * 0.9} fontSize={u * 0.024} fill={c.inkMuted}>{locale === "en" ? "Four connected stages" : "四个环节首尾相接 · 高亮绕环"}</text>
      </g>
    </svg>
  );
}

export default Preview;