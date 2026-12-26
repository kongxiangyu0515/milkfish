import React from "react";
import { clamp, easeInOutCubic, lerp, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { Scene } from "../Scene";
import { paramsSchema, defaultParams, type Params } from "./schema";

export function Preview({ timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const { width, height, viewBox } = getViewport(aspectRatio);
  const scale = Math.min(width, height) / 1000;
  const w = width / scale, h = height / scale;
  const c = palette.tokens;
  const { enterProgress: enter, holdProgress: hold, exitProgress: exit, rawProgress } =
    resolvePhaseProgress(timeMs, durationMs, timing);
  const input = paramsSchema.safeParse(params);
  const { sceneALabel, sceneBLabel, corner } = input.success ? input.data : defaultParams;
  const incoming = rawProgress >= 0.5;
  const whip = easeInOutCubic(enter);
  const settle = easeInOutCubic(exit);
  const flash = 1 - Math.abs(2 * hold - 1);
  const s = incoming ? 0.5 + 0.5 * settle : 1 - 0.5 * whip;
  const margin = 48;
  const halfW = w * 0.25, halfH = h * 0.25;
  const cxn = corner.includes("left") ? margin + halfW : w - margin - halfW;
  const cyn = corner.includes("top") ? margin + halfH : h - margin - halfH;
  const bx = incoming ? lerp(cxn, w / 2, settle) : lerp(w / 2, cxn, whip);
  const by = incoming ? lerp(cyn, h / 2, settle) : lerp(h / 2, cyn, whip);
  const border = clamp((1 - s) * 2);
  const radius = 64 * border;
  const mask = radius > 0
    ? `M0 0 H${radius} A${radius} ${radius} 0 0 0 0 ${radius} Z`
    : "";
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} textAnchor="middle" fill={c.inkPrimary}>
      <rect width={width} height={height} fill={c.bg} />
      <g transform={`scale(${scale})`}>
        <g transform={`translate(${bx} ${by}) scale(${s}) translate(${-w / 2} ${-h / 2})`}>
          <rect x={10} y={14} width={w} height={h} rx={radius} fill={c.inkMuted} opacity={0.28 * border} />
          <Scene w={w} h={h} tokens={c} incoming={incoming} label={incoming ? sceneBLabel : sceneALabel} />
          {radius > 0 && (
            <g fill={c.bg}>
              <path d={mask} />
              <path d={mask} transform={`translate(${w} 0) scale(-1 1)`} />
              <path d={mask} transform={`translate(${w} ${h}) scale(-1 -1)`} />
              <path d={mask} transform={`translate(0 ${h}) scale(1 -1)`} />
            </g>
          )}
          <rect x={0} y={0} width={w} height={h} rx={radius} fill="none" stroke={c.accent}
            strokeWidth={10 * border + 2} opacity={border} />
        </g>
        {flash > 0 && <circle cx={w / 2} cy={h / 2} r={40 * flash} fill={c.highlight} opacity={0.5} />}
      </g>
    </svg>
  );
}

export default Preview;
