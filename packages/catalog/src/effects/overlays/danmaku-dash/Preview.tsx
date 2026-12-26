import React from "react";
import { easeInCubic, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { em } from "../../talking-head/type-layout";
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
  const { comment, lane } = input.success ? input.data : defaultParams;
  const fontSize = 34;
  const pillH = 64;
  const pillW = em(comment) * fontSize + 96;
  const laneY = lane === "top" ? H * 0.24 : lane === "bottom" ? H * 0.78 : H * 0.5;
  const x = (W + pillW) * (1 - phase.rawProgress) - pillW / 2;
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} className={className} fontFamily="Arial, sans-serif">
      <rect width={W} height={H} fill={c.bg} />
      <g transform={`scale(${scale})`}>
        <line x1={W * 0.04} y1={laneY} x2={W * 0.96} y2={laneY} stroke={c.stroke} strokeWidth={2}
          strokeDasharray="10 14" opacity={0.5} />
        <g transform={`translate(${x} ${laneY})`} opacity={opacity}>
          <rect x={-pillW / 2} y={-pillH / 2} width={pillW} height={pillH} rx={pillH / 2}
            fill={c.inkPrimary} fillOpacity={0.88} />
          <rect x={-pillW / 2} y={-pillH / 2} width={10} height={pillH} fill={c.accent} />
          <text x={-pillW / 2 + 26} y={pillH / 2 - 22} fontSize={fontSize} fontWeight={600} fill={c.surface}>{comment}</text>
        </g>
      </g>
    </svg>
  );
}

export default Preview;
