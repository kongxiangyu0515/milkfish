import React from "react";
import { resolvePhaseProgress, easeOutCubic, clamp } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { paramsSchema, type Params } from "./schema";

export function Preview({ timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const { width: w, height: h, viewBox, isLandscape: wide } = getViewport(aspectRatio);
  const c = palette.tokens;
  const unit = Math.min(w, h) / 100;
  const { enterProgress: enter, exitProgress: exit } =
    resolvePhaseProgress(timeMs, durationMs, timing);
  const parsed = paramsSchema.safeParse(params);
  const valid = parsed.success;
  const weights = valid ? parsed.data.values.map(Number) : [];
  const peak = Math.max(...weights) || 1;
  const scaled = weights.map(v => v/peak);
  const total = scaled.reduce((a,b) => a+b,0);
  const { focusIndex, labels } = params;
  const cx = wide ? w*0.26 : w/2;
  const cy = wide ? h/2 : h*0.29;
  const radius = Math.min(unit*31,wide ? w*0.19 : h*0.21);
  const turn = Math.PI*2;
  const sweep = easeOutCubic(enter)*turn;
  const pull = easeOutCubic(clamp((enter-0.7)/0.3))*(1-clamp(exit*2)**2);
  const colors = [c.accentAlt,c.accentSoft,c.highlight,c.surfaceAlt];
  const slices = scaled.map((v,i) => {
    const start = scaled.slice(0,i).reduce((a,b) => a+b,0)/total*turn;
    const angle = v/total*turn;
    const middle = start+angle/2;
    const end = Math.min(start+angle,sweep);
    const distance = i === focusIndex && v > 0 ? pull*5*unit : 0;
    const x = cx+distance*Math.sin(middle);
    const y = cy-distance*Math.cos(middle);
    const point = (t: number) => `${x+radius*Math.sin(t)} ${y-radius*Math.cos(t)}`;
    const arc = (t: number) => `A${radius} ${radius} 0 0 1 ${point(t)}`;
    return {
      color: i === focusIndex ? c.accent : colors[i%colors.length],
      path: end > start ? `M${x} ${y}L${point(start)}${arc((start+end)/2)}${arc(end)}Z` : "",
      tip: point(middle),
      share: Number((100*v/total).toFixed(1)) + "%",
    };
  });
  const selected = slices[focusIndex];
  const left = wide ? w*0.56 : w*0.13;
  const right = wide ? w*0.92 : w*0.87;
  const top = wide ? h*0.25 : h*0.64;
  const spacing = Math.min(7*unit, (h*0.93-top-4*unit)/Math.max(1,slices.length));
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} fill={c.inkPrimary}>
      <rect width={w} height={h} fill={c.bg} />
      {!valid ? <text x={w/2} y={h/2} textAnchor="middle" fontSize={4*unit}>No data</text> : (
        <g opacity={1-clamp(exit*2-1)**2}>
          {slices.map(({path,color},i) => path && (
            <path key={i} d={path} fill={color} stroke={c.bg} strokeWidth={unit*0.5} />
          ))}
          {selected && (
            <g opacity={pull}>
              {weights[focusIndex] !== 0 && (
                <path d={`M${selected.tip} L${left-3*unit} ${top-2*unit} H${left-unit}`}
                  fill="none" stroke={c.inkPrimary} strokeWidth={2} />
              )}
              <text x={left} y={top} fontSize={7*unit}>{selected.share}</text>
            </g>
          )}
          {slices.map(({color,share},i) => (
            <g key={i} transform={`translate(${left} ${top+3*unit+(i+1)*spacing})`}
              opacity={easeOutCubic(enter)} fontSize={Math.min(spacing*0.66,3*unit)}>
              <circle cy={-spacing*0.2} r={Math.min(unit,spacing*0.3)} fill={color} />
              <text x={2*unit} fontSize={Math.min(spacing*0.66,3*unit,(right-left-15*unit)/labels[i]!.length)}>{labels[i]}</text>
              <text x={right-left} textAnchor="end" fill={c.inkSecondary}>{share}</text>
            </g>
          ))}
        </g>
      )}
    </svg>
  );
}

export default Preview;
