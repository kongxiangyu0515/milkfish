import React from "react";
import { easeInOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { Scene } from "../Scene";
import { paramsSchema, defaultParams, type Params } from "./schema";

export function Preview({ timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const { width, height, viewBox, isPortrait } = getViewport(aspectRatio);
  const c = palette.tokens;
  const parsed = paramsSchema.safeParse(params);
  const { intensity } = parsed.success ? parsed.data : defaultParams;
  const { enterProgress, holdProgress: u, exitProgress, rawProgress } =
    resolvePhaseProgress(timeMs, durationMs, timing);
  const incoming = rawProgress >= .5;
  const close = easeInOutCubic(enterProgress), open = easeInOutCubic(exitProgress);
  const exposure = intensity*(4*u*(1-u))**2;

  // Work along the film strip in units of 1/1000 of the short edge.
  const scale = Math.min(width,height)/1000;
  const span = Math.max(width,height)/scale;
  const holes = Math.round(span/110);
  const pitch = span/holes;
  const bladeY = -1004+1002*(close+open);
  const gate = close-open;
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} fill={c.inkPrimary}>
      <Scene w={width} h={height} tokens={c} incoming={incoming} label={incoming ? "SCENE B" : "SCENE A"}/>
      {gate > 0 && <g transform={isPortrait ? `matrix(0 ${scale} ${scale} 0 0 0)` : `scale(${scale})`}>
        <rect x={-2} y={bladeY} width={span+4} height={1004} fill={c.bg}/>
        <path d={`M0 ${bladeY+8}h${span}M0 ${bladeY+996}h${span}`} stroke={c.accent} strokeWidth={12}/>
        <g data-exposure="" opacity={exposure}>
          <rect width={span} height={1000} fill={c.highlight} opacity={.72}/>
          {/* Nested, translucent bands keep the bloom portable to standalone SVG exports. */}
          {[0,1].map(side => (
            <g key={side} transform={side ? `translate(${span} 0) scale(-1 1)` : undefined}>
              {[1,.82,.66,.52,.4,.3,.21,.13].map(fraction =>
                <rect key={fraction} width={span*fraction*(side ? .34 : .6)*(.4+.6*exposure)}
                  height={1000} fill={side ? c.highlight : c.accent} opacity={.24}/>
              )}
            </g>
          ))}
        </g>
        <g opacity={gate}>
          {[0,1].map(side => (
            <g key={side} transform={side ? "translate(0 1000) scale(1 -1)" : undefined}>
              <rect width={span} height={76} fill={c.inkPrimary}/>
              {Array.from({length:holes}, (_,i) =>
                <rect key={i} x={(i+.5)*pitch-26} y={20} width={52} height={34} rx={7} fill={c.bg}/>
              )}
              <path d={`M36 162v-48h70M${span-36} 162v-48h-70M${span/2} 90v38`}
                fill="none" stroke={c.inkPrimary} strokeWidth={6}/>
              <rect x={span/2-24} y={68} width={48} height={8} fill={c.accent}/>
            </g>
          ))}
        </g>
      </g>}
    </svg>
  );
}

export default Preview;
