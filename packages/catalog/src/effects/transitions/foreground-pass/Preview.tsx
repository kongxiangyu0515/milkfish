import React from "react";
import { resolvePhaseProgress, easeOutCubic } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import type { Params } from "./schema";
import { Scene } from "../Scene";

export function Preview({ timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const { width: w, height: h, viewBox } = getViewport(aspectRatio);
  const c = palette.tokens;
  const unit = Math.min(w, h) / 100;
  const { enterProgress: enter, exitProgress: exit, holdProgress: hold, rawProgress } =
    resolvePhaseProgress(timeMs, durationMs, timing);
  const incoming = rawProgress >= 0.5;
  const sign = params.direction === "left-to-right" ? 1 : -1;
  const drift = sign*w*0.03*(rawProgress-0.5);
  const tilt = Math.tan(params.edgeTilt*Math.PI/180);
  const pad = 2*unit;
  const skew = (h/2+pad)*tilt;
  // Each edge must clear both corners, even on tall frames with negative tilt.
  const half = w/2+Math.abs(skew)+pad;
  const travel = half+Math.abs(skew)+w/2+pad;
  const center = w/2 + sign*((easeOutCubic(enter)-1 + exit**2)*travel + (hold-0.5)*pad);
  const left = center-half;
  const right = center+half;
  const points = [
    [left-skew,-pad], [right-skew,-pad], [right+skew,h+pad], [left+skew,h+pad],
  ];
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} fill={c.inkPrimary}>
      <rect width={w} height={h} fill={c.bg} />
      <g transform={`translate(${drift-w*0.02} ${-h*0.02}) scale(1.04)`}>
        <Scene w={w} h={h} tokens={c} incoming={incoming} label={incoming ? "SCENE B" : "SCENE A"} />
      </g>
      <polygon points={points.map(pair => pair.join(",")).join(" ")}
        fill={c.surfaceAlt} stroke={c.stroke} strokeWidth={unit} />
      <g stroke={c.stroke} strokeWidth={unit*0.4} opacity={0.55}>
        {Array.from({length:15},(_,i) => {
          const mid = left + (i+1)*half/8;
          return <path key={i} d={`M${mid-skew} ${-pad}L${mid+skew} ${h+pad}`} />;
        })}
      </g>
    </svg>
  );
}

export default Preview;
