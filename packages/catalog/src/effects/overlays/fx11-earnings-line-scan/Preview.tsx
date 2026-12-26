import React, { useId } from "react";
import { clamp, easeInOutCubic, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { fit } from "../../talking-head/type-layout";
import { split } from "../../data-viz/fields";
import { paramsSchema, defaultParams, type Params } from "./schema";

export function Preview({ locale, timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  // useId stays above the early return so the hook order never changes.
  const uid = "fx11el" + useId().replace(/[^a-zA-Z0-9]/g, "");
  const { width, height, viewBox } = getViewport(aspectRatio);
  const c = palette.tokens;
  const u = Math.min(width, height);
  const { enterProgress: enter, holdProgress: hold, exitProgress: exit } =
    resolvePhaseProgress(timeMs, durationMs, timing);
  const parsed = paramsSchema.safeParse(params);
  const { title, rows: source } = parsed.success ? parsed.data : defaultParams;
  const enterK = easeOutCubic(enter) * (1 - exit ** 2);
  const rows = source.map(row => {
    const [label, value] = split(row);
    return { label: label!, value: value! };
  });

  const left = width * 0.1;
  const right = width * 0.9;
  const top = height * 0.3;
  const rowH = (height * 0.52) / rows.length;
  const keyIndex = Math.min(1, rows.length - 1);
  const keyTop = top + keyIndex * rowH;
  const sweep = easeInOutCubic(clamp(hold * 1.5));
  const bandY = top - rowH * 0.75 + (keyTop - (top - rowH * 0.75)) * sweep;
  const landed = clamp(sweep * 2 - 1);
  const clipId = uid + "-table";

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} fill={c.inkPrimary}>
      <rect width={width} height={height} fill={c.bg} />
      <defs>
        <clipPath id={clipId}>
          <rect x={left} y={top - rowH * 0.5} width={right - left} height={rowH * (rows.length + 1)} />
        </clipPath>
      </defs>
      <g opacity={enterK}>
        <rect x={width * 0.06} y={height * 0.08} width={width * 0.88} height={height * 0.84} rx={u * 0.03}
          fill={c.surface} stroke={c.stroke} strokeWidth={2} />
        <text x={width / 2} y={height * 0.155} textAnchor="middle" fontSize={fit(title, width * 0.7, u * 0.05)}>{title}</text>
        <rect x={left} y={top - rowH * 0.48} width={right - left} height={rowH * 0.82} rx={u * 0.012} fill={c.surfaceAlt} />
        <text x={left + u * 0.022} y={top - rowH * 0.02} textAnchor="start" fontSize={u * 0.024} fill={c.inkSecondary}>{locale === "en" ? "Item" : "项目"}</text>
        <text x={right - u * 0.022} y={top - rowH * 0.02} textAnchor="end" fontSize={u * 0.024} fill={c.inkSecondary}>{locale === "en" ? "Value" : "数值"}</text>
        <g clipPath={`url(#${clipId})`}>
          <rect x={left - u * 0.01} y={bandY} width={right - left + u * 0.02} height={rowH}
            fill={c.highlight} opacity={0.6} />
          <line x1={left - u * 0.01} y1={bandY + rowH} x2={right + u * 0.01} y2={bandY + rowH}
            stroke={c.accent} strokeWidth={3} opacity={0.85} />
        </g>
        {rows.map((row, i) => {
          const y = top + i * rowH;
          const on = landed > 0.4 && i === keyIndex;
          return <g key={row.label}>
            <line x1={left} y1={y + rowH} x2={right} y2={y + rowH} stroke={c.stroke} strokeWidth={1} opacity={0.5} />
            <text x={left + u * 0.022} y={y + rowH * 0.62} textAnchor="start"
              fontSize={fit(row.label, width * 0.5, u * 0.031)} fill={on ? c.inkPrimary : c.inkSecondary}>{row.label}</text>
            <text x={right - u * 0.022} y={y + rowH * 0.62} textAnchor="end"
              fontSize={(on ? 1.24 : 1) * u * 0.032} fill={on ? c.accent : c.inkSecondary}>{row.value}</text>
            {on && <circle cx={left - u * 0.018} cy={y + rowH * 0.5} r={u * 0.012} fill={c.accent} />}
          </g>;
        })}
        <g opacity={clamp(landed * 1.4)}>
          <rect x={left - u * 0.024} y={keyTop + rowH * 0.2} width={u * 0.01} height={rowH * 0.6} rx={u * 0.005} fill={c.accent} />
          <rect x={right - u * 0.13} y={keyTop + rowH * 0.78} width={u * 0.11} height={u * 0.008} rx={u * 0.004} fill={c.accent} opacity={0.7} />
        </g>
        <text x={width / 2} y={height * 0.88} textAnchor="middle" fontSize={u * 0.024} fill={c.inkMuted}>{locale === "en" ? "Highlight the key line" : "荧光条扫过 · 停在关键一行"}</text>
      </g>
    </svg>
  );
}

export default Preview;