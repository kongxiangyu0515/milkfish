import React from "react";
import { resolvePhaseProgress, easeOutCubic, easeInCubic, clamp } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { paramsSchema, type Params } from "./schema";

export function Preview({ timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const { width: w, height: h, viewBox } = getViewport(aspectRatio);
  const c = palette.tokens;
  const { enterProgress: enter, holdProgress: hold, exitProgress: exit } = resolvePhaseProgress(timeMs, durationMs, timing);
  const parsed = paramsSchema.safeParse(params);
  if (!parsed.success) return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}>
      <rect width={w} height={h} fill={c.bg} />
      <text x={w / 2} y={h / 2} textAnchor="middle" fontSize={32} fill={c.inkPrimary}>No data</text>
    </svg>
  );
  const { title, unit, start, steps } = parsed.data;
  const levels = [start];
  for (const s of steps) levels.push(levels[levels.length - 1]! + s.value);
  const total = levels[levels.length - 1]!;
  const low = Math.min(0, ...levels);
  const high = Math.max(0, ...levels);
  const range = high - low || 1;
  const left = w * 0.08;
  const right = w * 0.92;
  const bottom = h * 0.8;
  const top = h * 0.2;
  const plotH = bottom - top;
  const yOf = (v: number) => bottom - plotH * ((v - low) / range);
  const columns = levels.length + 1;
  const colW = (right - left) / columns;
  const barW = colW * 0.6;
  const stepProgress = clamp(hold / 0.8);
  const shownCount = Math.floor(stepProgress * (levels.length - 1));
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fill={c.inkPrimary} fontWeight={600}>
      <rect width={w} height={h} fill={c.bg} />
      <g opacity={1 - easeInCubic(exit)}>
        <text x={w / 2} y={h * 0.12} textAnchor="middle" fontSize={Math.min(46, w * 0.8 / Math.max(1, title.length))}>{title}</text>
        <path d={`M${left} ${yOf(0)}h${right - left}`} stroke={c.inkMuted} strokeWidth={2} />
        <rect x={left + colW * 0.2} y={yOf(start)} width={barW} height={Math.max(3, yOf(0) - yOf(start))}
          rx={6} fill={c.inkSecondary} opacity={easeOutCubic(enter)} />
        {levels.map((level, i) => {
          if (i === 0) return null;
          const visible = i <= shownCount + 1;
          const prev = levels[i - 1]!;
          const step = steps[i - 1]!;
          const gain = step.value >= 0;
          const topY = Math.min(yOf(level), yOf(prev));
          const height = Math.max(3, Math.abs(yOf(level) - yOf(prev)));
          const x = left + colW * (i + 0.2);
          const barP = clamp(hold * levels.length - i + 1);
          return (
            <g key={i} opacity={visible ? clamp(barP * 4) : 0}>
              <path d={`M${x - colW * 0.4} ${yOf(prev)}H${x}`} stroke={c.inkMuted} strokeWidth={2} strokeDasharray="5 5" />
              <rect x={x} y={topY} width={barW} height={height} rx={6}
                fill={gain ? c.accent : c.accentAlt} stroke={c.stroke} strokeWidth={1.5} />
              <text x={x + barW / 2} y={topY - 14} textAnchor="middle" fontSize={Math.min(26, barW / Math.max(1, (step.value + unit).length))}
                fill={c.inkSecondary}>{step.value > 0 ? "+" : ""}{step.value}{unit}</text>
              <text x={x + barW / 2} y={bottom + 36} textAnchor="middle" fontSize={Math.min(22, colW * 0.9 / Math.max(1, step.label.length))}
                fill={c.inkMuted}>{step.label}</text>
            </g>
          );
        })}
        <rect x={left + colW * (columns - 0.8)} y={yOf(total)} width={barW} height={Math.max(3, yOf(0) - yOf(total))}
          rx={6} fill={c.accent} stroke={c.stroke} strokeWidth={1.5} opacity={easeOutCubic(enter)} />
        <text x={left + colW * (columns - 0.5)} y={yOf(total) - 14} textAnchor="middle" fontSize={28} fill={c.accent} fontWeight={800}>
          {total}{unit}
        </text>
      </g>
    </svg>
  );
}

export default Preview;
