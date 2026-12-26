import React from "react";
import { clamp, easeInOutCubic, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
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
  const { title, tiers } = parsed.success ? parsed.data : defaultParams;
  const enterK = easeOutCubic(enter) * (1 - exit ** 2);
  const rows = tiers.map(row => {
    const [tier, note] = split(row);
    return { tier: tier!, note: note! };
  });

  const left = width * 0.07;
  const right = width * 0.93;
  const top = height * 0.24;
  const bottom = height * 0.84;
  const gap = u * 0.03;
  const rowH = (bottom - top - gap * (rows.length - 1)) / rows.length;
  const reveal = easeInOutCubic(clamp(hold * 1.15));

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} fill={c.inkPrimary}>
      <rect width={width} height={height} fill={c.bg} />
      <g opacity={enterK}>
        <rect x={width * 0.05} y={height * 0.06} width={width * 0.9} height={height * 0.88} rx={u * 0.03}
          fill={c.surface} stroke={c.stroke} strokeWidth={2} />
        <text x={width / 2} y={height * 0.145} textAnchor="middle" fontSize={fit(title, width * 0.7, u * 0.055)}>{title}</text>
        {rows.map((row, i) => {
          const y = top + i * (rowH + gap);
          const slide = easeOutCubic(clamp(reveal * 1.7 - i * 0.22));
          const nodes = clamp(reveal * 2.2 - i * 0.3 - 0.2);
          const tone = [c.accent, c.accentAlt, c.stroke, c.danger][i % 4];
          return <g key={row.tier} opacity={slide} transform={`translate(${(1 - slide) * -u * 0.12} 0)`}>
            <rect x={left} y={y} width={right - left} height={rowH} rx={u * 0.02}
              fill={i % 2 ? c.surfaceAlt : c.surface} stroke={c.stroke} strokeWidth={2} />
            <rect x={left} y={y} width={u * 0.012} height={rowH} rx={u * 0.006} fill={tone} />
            <text x={left + width * 0.085} y={y + rowH * 0.23} textAnchor="middle" fontSize={fit(row.tier, width * 0.13, u * 0.034)}>
              {row.tier}
            </text>
            <text x={left + width * 0.085} y={y + rowH * 0.23 + u * 0.042} textAnchor="middle"
              fontSize={fit(row.note, width * 0.13, u * 0.024)} fill={c.inkSecondary}>{row.note}</text>
            {[0, 1, 2].map(k => {
              const chipW = (right - left - width * 0.22) / 4;
              const x = left + width * 0.17 + k * (chipW + u * 0.015);
              const on = nodes > k * 0.28;
              return <g key={k} opacity={clamp(nodes * 3 - k)}>
                <rect x={x} y={y + rowH * 0.24} width={chipW} height={rowH * 0.52} rx={u * 0.014}
                  fill={on ? c.accentSoft : c.surface} stroke={on ? tone : c.stroke} strokeWidth={2} />
                <rect x={x + chipW * 0.14} y={y + rowH * 0.62} width={chipW * 0.72 * (0.4 + 0.2 * k)} height={u * 0.009}
                  rx={u * 0.0045} fill={on ? tone : c.stroke} opacity={0.8} />
                <circle cx={x + chipW * 0.16} cy={y + rowH * 0.4} r={u * 0.011} fill={on ? tone : c.stroke} />
              </g>;
            })}
            <path d={`M${right - u * 0.06} ${y + rowH / 2 - u * 0.012} l${u * 0.022} ${u * 0.012} l${-u * 0.022} ${u * 0.012}`}
              fill="none" stroke={tone} strokeWidth={3} strokeLinecap="round" opacity={0.85} />
            {i < rows.length - 1 && <line x1={left + width * 0.085} y1={y + rowH + gap * 0.15}
              x2={left + width * 0.085} y2={y + rowH + gap * 0.85} stroke={c.inkMuted} strokeWidth={2}
              opacity={0.6} />}
          </g>;
        })}
        <text x={width / 2} y={height * 0.9} textAnchor="middle" fontSize={u * 0.024} fill={c.inkMuted}>{locale === "en" ? "Roles from top to bottom" : "自上而下拆解每一层的角色"}</text>
      </g>
    </svg>
  );
}

export default Preview;