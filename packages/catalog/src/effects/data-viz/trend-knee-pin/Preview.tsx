import React from "react";
import { resolvePhaseProgress, easeOutCubic, clamp } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import type { Params } from "./schema";

export function Preview({ timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const { width: w, height: h, viewBox } = getViewport(aspectRatio);
  const c = palette.tokens;
  const unit = Math.min(w, h) / 100;
  const { enterProgress: enter, exitProgress: exit } =
    resolvePhaseProgress(timeMs, durationMs, timing);
  const { points = [], note, focusIndex } = params;
  const valid = points.length > 0 && points.every(p => Number.isFinite(p.value));
  const last = points.length - 1;
  const focus = clamp(focusIndex, 0, Math.max(0,last));
  const low = valid ? Math.min(...points.map(p => p.value)) : 0;
  const high = valid ? Math.max(...points.map(p => p.value)) : 0;
  // Normalize before subtraction so even opposite finite extremes stay finite.
  const scale = Math.max(Math.abs(low), Math.abs(high)) || 1;
  const x = (i: number) => last > 0 ? w*(0.1 + 0.8*i/last) : w/2;
  const y = (v: number) => high === low ? h/2 :
    h*(0.7 - 0.4*(v/scale-low/scale)/(high/scale-low/scale));
  const reveal = easeOutCubic(clamp(enter/0.8))*Math.max(last,0);
  const path = points.slice(0,Math.floor(reveal)+1).map((p,i) => [x(i),y(p.value)]);
  const a = points[Math.floor(reveal)];
  const b = points[Math.ceil(reveal)];
  if (a && b && a !== b) {
    path.push([x(reveal),y(a.value)+(y(b.value)-y(a.value))*(reveal%1)]);
  }
  const crossing = last > 0 ? 0.8*(1-Math.cbrt(1-focus/last)) : 0;
  const pin = easeOutCubic(clamp((enter-crossing)/0.2))*(1-clamp(exit*2)**2);
  const px = x(focus);
  const py = y(points[focus]?.value ?? low);
  const caption = clamp(px,w*0.32,w*0.68);
  const event = points[focus];
  const end = points[last];
  const eventText = event ? event.label + "  /  " + event.value : "";
  const endText = end ? end.label + "  /  " + end.value : "";
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} fill={c.inkPrimary}>
      <rect width={w} height={h} fill={c.bg} />
      {!valid ? <text x={w/2} y={h/2} textAnchor="middle" fontSize={4*unit}>No data</text> : (
        <g opacity={1-clamp(exit*2-1)**2}>
          <rect x={w*0.05} y={h*0.05} width={w*0.9} height={h*0.9} rx={3*unit} fill={c.surface} stroke={c.stroke} />
          {[0.3,0.4,0.5,0.6,0.7].map(row => (
            <path key={row} d={`M${w*0.1} ${h*row}h${w*0.8}`} stroke={c.stroke} strokeDasharray="6 7" />
          ))}
          <polyline points={path.map(p => p.join(",")).join(" ")} stroke={c.accent} fill="none"
            strokeWidth={unit*0.75} strokeLinejoin="round" />
          {points.map((p,i) => i <= reveal && (
            <circle key={i} cx={x(i)} cy={y(p.value)} r={unit*0.7} fill={c.accent} />
          ))}
          <g opacity={pin} textAnchor="middle">
            <path d={`M${px} ${py}V${py+(h*0.245-py)*pin}H${px+(caption-px)*pin}`}
              stroke={c.inkMuted} strokeWidth={3} strokeDasharray="7 5" fill="none" />
            <circle cx={px} cy={py} r={unit*1.45} fill={c.surface} stroke={c.accent} strokeWidth={unit*0.65} />
            <text x={caption} y={h*0.145} fontSize={Math.min(4*unit,w*0.52/Math.max(1,note.length))}>{note}</text>
            <text x={caption} y={h*0.215} fill={c.inkSecondary} fontSize={Math.min(3.3*unit,w*0.52/Math.max(1,eventText.length))}>{eventText}</text>
          </g>
          <text x={w*0.9} y={h*0.865} textAnchor="end" opacity={clamp((enter-0.8)*5)}
            fontSize={Math.min(5*unit,w*0.8/Math.max(1,endText.length))}>{endText}</text>
        </g>
      )}
    </svg>
  );
}

export default Preview;
