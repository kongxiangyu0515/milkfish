import React from "react";
import { easeInCubic, easeInOutCubic, easeOutBack, resolvePhaseProgress } from "@milkfish/schema";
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
  const { sceneALabel, sceneBLabel, direction, intensity } = input.success ? input.data : defaultParams;
  const incoming = rawProgress >= 0.5;
  const whip = easeInCubic(enter);
  const settle = easeOutBack(exit, 1.2);
  const blur = easeInOutCubic(enter) * (1 - easeInOutCubic(exit));
  const dir = direction === "left" ? -1 : 1;
  const reach = 1 + Math.max(0, intensity - 1) * 0.18;
  const offset = incoming ? -dir * w * reach * (1 - settle) : dir * w * reach * whip;
  const flash = 1 - Math.abs(2 * hold - 1);
  const speed = Math.min(2, intensity);
  const N = 14;
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} textAnchor="middle" fill={c.inkPrimary}>
      <rect width={width} height={height} fill={c.bg} />
      <g transform={`scale(${scale})`}>
        <g transform={`translate(${offset} 0)`}>
          <Scene w={w} h={h} tokens={c} incoming={incoming} label={incoming ? sceneBLabel : sceneALabel} />
        </g>
        {blur > 0 && (
          <g opacity={blur}>
            {Array.from({ length: N }, (_, i) => {
              const y = h * (i + 0.5) / N;
              const len = w * (0.28 + 0.5 * blur) * (0.6 + 0.4 * (i % 3) / 2) * speed;
              const x = -dir * (len / 2) + w / 2 + (i % 2 ? -0.2 : 0.2) * w * blur;
              return (
                <rect key={i} x={x - len / 2} y={y - 3} width={len} height={6} rx={3}
                  fill={i % 2 ? c.highlight : c.accent}
                  opacity={Math.min(0.9, (0.32 + 0.38 * (i % 3) / 2) * (0.55 + 0.45 * speed))} />
              );
            })}
          </g>
        )}
        {flash > 0 && <rect x={w / 2 - w * 0.06 * flash} y={0} width={w * 0.12 * flash} height={h} fill={c.highlight} opacity={0.6} />}
      </g>
    </svg>
  );
}

export default Preview;
