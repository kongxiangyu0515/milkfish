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
  const { text, source, date } = params;

  const barW = w * 0.92;
  const x = (w - barW) / 2;
  const barH = 110;
  const y = h * 0.87 - barH;
  const lift = 44 * (1 - enter) + 44 * exit;

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%"
      className={className} fontFamily="Arial, sans-serif" fill={c.inkPrimary} fontWeight={600}>
      {!transparentBg && <rect width={w} height={h} fill={c.bg} />}
      <g transform={`translate(${x} ${y + lift})`} opacity={enter * (1 - exit)}>
        <rect width={barW} height={barH} rx={16} fill={c.surface} stroke={c.stroke} strokeWidth={2} />
        <text x={26} y={52} fontSize={58} fill={c.accent} fontWeight={800}>“</text>
        <text x={86} y={48} fontSize={fit(text, barW * 0.62, 30)}>{text}</text>
        <text x={86} y={86} fontSize={fit(source, barW * 0.5, 24)} fill={c.accent}>{source}</text>
        <text x={86 + barW * 0.5 + 24} y={86} fontSize={fit(date, barW * 0.3, 22)} fill={c.inkMuted}>{date}</text>
      </g>
    </svg>
  );
}

export default Preview;
