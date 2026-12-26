import React from "react";
import { easeInCubic, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { fit } from "../../../core/type-layout";
import type { Params } from "./schema";

export function Preview({ timeMs, durationMs, timing, aspectRatio, palette, params, transparentBg, className }: EffectPreviewProps<Params>) {
  const { width: w, height: h, viewBox } = getViewport(aspectRatio);
  const c = palette.tokens;
  const { enterProgress, exitProgress } = resolvePhaseProgress(timeMs, durationMs, timing);
  const enter = easeOutCubic(enterProgress);
  const exit = easeInCubic(exitProgress);
  const { text, tag } = params;

  const barW = w * 0.92;
  const barH = 110;
  const x = (w - barW) / 2;
  const y = h * 0.85 - barH;
  const lift = 44 * (1 - enter) + 44 * exit;
  const tagW = Math.min(180, 40 + fit(tag, 200, 26) * 1.1 * 4);

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%"
      className={className} fontFamily="Arial, sans-serif" fill={c.inkPrimary} fontWeight={600}>
      {!transparentBg && <rect width={w} height={h} fill={c.bg} />}
      <g transform={`translate(${x} ${y + lift})`} opacity={enter * (1 - exit)}>
        <rect width={barW} height={barH} rx={18} fill={c.surface} stroke={c.stroke} strokeWidth={2} />
        <rect x={0} y={0} width={12} height={barH} rx={6} fill={c.accent} />
        <rect x={36} y={barH / 2 - 24} width={tagW} height={48} rx={24} fill={c.accent} />
        <text x={36 + tagW / 2} y={barH / 2 + 12} textAnchor="middle" fontSize={26} fill={c.highlight}>{tag}</text>
        <text x={36 + tagW + 28} y={barH / 2 + 14} fontSize={fit(text, barW - tagW - 100, 34)} fontWeight={800}>{text}</text>
      </g>
    </svg>
  );
}

export default Preview;
