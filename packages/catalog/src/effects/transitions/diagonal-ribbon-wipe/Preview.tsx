import React from "react";
import { lerp, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { Scene } from "../Scene";
import { paramsSchema, defaultParams, type Params } from "./schema";

export function Preview({ timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const { width, height, viewBox } = getViewport(aspectRatio);
  const c = palette.tokens;
  const { enterProgress: enter, holdProgress: hold, exitProgress: exit, rawProgress } =
    resolvePhaseProgress(timeMs,durationMs,timing);
  const parsed = paramsSchema.safeParse(params);
  const { direction, angle } = parsed.success ? parsed.data : defaultParams;
  const incoming = rawProgress >= .5;
  const size = Math.min(width,height);
  const skew = (height+4)*Math.tan(angle*Math.PI/180);
  // Keep both slanted edges outside the viewport for the entire hold.
  const travel = width+skew+8;
  const drift = size*.1;
  const length = travel+drift;
  const front = -4 + travel*enter**2 + drift*hold + travel*exit*(2-exit);
  const back = front-length;
  function band(left: number, right: number) {
    return `${left},-2 ${right},-2 ${right-skew},${height+2} ${left-skew},${height+2}`;
  }
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} fill={c.inkPrimary}>
      <Scene w={width} h={height} tokens={c} incoming={incoming} label={incoming ? "SCENE B" : "SCENE A"}/>
      <g transform={direction === "right-to-left" ? `translate(${width} 0) scale(-1 1)` : undefined}>
        <polygon points={band(back,front)} fill={c.surface}/>
        <polygon points={band(front-size*.18,front)} fill={c.accent}/>
        <polygon points={band(back,back+size*.28)} fill={c.inkPrimary}/>
      </g>
    </svg>
  );
}

export default Preview;
