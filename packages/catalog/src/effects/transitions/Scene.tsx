import React from "react";
import type { PaletteTokens } from "@milkfish/schema";

type SceneProps = {
  w: number;
  h: number;
  tokens: PaletteTokens;
  incoming: boolean;
  label: string;
};

export function Scene({ w, h, tokens: c, incoming, label }: SceneProps) {
  const size = Math.min(w, h);
  const accent = incoming ? c.accentAlt : c.accent;
  return (
    <g>
      <rect width={w} height={h} fill={incoming ? c.surfaceAlt : c.surface} />
      <g stroke={c.stroke} strokeWidth={2} fill="none">
        <rect x={w*0.06} y={h*0.08} width={w*0.88} height={h*0.84} rx={24} />
        <path d={`M${w*0.06} ${h*0.21}h${w*0.88}`} />
        <g transform={incoming ? `translate(${w} 0) scale(-1 1)` : undefined}>
          <circle cx={w*0.76} cy={h*0.36} r={size*0.078} fill={accent} fillOpacity={0.24} />
          <path d={`M${w*0.06} ${h*0.8}L${w*0.32} ${h*0.55}L${w*0.56} ${h*0.8}L${w*0.73} ${h*0.66}L${w*0.94} ${h*0.8}`} />
        </g>
      </g>
      {[0,1,2].map(i => <circle key={i} cx={w*0.1+i*27} cy={h*0.145} r={7} fill={i ? c.stroke : accent} />)}
      <rect x={w*0.76} y={h*0.145-6} width={w*0.14} height={12} rx={6} fill={accent} />
      <text x={w/2} y={h*0.53} textAnchor="middle" fontSize={Math.min(size*0.13,w*0.8/Math.max(1,label.length))}>{label}</text>
    </g>
  );
}
