import React from "react";
import { resolvePhaseProgress, easeOutCubic, easeInCubic, staggerProgress, clamp } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { paramsSchema, type Params } from "./schema";

export function Preview({ locale, timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const { width: w, height: h, viewBox } = getViewport(aspectRatio);
  const c = palette.tokens;
  const { enterProgress: enter, exitProgress: exit } = resolvePhaseProgress(timeMs, durationMs, timing);
  const parsed = paramsSchema.safeParse(params);
  if (!parsed.success) return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}>
      <rect width={w} height={h} fill={c.bg} />
      <text x={w / 2} y={h / 2} textAnchor="middle" fontSize={32} fill={c.inkPrimary}>No data</text>
    </svg>
  );
  const { title, unit, stages } = parsed.data;
  const first = stages[0]!.value;
  const top = h * 0.22;
  const stageH = h * 0.16;
  const gap = h * 0.035;
  const colors = [c.accent, c.accentAlt, c.accentSoft];
  const maxW = w * 0.7;
  const pct = (r: number) => {
    const v = Math.round(r * 100);
    return v + "%";
  };
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fill={c.inkPrimary} fontWeight={600}>
      <rect width={w} height={h} fill={c.bg} />
      <g opacity={1 - easeInCubic(exit)}>
        <text x={w / 2} y={h * 0.12} textAnchor="middle" fontSize={Math.min(44, w * 0.8 / Math.max(1, title.length))}>{title}</text>
        {stages.map((stage, i) => {
          const p = easeOutCubic(staggerProgress(enter, i, stages.length, 0.5));
          const width = maxW * (stage.value / first);
          const x = (w - width) / 2;
          const y = top + i * (stageH + gap);
          const color = colors[i] ?? c.accent;
          return (
            <g key={stage.label} opacity={clamp(p)}>
              <path d={`M${x} ${y}H${x + width}L${x + width - stageH * 0.4} ${y + stageH}H${x + stageH * 0.4}Z`}
                fill={color} fillOpacity={0.85} stroke={c.stroke} strokeWidth={2} />
              <text x={w / 2} y={y + stageH / 2 + 8} textAnchor="middle" fontSize={Math.min(28, maxW * 0.8 / Math.max(1, stage.label.length))}
                fill={c.surface}>{stage.label}</text>
              <text x={x + width + 14} y={y + stageH / 2 + 8} fontSize={Math.min(24, w * 0.16 / Math.max(1, (stage.value + unit).length))}
                fill={c.inkSecondary}>{stage.value}{unit}</text>
              {i > 0 && (
                <text x={w / 2} y={y - gap / 2} textAnchor="middle" fontSize={20} fill={c.inkMuted}>
                  ↓ {pct(stage.value / stages[i - 1]!.value)}
                </text>
              )}
            </g>
          );
        })}
        <g opacity={clamp(enter * 2)}>
          <rect x={w * 0.3} y={h * 0.82} width={w * 0.4} height={h * 0.09} rx={16} fill={c.accentSoft} />
          <text x={w / 2} y={h * 0.82 + h * 0.055} textAnchor="middle" fontSize={Math.min(26, w * 0.4 / 10)} fill={c.accent} fontWeight={800}>
            {locale === "en" ? "Conversion" : "转化"} {pct(stages[2]!.value / first)}
          </text>
        </g>
      </g>
    </svg>
  );
}

export default Preview;
