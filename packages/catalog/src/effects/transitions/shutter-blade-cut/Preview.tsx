import React from "react";
import { easeInOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { Scene } from "../Scene";
import { paramsSchema, defaultParams, type Params } from "./schema";

const rad = (deg: number) => deg * Math.PI / 180;

export function Preview({ timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const { width, height, viewBox } = getViewport(aspectRatio);
  const scale = Math.min(width, height) / 1000;
  const w = width / scale, h = height / scale;
  const c = palette.tokens;
  const { enterProgress: enter, holdProgress: hold, exitProgress: exit, rawProgress } =
    resolvePhaseProgress(timeMs, durationMs, timing);
  const input = paramsSchema.safeParse(params);
  const { sceneALabel, sceneBLabel, bladeCount } = input.success ? input.data : defaultParams;
  const incoming = rawProgress >= 0.5;
  const closed = easeInOutCubic(enter) - easeInOutCubic(exit);
  const flash = 1 - Math.abs(2 * hold - 1);
  const R = Math.hypot(w, h) / 2 + 20;
  const base = 360 / bladeCount;
  const gap = base * (1 - closed);
  const rot = 20 * closed;
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} textAnchor="middle" fill={c.inkPrimary}>
      <rect width={width} height={height} fill={c.bg} />
      <g transform={`scale(${scale})`}>
        <Scene w={w} h={h} tokens={c} incoming={incoming} label={incoming ? sceneBLabel : sceneALabel} />
        {closed > 0 && (
          <g transform={`translate(${w / 2} ${h / 2}) rotate(${rot})`}>
            {Array.from({ length: bladeCount }, (_, i) => {
              const a0 = i * base;
              const a1 = a0 + base - gap;
              return (
                <path key={i}
                  d={`M0 0 L${R * Math.cos(rad(a0))} ${R * Math.sin(rad(a0))} L${R * Math.cos(rad(a1))} ${R * Math.sin(rad(a1))} Z`}
                  fill={c.bg} stroke={c.inkMuted} strokeWidth={2} />
              );
            })}
            <circle r={14 + 26 * flash} fill="none" stroke={c.accent} strokeWidth={4} />
            {closed === 1 && <circle r={80 * flash} fill={c.highlight} opacity={0.5} />}
          </g>
        )}
      </g>
    </svg>
  );
}

export default Preview;
