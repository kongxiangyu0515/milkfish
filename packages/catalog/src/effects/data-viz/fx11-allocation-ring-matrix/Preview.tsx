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
  const { title, slices } = parsed.success ? parsed.data : defaultParams;
  const enterK = easeOutCubic(enter) * (1 - exit ** 2);
  const rows = slices.map(row => {
    const [name, share] = split(row);
    return { name: name!, share: Number(share) };
  });
  const total = rows.reduce((sum, row) => sum + row.share, 0);
  const colors = [c.accent, c.accentAlt, c.stroke, c.danger];

  const stacked = width < height * 1.08;
  const ringX = stacked ? width / 2 : width * 0.31;
  const ringY = stacked ? height * 0.42 : height * 0.52;
  const radius = Math.min(stacked ? width * 0.22 : width * 0.16, height * 0.19);
  const stroke = radius * 0.36;
  const legendLeft = stacked ? width * 0.12 : width * 0.55;
  const legendTop = stacked ? height * 0.63 : height * 0.28;
  const legendRow = u * 0.1;
  const sweep = easeOutCubic(clamp(hold * 1.08)) * 100;
  let cursor = 0;

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} fill={c.inkPrimary}>
      <rect width={width} height={height} fill={c.bg} />
      <g opacity={enterK}>
        <rect x={width * 0.05} y={height * 0.06} width={width * 0.9} height={height * 0.88} rx={u * 0.03}
          fill={c.surface} stroke={c.stroke} strokeWidth={2} />
        <text x={width / 2} y={height * 0.145} textAnchor="middle" fontSize={fit(title, width * 0.7, u * 0.055)}>{title}</text>
        <circle cx={ringX} cy={ringY} r={radius} fill="none" stroke={c.surfaceAlt} strokeWidth={stroke} />
        {rows.map((row, i) => {
          const from = cursor;
          cursor += row.share;
          const visible = clamp(sweep - from, 0, row.share);
          return <circle key={row.name} cx={ringX} cy={ringY} r={radius} fill="none" stroke={colors[i % 4]}
            strokeWidth={stroke} pathLength={100} strokeDasharray={`${visible} ${100 - visible}`}
            strokeDashoffset={-from} transform={`rotate(-90 ${ringX} ${ringY})`} strokeLinecap="butt" />;
        })}
        <text x={ringX} y={ringY - u * 0.012} textAnchor="middle" fontSize={u * 0.09}>{total}</text>
        <text x={ringX} y={ringY + u * 0.045} textAnchor="middle" fontSize={u * 0.026} fill={c.inkMuted}>{locale === "en" ? "Total share" : "合计占比"}</text>
        {rows.map((row, i) => {
          const y = legendTop + i * legendRow;
          const pop = clamp(sweep * 1.4 - i * 16);
          return <g key={row.name + "-legend"} opacity={pop} transform={`translate(${(1 - pop) * u * 0.03} 0)`}>
            <rect x={legendLeft} y={y - legendRow * 0.36} width={width * (stacked ? 0.76 : 0.36)} height={legendRow * 0.78}
              rx={u * 0.016} fill={i % 2 ? c.surfaceAlt : c.surface} stroke={c.stroke} strokeWidth={2} />
            <rect x={legendLeft + u * 0.014} y={y - legendRow * 0.2} width={u * 0.024} height={u * 0.024}
              rx={u * 0.008} fill={colors[i % 4]} />
            <text x={legendLeft + u * 0.052} y={y + u * 0.006} textAnchor="start" fontSize={fit(row.name, width * 0.14, u * 0.03)}>
              {row.name}
            </text>
            <rect x={legendLeft + width * (stacked ? 0.36 : 0.17)} y={y - u * 0.006}
              width={width * 0.09 * (row.share / 40)} height={u * 0.012} rx={u * 0.006} fill={colors[i % 4]} opacity={0.5} />
            <text x={legendLeft + width * (stacked ? 0.75 : 0.34)} y={y + u * 0.009} textAnchor="end" fontSize={u * 0.032}>
              {row.share}%
            </text>
          </g>;
        })}
        <text x={width / 2} y={height * 0.9} textAnchor="middle" fontSize={u * 0.024} fill={c.inkMuted}>{locale === "en" ? "Segments match the legend" : "环段与图例同步扫开"}</text>
      </g>
    </svg>
  );
}

export default Preview;