import React from "react";
import { resolvePhaseProgress, easeOutCubic, easeInCubic, staggerProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { paramsSchema, type Params } from "./schema";

export function Preview({ timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const { width: w, height: h, viewBox } = getViewport(aspectRatio);
  const c = palette.tokens;
  const { enterProgress: enter, exitProgress: exit } = resolvePhaseProgress(timeMs, durationMs, timing);
  const parsed = paramsSchema.safeParse(params);
  if (!parsed.success) return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}>
      <rect width={w} height={h} fill={c.bg} />
      <text x={w / 2} y={h / 2} textAnchor="middle" fontSize={32} fill={c.inkPrimary}>No data</text>
    </svg>
  );
  const { title, sentences } = parsed.data;
  const left = w * 0.08;
  const right = w * 0.92;
  const width = right - left;
  const top = h * 0.26;
  const lineH = (h * 0.6) / sentences.length;
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fill={c.inkPrimary} fontWeight={600}>
      <rect width={w} height={h} fill={c.bg} />
      <g opacity={1 - easeInCubic(exit)}>
        <text x={w / 2} y={h * 0.13} textAnchor="middle" fontSize={Math.min(44, w * 0.8 / Math.max(1, title.length))}>{title}</text>
        {sentences.map((s, i) => {
          const p = easeOutCubic(staggerProgress(enter, i, sentences.length, 0.55));
          const y = top + lineH * (i + 0.5);
          const color = i % 2 ? c.highlight : c.accentSoft;
          const fontSize = Math.min(30, width * 0.9 / Math.max(1, s.length));
          const textW = fontSize * 0.62 * s.length;
          return (
            <g key={i}>
              <rect x={left} y={y - fontSize * 0.45} width={Math.max(0, textW * p)} height={fontSize * 0.9} rx={4} fill={color} fillOpacity={0.6} />
              <text x={left} y={y + fontSize * 0.3} fontSize={fontSize} opacity={p}>{s}</text>
            </g>
          );
        })}
      </g>
    </svg>
  );
}

export default Preview;
