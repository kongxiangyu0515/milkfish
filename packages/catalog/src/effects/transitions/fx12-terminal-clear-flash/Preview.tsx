import React from "react";
import { clamp, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { Scene } from "../Scene";
import { paramsSchema, type Params } from "./schema";

export function Preview({ timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const { width, height, viewBox } = getViewport(aspectRatio);
  const scale = Math.min(width, height) / 1000;
  const w = width / scale, h = height / scale;
  const c = palette.tokens;
  const phase = resolvePhaseProgress(timeMs, durationMs, timing);
  const parsed = paramsSchema.safeParse(params);
  if (!parsed.success) return <svg viewBox={viewBox} className={className}>
    <rect width={width} height={height} fill={c.bg}/>
    <text x={width / 2} y={height / 2} textAnchor="middle" fontSize={32} fill={c.inkPrimary}>No data</text>
  </svg>;
  const { command, flashes } = parsed.data;
  const p = phase.rawProgress;
  const incoming = p >= .5;
  const chars = Array.from(command);
  const typed = Math.floor(chars.length * clamp((p - .05) / .24));
  const flashOn = p >= .4 && p < .62;
  const ft = clamp((p - .4) / .22);
  const pulse = flashOn ? Math.abs(Math.sin(ft * Math.PI * flashes)) : 0;
  const panelIn = easeOutCubic(clamp(p / .16));
  const panelOut = clamp((p - .38) / .08);
  const bars = easeOutCubic(clamp((p - .82) / .18));
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} textAnchor="middle" fill={c.inkPrimary}>
      <rect width="100%" height="100%" fill={c.bg}/>
      <g transform={`scale(${scale})`}>
        <Scene w={w} h={h} tokens={c} incoming={incoming} label={incoming ? "SCENE B" : "SCENE A"}/>
        {panelOut < 1 && <g opacity={panelIn * (1 - panelOut)}>
          <rect width={w} height={h} fill={c.bg} opacity={.62}/>
          <g transform={"translate(" + (w - w * .62) / 2 + " " + h * .34 + ")"}>
            <rect width={w * .62} height={h * .3} rx={18} fill={c.surface} stroke={c.stroke} strokeWidth={3}/>
            <rect width={w * .62} height={46} rx={18} fill={c.surfaceAlt}/>
            <circle cx={24} cy={23} r={6} fill={c.danger}/>
            <circle cx={46} cy={23} r={6} fill={c.highlight}/>
            <circle cx={68} cy={23} r={6} fill={c.success}/>
            <text x={w * .06} y={h * .3 * .5 + 30} fontSize={26} fill={c.accent} textAnchor="start">{">"}</text>
            <text x={w * .1} y={h * .3 * .5 + 30} fontSize={26} textAnchor="start">{chars.slice(0, typed).join("")}</text>
            <rect x={w * .1 + typed * 15} y={h * .3 * .5 + 8} width={12} height={26} rx={2}
              fill={c.accent} opacity={Math.sin(p * Math.PI * 12) > 0 ? 1 : 0}/>
          </g>
        </g>}
        {pulse > 0 && <rect width={w} height={h} fill={c.surface} opacity={.86 * pulse}/>}
        {pulse > .2 && <rect width={w} height={h} fill={c.highlight} opacity={.22 * pulse}/>}
        {bars > 0 && Array.from({ length: 5 }, (_, i) => (
          <rect key={"bar-" + i} x={0} y={h - (h * bars) * (i + 1) / 6} width={w} height={h * .035}
            fill={i % 2 ? c.accent : c.surfaceAlt}
            opacity={clamp(bars * 1.6) * (1 - clamp((p - .9) / .1)) * (i % 2 ? .8 : .55)}/>
        ))}
        <rect x={0} y={0} width={w} height={4} fill={c.accent}
          opacity={clamp((p - .9) * 8) * (1 - clamp((p - .96) / .04)) * .8}/>
      </g>
    </svg>
  );
}

export default Preview;