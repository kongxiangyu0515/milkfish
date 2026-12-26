import { Scene } from "../Scene";
import React from "react";
import { resolvePhaseProgress, easeInCubic, easeOutBack, clamp } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import type { Params } from "./schema";

export function Preview({ timeMs, durationMs, timing, palette, params, aspectRatio, className }: EffectPreviewProps<Params>) {
  const { width: w, height: h, viewBox } = getViewport(aspectRatio);
  const c = palette.tokens;
  const { enterProgress: enter, exitProgress: exit, holdProgress: bridge } = resolvePhaseProgress(timeMs, durationMs, timing);
  const { sceneALabel, sceneBLabel, direction, intensity } = params;
  const incoming = enter >= 1;
  const push = easeInCubic(enter);
  const snap = easeOutBack(exit, 1.1);
  const offset = incoming ? snap - 1 : push;
  const dx = direction === "left" ? -w : direction === "right" ? w : 0;
  const dy = direction === "up" ? -h : 0;
  const scale = incoming ? 1 + 0.36*intensity*offset : 1 + 0.55*intensity*push;
  const strength = push * (1-exit);
  const radius = Math.min(w,h);
  const start = radius * (0.48 - 0.25*strength + 0.06*bridge);
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fill={c.inkPrimary} fontWeight={600}>
      <rect width={w} height={h} fill={c.bg} />
      <g transform={`translate(${w/2} ${h/2})`}>
        <g opacity={incoming ? clamp(exit*4) : 1-push}
          transform={`translate(${dx*offset} ${dy*offset}) scale(${scale}) translate(${-w/2} ${-h/2})`}>
          <Scene w={w} h={h} tokens={c} incoming={incoming} label={incoming ? sceneBLabel : sceneALabel} />
        </g>
        <g opacity={strength} fill="none" stroke={c.accent} strokeWidth={4}>
          {Array.from({length:24},(_,i) => (
            <path key={i} transform={`rotate(${i*15})`}
              d={`M${start + i%3*24} 0h${radius*intensity*(i%2 ? 0.23 : 0.44)}`}
              stroke={i%2 ? c.inkMuted : c.accent} strokeWidth={i%2 ? 2 : 5} />
          ))}
          <circle r={radius*0.085} strokeDasharray="12 6" />
          <path d="M-40 0h80M0 -40v80" />
        </g>
      </g>
    </svg>
  );
}

export default Preview;
