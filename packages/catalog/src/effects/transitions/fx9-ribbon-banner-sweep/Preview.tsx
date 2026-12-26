import React from "react";
import { clamp, easeInCubic, lerp, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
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
  const parsed = paramsSchema.safeParse(params);
  const { direction, bands } = parsed.success ? parsed.data : defaultParams;
  const incoming = rawProgress >= .5;
  const n = Math.round(bands);
  const bandH = h / n;
  const bandLen = w * 1.35;
  const coverFront = w * 1.06;
  const endFront = w + bandLen;
  const tones = [c.accent, c.accentAlt, c.accentSoft, c.highlight, c.surfaceAlt, c.inkPrimary];
  const stagger = .09;
  const last = 1 - (n - 1) * stagger;
  const leadFlash = 1 - Math.abs(2 * hold - 1);
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} textAnchor="middle" fill={c.inkPrimary}>
      <rect width={width} height={height} fill={c.bg}/>
      <g transform={`scale(${scale})`}>
        <Scene w={w} h={h} tokens={c} incoming={incoming} label={incoming ? "SCENE B" : "SCENE A"}/>
        <g transform={direction === "right-to-left" ? `translate(${w} 0) scale(-1 1)` : undefined}>
          {Array.from({ length: n }, (_, i) => {
            const enterP = easeOutCubic(clamp((enter - i * stagger) / last));
            const exitP = clamp((exit - i * stagger * .4) / (1 - (n - 1) * stagger * .4));
            const front = enter < 1
              ? lerp(-bandLen, coverFront, enterP)
              : lerp(coverFront, endFront, easeInCubic(exitP));
            if (front < 0 || front - bandLen > w) return null;
            const y = i * bandH;
            return <g key={i}>
              <rect x={front - bandLen} y={y} width={bandLen} height={bandH + 1}
                fill={tones[i % tones.length]}/>
              <rect x={front - bandLen} y={y} width={bandLen} height={Math.max(2, bandH * .04)}
                fill={c.inkPrimary} opacity={.16}/>
              {i === 0 && <rect x={front - 10} y={y} width={10} height={bandH + 1} fill={c.highlight}
                opacity={.45 + .55 * leadFlash}/>}
            </g>;
          })}
        </g>
      </g>
    </svg>
  );
}

export default Preview;