import React, { useId } from "react";
import { clamp, easeInCubic, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { Scene } from "../Scene";
import { paramsSchema, defaultParams, type Params } from "./schema";

export function Preview({ locale, timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  // useId stays above the early return so the hook order never changes.
  const uid = "w" + useId().replace(/[^a-zA-Z0-9]/g, "");
  const { width, height, viewBox } = getViewport(aspectRatio);
  const scale = Math.min(width, height) / 1000;
  const w = width / scale, h = height / scale;
  const c = palette.tokens;
  const { enterProgress: enter, exitProgress: exit } =
    resolvePhaseProgress(timeMs, durationMs, timing);
  const parsed = paramsSchema.safeParse(params);
  const { direction } = parsed.success ? parsed.data : defaultParams;

  // Travel runs from 0 to 1: ease-in on the whip, ease-out as the next shot settles.
  const t = .5 * easeInCubic(enter) + .5 * easeOutCubic(exit);
  const horizontal = direction === "left" || direction === "right";
  const sign = direction === "left" || direction === "up" ? -1 : 1;
  const span = horizontal ? w : h;
  const outShift = sign * span * t;
  const inShift = -sign * span * (1 - t);
  const peak = enter < 1 ? Math.sin(Math.PI * enter) : Math.sin(Math.PI * exit);
  const blur = 22 * peak;
  const filterId = `whip-blur-${uid}`;
  const outTransform = horizontal ? `translate(${outShift} 0)` : `translate(0 ${outShift})`;
  const inTransform = horizontal ? `translate(${inShift} 0)` : `translate(0 ${inShift})`;
  const streaks = [0.18, 0.36, 0.5, 0.66, 0.84];

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} textAnchor="middle" fill={c.inkPrimary}>
      <defs>
        <filter id={filterId} x="-60%" y="-60%" width="220%" height="220%">
          <feGaussianBlur stdDeviation={horizontal ? `${blur} 0` : `0 ${blur}`}/>
        </filter>
      </defs>
      <rect width={width} height={height} fill={c.bg}/>
      <g transform={`scale(${scale})`}>
        <g transform={inTransform} filter={peak > .02 ? `url(#${filterId})` : undefined}>
          <Scene w={w} h={h} tokens={c} incoming label={locale === "en" ? "Next" : "后一镜"}/>
        </g>
        <g transform={outTransform} filter={peak > .02 ? `url(#${filterId})` : undefined}>
          <Scene w={w} h={h} tokens={c} incoming={false} label={locale === "en" ? "Previous" : "前一镜"}/>
        </g>
        <g opacity={clamp(peak * 1.5)}>
          {streaks.map((at, i) => horizontal
            ? <rect key={i} x={0} y={h * at} width={w} height={i % 2 ? 3 : 7} fill={i % 2 ? c.stroke : c.accent}
              opacity={.5 - i * .06} transform={`translate(${-sign * span * ((t * 1.4 + i * .17) % 1)} 0)`}/>
            : <rect key={i} x={w * at} y={0} width={i % 2 ? 3 : 7} height={h} fill={i % 2 ? c.stroke : c.accent}
              opacity={.5 - i * .06} transform={`translate(0 ${-sign * span * ((t * 1.4 + i * .17) % 1)})`}/>)}
        </g>
      </g>
    </svg>
  );
}

export default Preview;