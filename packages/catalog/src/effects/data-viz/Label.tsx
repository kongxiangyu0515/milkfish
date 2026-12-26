import React from "react";

// Reserve one em per code point. Measurements must also work during server rendering.
export function Label({ x, y, width, size = 34, children, numeric = false }: {
  x: number; y: number; width: number; size?: number; children: string; numeric?: boolean;
}) {
  const chars = Array.from(children);
  const capacity = Math.max(1, Math.floor(width / size));
  const wrap = !numeric && chars.length > capacity;
  const lines = wrap ? [chars.slice(0,capacity).join(""), chars.length > capacity*2
    ? chars.slice(capacity,capacity*2-1).join("") + "…" : chars.slice(capacity).join("")] : [children];
  const fontSize = numeric ? Math.min(size,width/Math.max(1,chars.length)) : size;
  return <text textAnchor="middle" fontSize={fontSize}>
    {lines.map((line,i) => <tspan key={i} x={x} y={y + fontSize*(0.34 + (wrap ? (i-0.5)*1.12 : 0))}>{line}</tspan>)}
  </text>;
}
