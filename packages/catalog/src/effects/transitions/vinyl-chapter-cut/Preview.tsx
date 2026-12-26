import React from "react";
import { easeInOutCubic, resolvePhaseProgress } from "@milkfish/schema";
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
  const { sceneALabel, sceneBLabel, chapterNumber } = input.success ? input.data : defaultParams;
  const incoming = rawProgress >= 0.5;
  const closed = easeInOutCubic(enter) - easeInOutCubic(exit);
  const flash = 1 - Math.abs(2 * hold - 1);
  const spin = rawProgress * 720;
  const R = Math.hypot(w, h) / 2 + 20;
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} textAnchor="middle" fill={c.inkPrimary}>
      <rect width={width} height={height} fill={c.bg} />
      <g transform={`scale(${scale})`}>
        <Scene w={w} h={h} tokens={c} incoming={incoming} label={incoming ? sceneBLabel : sceneALabel} />
        {closed > 0 && (
          <g transform={`translate(${w / 2} ${h / 2}) scale(${closed})`}>
            <g transform={`rotate(${spin})`}>
              <circle r={R} fill={c.inkPrimary} />
              {[0.92, 0.8, 0.68, 0.56, 0.44].map(f => (
                <circle key={f} r={R * f} fill="none" stroke={c.surface} strokeWidth={3} opacity={0.2} />
              ))}
              <circle cx={R * 0.86} cy={0} r={12} fill={c.highlight} />
              <circle cx={-R * 0.72} cy={0} r={8} fill={c.accentAlt} />
            </g>
            <circle r={R * 0.3} fill={c.accent} />
            <circle r={R * 0.05} fill={c.surface} />
            <text y={-R * 0.04} fontSize={R * 0.06} fontWeight={700} fill={c.surface}>CHAPTER</text>
            <text y={R * 0.15} fontSize={R * 0.2} fontWeight={900} fill={c.surface}>{String(chapterNumber)}</text>
            {flash > 0 && <circle r={R * 0.02 + 60 * flash} fill="none" stroke={c.highlight} strokeWidth={6} opacity={flash} />}
          </g>
        )}
      </g>
    </svg>
  );
}

export default Preview;
