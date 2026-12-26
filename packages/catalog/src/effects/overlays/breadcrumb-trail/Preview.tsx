import React from "react";
import { clamp, easeInCubic, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { fit } from "../../talking-head/type-layout";
import type { Params } from "./schema";

export function Preview({ timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const viewport = getViewport(aspectRatio);
  const scale = Math.min(viewport.width, viewport.height) / 720;
  const w = viewport.width / scale;
  const h = viewport.height / scale;
  const c = palette.tokens;
  const { enterProgress: enter, exitProgress: exit } = resolvePhaseProgress(timeMs, durationMs, timing);
  const exitEase = easeInCubic(exit);
  const { path } = params;
  const n = path.length;
  const pad = 40;
  const y0 = h / 2;
  let cursor = 0;
  const sep = 36;
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewport.viewBox} width="100%" height="100%"
      className={className} fontFamily="Arial, sans-serif" fill={c.inkPrimary}>
      <rect width="100%" height="100%" fill={c.bg} />
      <g transform={`scale(${scale})`}>
        <g transform={`translate(${-24 * exitEase} 0)`} opacity={easeOutCubic(enter) * (1 - exitEase)}>
          {path.map((seg, i) => {
            const reveal = easeOutCubic(clamp(enter * 2.4 - i / Math.max(1, n - 1)));
            const isLast = i === n - 1;
            const width = fit(seg, w - pad * 2, 30) * 1.6 + 20;
            const x = cursor;
            cursor += width + sep;
            return (
              <g key={i} opacity={reveal}>
                <rect x={x} y={y0 - 34} width={width} height={68} rx={14}
                  fill={isLast ? c.accent : c.surfaceAlt} stroke={isLast ? c.accent : c.stroke} strokeWidth={2} />
                <text x={x + width / 2} y={y0} textAnchor="middle" dominantBaseline="middle"
                  fontSize={fit(seg, width - 16, 26)} fontWeight={isLast ? 800 : 500}
                  fill={isLast ? c.bg : c.inkPrimary}>{seg}</text>
                {!isLast && <text x={x + width + sep / 2 - 4} y={y0} textAnchor="middle" dominantBaseline="middle"
                  fontSize={24} fill={c.inkMuted}>›</text>}
              </g>
            );
          })}
        </g>
      </g>
    </svg>
  );
}

export default Preview;
