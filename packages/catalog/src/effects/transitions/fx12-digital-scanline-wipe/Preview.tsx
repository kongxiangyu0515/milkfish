import React, { useId } from "react";
import { clamp, easeInOutCubic, easeOutCubic, resolvePhaseProgress, staggerProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { Scene } from "../Scene";
import { paramsSchema, type Params } from "./schema";

export function Preview({ timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  // useId stays above the early return so the hook order never changes.
  const uid = "fx12sw" + useId().replace(/[^a-zA-Z0-9]/g, "");
  const { width, height, viewBox } = getViewport(aspectRatio);
  const scale = Math.min(width, height) / 1000;
  const w = width / scale, h = height / scale;
  const c = palette.tokens;
  const phase = resolvePhaseProgress(timeMs, durationMs, timing);
  const parsed = paramsSchema.safeParse(params);
  const lines = parsed.success ? parsed.data.lines : 9;
  const p = phase.rawProgress;
  const bandH = h / lines;
  const scanY = h * easeInOutCubic(clamp(p));
  const flash = clamp(1 - Math.abs(p - .5) * 6);
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} textAnchor="middle" fill={c.inkPrimary}>
      <defs>
        {Array.from({ length: lines }, (_, i) => {
          const local = easeOutCubic(clamp(staggerProgress(p, i, lines, .62)));
          return <clipPath key={"clip-" + i} id={uid + "b" + i}>
            <rect x={0} y={i * bandH} width={w} height={Math.max(0.01, bandH * local)}/>
          </clipPath>;
        })}
      </defs>
      <rect width="100%" height="100%" fill={c.bg}/>
      <g transform={`scale(${scale})`}>
        <Scene w={w} h={h} tokens={c} incoming={false} label="SCENE A"/>
        {Array.from({ length: lines }, (_, i) => (
          <g key={"band-" + i} clipPath={"url(#" + uid + "b" + i + ")"}>
            <Scene w={w} h={h} tokens={c} incoming label="SCENE B"/>
          </g>
        ))}
        <rect x={0} y={Math.max(0, scanY - 46)} width={w} height={46} fill={c.accent}
          opacity={.18 * (1 - clamp((p - .9) / .1))}/>
        <rect x={0} y={scanY - 4} width={w} height={8} fill={c.highlight} opacity={1 - clamp((p - .94) / .06)}/>
        <rect x={0} y={scanY - 16} width={w} height={1.6} fill={c.accent} opacity={.85 * (1 - clamp((p - .94) / .06))}/>
        {Array.from({ length: lines }, (_, i) => {
          const y = i * bandH;
          const on = y < scanY;
          return <rect key={"tick-" + i} x={i % 2 ? w * .08 : w * .62} y={y + bandH * .32}
            width={w * (i % 2 ? .3 : .24)} height={3} rx={1.5} fill={on ? c.accent : c.stroke}
            opacity={(on ? .7 : .35) * (1 - clamp((p - .86) / .1))}/>;
        })}
        {flash > 0 && <rect width={w} height={h} fill={c.surface} opacity={flash * .35}/>}
      </g>
    </svg>
  );
}

export default Preview;