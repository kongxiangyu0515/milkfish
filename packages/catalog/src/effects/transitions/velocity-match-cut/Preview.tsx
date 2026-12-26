import React from "react";
import { resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import type { Params } from "./schema";

export function Preview({ timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const { width: w, height: h, viewBox } = getViewport(aspectRatio);
  const c = palette.tokens;
  const unit = Math.min(w, h) / 100;
  const { enterProgress: enter, exitProgress: exit, holdProgress: hold, rawProgress } =
    resolvePhaseProgress(timeMs, durationMs, timing);
  const incoming = rawProgress >= 0.5;
  const sign = params.direction === "left-to-right" ? 1 : -1;
  const progress = 0.2 + 0.25*enter**2 + 0.1*hold + 0.25*(1-(1-exit)**2);
  const x = w*(0.5 + sign*(progress-0.5));
  const y = h*params.anchorY;
  const tone = incoming ? c.accentAlt : c.accent;
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} fill={c.inkPrimary}>
      <rect width={w} height={h} fill={c.bg} />
      <rect width={w} height={h} fill={incoming ? c.surfaceAlt : c.surface} />
      <g stroke={c.stroke} fill="none" strokeWidth={2}>
        <rect x={w*0.05} y={h*0.05} width={w*0.9} height={h*0.9} rx={3*unit} />
        {Array.from({length:9},(_,i) => (
          <path key={i} d={`M${w*(i+1)/10} ${h*0.18}v${h*0.64}`} strokeDasharray="4 10" />
        ))}
        <path d={`M${w*0.05} ${y}h${w*0.9}`} />
      </g>
      <text x={w*0.09} y={params.anchorY < 0.5 ? h*0.88 : h*0.15} fontSize={5*unit}>
        {incoming ? "SCENE B" : "SCENE A"}
      </text>
      <g data-subject="" transform={`translate(${x} ${y}) scale(${sign*unit} ${unit})`}>
        <circle r={14} stroke={tone} strokeWidth={0.4} fill={c.surface} />
        <circle cy={-4} r={4} fill={tone} />
        <path d="M-8 8Q-8 -5 8 4L11 1L12 3L8 7L6 6V8Z" fill={tone} />
        <path d="M-17 -5h-2M-16 0h-4M-17 5h-2" stroke={tone} strokeWidth={0.6} />
      </g>
    </svg>
  );
}

export default Preview;
