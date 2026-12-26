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
  const { title, tiers } = parsed.data;
  const n = tiers.length;
  const cx = w * 0.42;
  const top = h * 0.24;
  const baseY = h * 0.82;
  const totalH = baseY - top;
  const tierH = totalH / n;
  const maxW = w * 0.56;
  const colors = [c.accentSoft, c.highlight, c.accentAlt, c.accent, c.stroke];
  const lit = clamp(hold / 0.85);
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fill={c.inkPrimary} fontWeight={600}>
      <rect width={w} height={h} fill={c.bg} />
      <g opacity={easeOutCubic(enter) * (1 - easeInCubic(exit))}>
        <text x={w / 2} y={h * 0.13} textAnchor="middle" fontSize={Math.min(44, w * 0.8 / Math.max(1, title.length))}>{title}</text>
        {tiers.map((tier, i) => {
          const fromBase = n - 1 - i;
          const show = clamp(lit * n - fromBase);
          const y = top + i * tierH;
          const frac = (i + 1) / n;
          const width = maxW * frac;
          const color = colors[i % colors.length] ?? c.accentSoft;
          return (
            <g key={i} opacity={clamp(show)}>
              <path d={`M${cx - width / 2} ${y + tierH}H${cx + width / 2}L${cx} ${y}Z`}
                fill={color} fillOpacity={0.85} stroke={c.stroke} strokeWidth={2} />
              <text x={cx + width / 2 + 16} y={y + tierH * 0.62} fontSize={Math.min(20, w * 0.28 / Math.max(1, tier.length))}
                fill={c.inkSecondary}>{tier}</text>
            </g>
          );
        })}
      </g>
    </svg>
  );
}

export default Preview;
