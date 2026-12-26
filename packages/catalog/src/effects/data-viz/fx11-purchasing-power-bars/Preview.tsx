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
  const { title, beforeLabel, afterLabel, rows: source } = parsed.success ? parsed.data : defaultParams;
  const enterK = easeOutCubic(enter) * (1 - exit ** 2);
  const rows = source.map(row => {
    const [item, before, after] = split(row);
    return { item: item!, before: Number(before), after: Number(after) };
  });

  const left = width * 0.1;
  const labelW = width * 0.13;
  const trackX = left + labelW;
  const trackW = width * 0.58;
  const top = height * 0.27;
  const bottom = height * 0.82;
  const rowH = (bottom - top) / rows.length;
  const barH = u * 0.036;
  const grow = easeOutCubic(clamp(hold * 1.35));

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} textAnchor="middle" fill={c.inkPrimary}>
      <rect width={width} height={height} fill={c.bg} />
      <g opacity={enterK}>
        <rect x={width * 0.05} y={height * 0.06} width={width * 0.9} height={height * 0.88} rx={u * 0.03}
          fill={c.surface} stroke={c.stroke} strokeWidth={2} />
        <text x={width / 2} y={height * 0.145} fontSize={fit(title, width * 0.7, u * 0.055)}>{title}</text>
        <g fontSize={u * 0.026} fill={c.inkSecondary}>
          <rect x={trackX} y={height * 0.185} width={u * 0.026} height={u * 0.016} rx={u * 0.005} fill={c.surfaceAlt} stroke={c.inkSecondary} strokeWidth={1.5} />
          <text x={trackX + u * 0.04} y={height * 0.2} textAnchor="start">{beforeLabel}</text>
          <rect x={trackX + width * 0.2} y={height * 0.185} width={u * 0.026} height={u * 0.016} rx={u * 0.005} fill={c.accent} />
          <text x={trackX + width * 0.2 + u * 0.04} y={height * 0.2} textAnchor="start">{afterLabel}</text>
        </g>
        <line x1={trackX} y1={top - u * 0.02} x2={trackX} y2={bottom + u * 0.015} stroke={c.stroke} strokeWidth={2} opacity={0.7} />
        {[0, 25, 50, 75, 100].map(step => (
          <line key={step} x1={trackX + (trackW * step) / 100} y1={top - u * 0.02}
            x2={trackX + (trackW * step) / 100} y2={bottom + u * 0.015} stroke={c.stroke} strokeWidth={1}
            strokeDasharray="3 10" opacity={0.3} />
        ))}
        {rows.map((row, i) => {
          const rowTop = top + i * rowH;
          const show = clamp(grow * 1.6 - i * 0.2);
          const delta = row.after - row.before;
          return <g key={row.item} opacity={show}>
            <text x={left + labelW * 0.45} y={rowTop + rowH * 0.52} fontSize={fit(row.item, labelW * 0.9, u * 0.03)}>
              {row.item}
            </text>
            <rect x={trackX} y={rowTop + rowH * 0.22} width={trackW * (row.before / 100)} height={barH}
              rx={barH / 2} fill={c.surfaceAlt} stroke={c.inkMuted} strokeWidth={1.5} opacity={0.9} />
            <rect x={trackX} y={rowTop + rowH * 0.56} width={trackW * (row.after / 100) * easeOutCubic(show)}
              height={barH} rx={barH / 2} fill={c.accent} />
            <text x={trackX + trackW * (row.before / 100) + u * 0.015} y={rowTop + rowH * 0.22 + barH * 0.8}
              textAnchor="start" fontSize={u * 0.026} fill={c.inkMuted}>{row.before}</text>
            <text x={trackX + trackW * (row.after / 100) * easeOutCubic(show) + u * 0.015}
              y={rowTop + rowH * 0.56 + barH * 0.8} textAnchor="start" fontSize={u * 0.026}>{row.after}</text>
            <g opacity={clamp(show * 2 - 0.8)}>
              <rect x={trackX + trackW + width * 0.02} y={rowTop + rowH * 0.33} width={width * 0.1} height={u * 0.06}
                rx={u * 0.015} fill={c.surface} stroke={delta < 0 ? c.danger : c.success} strokeWidth={2} />
              <text x={trackX + trackW + width * 0.07} y={rowTop + rowH * 0.33 + u * 0.042}
                fontSize={u * 0.028} fill={delta < 0 ? c.danger : c.success}>{delta > 0 ? "+" : ""}{delta}</text>
            </g>
          </g>;
        })}
        <text x={width / 2} y={height * 0.9} fontSize={u * 0.024} fill={c.inkMuted}>{locale === "en" ? "Longer bars show stronger purchasing power" : "长条越长表示购买力越强"}</text>
      </g>
    </svg>
  );
}

export default Preview;