import React from "react";
import type { PaletteSpec } from "@milkfish/schema";
import { fit, wrap } from "./type-layout";

export function label(value: string, x: number, y: number, width: number, size = 40) {
  const lines = wrap(value, width / size);
  if (lines.length > 2) lines[1] = lines[1] + "…";
  return <g>{lines.slice(0, 2).map((line, i) => (
    <text key={i} x={x} y={y + (lines.length > 1 ? i - 0.5 : 0) * size * 1.15}
      dominantBaseline="central" fontSize={fit(line, width, size)}>{line}</text>
  ))}</g>;
}

export function host(c: PaletteSpec["tokens"], x: number, bottom: number, width: number) {
  return (
    <g transform={`translate(${x} ${bottom}) scale(${width / 400})`} fill={c.surfaceAlt} stroke={c.stroke} strokeWidth={4}>
      <circle cy={-360} r={116} />
      <path d="M-198 -4 V-56 Q-198 -214 0 -214 T198 -56 V-4 Z" />
      <path d="M-48 -150 L0 -103 L48 -150" fill="none" stroke={c.inkMuted} />
    </g>
  );
}
