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
  const { title, causes } = parsed.data;
  const cx = w / 2;
  const top = h * 0.24;
  const span = h * 0.62;
  const step = span / causes.length;
  const boxW = w * 0.66;
  const boxH = step * 0.55;
  const lit = clamp(hold / 0.85);
  const active = Math.floor(lit * causes.length);
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fill={c.inkPrimary} fontWeight={600}>
      <rect width={w} height={h} fill={c.bg} />
      <g opacity={easeOutCubic(enter) * (1 - easeInCubic(exit))}>
        <text x={cx} y={h * 0.12} textAnchor="middle" fontSize={Math.min(44, w * 0.8 / Math.max(1, title.length))}>{title}</text>
        {causes.map((cause, i) => {
          const isLit = i < active;
          const show = clamp(hold * causes.length - i);
          const y = top + step * (i + 0.5);
          const arrowP = clamp(hold * causes.length - i);
          return (
            <g key={i}>
              <rect x={cx - boxW / 2} y={y - boxH / 2} width={boxW} height={boxH} rx={14}
                fill={isLit ? c.accentSoft : c.surface} stroke={isLit ? c.accent : c.stroke} strokeWidth={2} opacity={clamp(show)} />
              <text x={cx} y={y + 8} textAnchor="middle" fontSize={Math.min(26, boxW * 0.9 / Math.max(1, cause.length))}
                fill={isLit ? c.inkPrimary : c.inkSecondary}>{cause}</text>
              {i < causes.length - 1 && (
                <g opacity={clamp(arrowP - 0.5)}>
                  <line x1={cx} y1={y + boxH / 2} x2={cx} y2={y + step - boxH / 2} stroke={c.accent} strokeWidth={4} />
                  <path d={`M${cx - 10} ${y + step - boxH / 2 - 14}L${cx} ${y + step - boxH / 2}L${cx + 10} ${y + step - boxH / 2 - 14}`}
                    fill="none" stroke={c.accent} strokeWidth={4} strokeLinejoin="round" />
                </g>
              )}
            </g>
          );
        })}
      </g>
    </svg>
  );
}

export default Preview;
