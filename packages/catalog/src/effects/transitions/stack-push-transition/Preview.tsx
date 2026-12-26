import React from "react";
import { easeInOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { Scene } from "../Scene";
import { paramsSchema, defaultParams, type Params } from "./schema";

export function Preview({ timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const { width: w, height: h, viewBox } = getViewport(aspectRatio);
  const c = palette.tokens;
  const { rawProgress } = resolvePhaseProgress(timeMs, durationMs, timing);
  const input = paramsSchema.safeParse(params);
  const { sceneALabel, sceneBLabel, direction } = input.success ? input.data : defaultParams;
  const push = easeInOutCubic(rawProgress);
  const sign = direction === "up" ? -1 : 1;
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fill={c.inkPrimary} fontWeight={600}>
      <rect width={w} height={h} fill={c.bg} />
      <g transform={`translate(0 ${sign * h * push})`}>
        <Scene w={w} h={h} tokens={c} incoming={false} label={sceneALabel} />
      </g>
      <g transform={`translate(0 ${-sign * h * (1 - push)})`}>
        <Scene w={w} h={h} tokens={c} incoming={true} label={sceneBLabel} />
      </g>
      <line x1={0} y1={h / 2} x2={w} y2={h / 2} stroke={c.accent} strokeWidth={6} opacity={0.4 * (1 - Math.abs(2 * rawProgress - 1))} />
    </svg>
  );
}

export default Preview;
