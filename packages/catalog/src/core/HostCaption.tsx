import React from "react";
import type { PaletteSpec } from "@milkfish/schema";

/** A backed caption below the face, above the separate typography rail. */
export function HostCaption({ palette, title, detail, progress, viewBox, className }: {
  palette: PaletteSpec; title: string; detail?: string; progress: number; viewBox: string; className?: string;
}) {
  const t = palette.tokens;
  const [, , width, height] = viewBox.split(" ").map(Number);
  const w = width!, h = height!;
  const u = Math.min(w, h) / 900;
  const x = w * 0.067;
  const y = h * 0.66 + 35 * u * (1 - progress);
  return <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}>
    <g opacity={progress} transform={"translate(" + x + " " + y + ")"}>
      <rect width={w - 2 * x} height={(detail ? 162 : 112) * u} rx={18 * u} fill={t.surface} />
      <rect width={9 * u} height={112 * u} rx={4 * u} fill={t.accent} />
      {[title, detail].map((line, i) => line && <text key={i} x={w / 2 - x} y={(i ? 131 : 57) * u}
        fontSize={Math.min((i ? 34 : 58) * u, w * 0.77 / Array.from(line).length)} fontWeight={700}
        fill={i ? t.inkSecondary : t.inkPrimary} dominantBaseline="central" textAnchor="middle">{line}</text>)}
    </g>
  </svg>;
}
