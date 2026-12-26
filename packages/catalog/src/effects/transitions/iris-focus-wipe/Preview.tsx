import React from "react";
import { resolvePhaseProgress, easeInOutCubic } from "@milkfish/schema";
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
  const incoming = rawProgress >= .5;
  const closed = easeInOutCubic(enter) - easeInOutCubic(exit);
  const flash = 1 - Math.abs(2*hold - 1);
  const { anchorX, anchorY } = parsed.success ? parsed.data : defaultParams;
  const x = w*anchorX/100, y = h*anchorY/100;
  // Overscan by the corner radius so even a corner anchor opens fully.
  const r = 96*(1-closed);
  const a = Math.max(x,w-x)*(1-closed)+r, b = Math.max(y,h-y)*(1-closed)+r;
  const hole = closed === 1 ? "" :
    `M${x-a+r} ${y-b} H${x+a-r} q${r} 0 ${r} ${r} V${y+b-r} q0 ${r} -${r} ${r}
     H${x-a+r} q-${r} 0 -${r} -${r} V${y-b+r} q0 -${r} ${r} -${r}Z`;
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} textAnchor="middle" fill={c.inkPrimary}>
      <rect width={width} height={height} fill={c.bg}/>
      <g transform={`scale(${scale})`}>
        <Scene w={w} h={h} tokens={c} incoming={incoming} label={incoming ? "SCENE B" : "SCENE A"}/>
        {closed > 0 && <g>
          <path fillRule="evenodd" fill={c.bg} d={`M0 0H${w}V${h}H0Z${hole}`}/>
          {hole && <path d={hole} fill="none" stroke={c.accent} strokeWidth={5}/>}
          <g transform={`translate(${x} ${y})`} opacity={closed} fill="none" strokeWidth={4}>
            <circle r={52-16*flash} stroke={c.stroke}/>
            <path d="M-80 0h60M20 0h60M0 -80v60M0 20v60" stroke={c.accent}/>
            <circle r={6+6*flash} fill={c.highlight}/>
          </g>
        </g>}
      </g>
    </svg>
  );
}

export default Preview;
