import React from "react";
import { easeInCubic, easeOutBack, easeOutCubic, lerp, resolvePhaseProgress, staggerProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { fit } from "../../talking-head/type-layout";
import { paramsSchema, defaultParams, type Params } from "./schema";

export function Preview({ timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const { width, height, viewBox } = getViewport(aspectRatio);
  const scale = Math.min(width, height) / 1000;
  const W = width / scale, H = height / scale;
  const c = palette.tokens;
  const phase = resolvePhaseProgress(timeMs, durationMs, timing);
  const enter = easeOutCubic(phase.enterProgress);
  const exit = easeInCubic(phase.exitProgress);
  const opacity = phase.enterProgress * (1 - exit);
  const input = paramsSchema.safeParse(params);
  const segments = input.success ? input.data.segments : defaultParams.segments;
  const activeIndex = input.success ? input.data.activeIndex : defaultParams.activeIndex;
  const n = segments.length;
  const active = Math.min(Math.max(activeIndex, 0), n - 1);
  const barX = 48;
  const barY = 44;
  const barW = W - 96;
  const barH = 92;
  const gap = 14;
  const segW = (barW - gap * (n - 1)) / n;
  const y = lerp(barY - barH, barY, enter) + exit * -barH;
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} className={className} fontFamily="Arial, sans-serif">
      <rect width={W} height={H} fill={c.bg} />
      <g transform={`scale(${scale})`}>
        <g transform={`translate(0 ${y})`} opacity={opacity}>
          <rect x={barX} y={barY} width={barW} height={barH} rx={barH / 2} fill={c.surface} stroke={c.stroke} strokeWidth={3} />
          {segments.map((seg, i) => {
            const isActive = i === active;
            const inScale = 0.5 + 0.5 * easeOutBack(staggerProgress(enter, i, n, 0.6));
            const x = barX + i * (segW + gap);
            return (
              <g key={i} transform={`translate(${x + segW / 2} ${barY + barH / 2}) scale(${inScale})`}>
                <rect x={-segW / 2} y={-barH / 2 + 12} width={segW} height={barH - 24} rx={(barH - 24) / 2}
                  fill={isActive ? c.accent : c.accentSoft} stroke={isActive ? c.accent : c.stroke} strokeWidth={3} />
                <text x={0} y={13} textAnchor="middle" fontSize={fit(seg, segW - 32, 34)} fontWeight={700}
                  fill={isActive ? c.surface : c.inkPrimary}>{seg}</text>
              </g>
            );
          })}
        </g>
      </g>
    </svg>
  );
}

export default Preview;
