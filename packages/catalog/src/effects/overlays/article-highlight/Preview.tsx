import React from "react";
import { clamp, easeInCubic, easeOutCubic, easeInOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { fit } from "../../talking-head/type-layout";
import type { Params } from "./schema";

export function Preview({ timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const viewport = getViewport(aspectRatio);
  const scale = Math.min(viewport.width, viewport.height) / 720;
  const w = viewport.width / scale;
  const h = viewport.height / scale;
  const c = palette.tokens;
  const { enterProgress: enter, holdProgress: hold, exitProgress: exit } = resolvePhaseProgress(timeMs, durationMs, timing);
  const exitEase = easeInCubic(exit);
  const { heading, lines, accentIndex } = params;
  const idx = Math.max(0, Math.min(accentIndex, lines.length - 1));
  const width = Math.min(880, w * 0.88);
  const lineH = 104;
  const height = 156 + lines.length * lineH;
  const sweep = easeInOutCubic(clamp((hold - 0.18) / 0.6));
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewport.viewBox} width="100%" height="100%"
      className={className} fontFamily="Arial, sans-serif" fill={c.inkPrimary}>
      <rect width="100%" height="100%" fill={c.bg} />
      <g transform={`scale(${scale})`}>
        <g transform={`translate(${(w - width) / 2} ${(h - height) / 2 + 28 * exitEase})`}
          opacity={easeOutCubic(enter) * (1 - exitEase)}>
          <rect width={width} height={height} rx={26} fill={c.surface} stroke={c.stroke} strokeWidth={2} />
          <rect x={30} y={34} width={7} height={40} rx={3} fill={c.accent} />
          <text x={56} y={68} fontSize={fit(heading, width - 120, 30)} fill={c.inkSecondary} fontWeight={700}>{heading}</text>
          {lines.map((line, i) => {
            const rise = easeOutCubic(clamp(enter * 2 - i / Math.max(1, lines.length - 1)));
            const isAccent = i === idx;
            const barW = isAccent ? (width - 60) * sweep : 0;
            return (
              <g key={i} transform={`translate(30 ${124 + i * lineH + 22 * (1 - rise)})`} opacity={rise}>
                {isAccent && <rect x={0} y={-2} width={barW} height={lineH - 20} rx={12} fill={c.highlight} fillOpacity={0.28} />}
                <text x={24} y={40} fontSize={fit(line, width - 96, 34)} fontWeight={isAccent ? 800 : 500}
                  fill={isAccent ? c.inkPrimary : c.inkSecondary}>{line}</text>
                {isAccent && <path d={`M24 62 L${24 + (width - 108) * sweep} 62`} stroke={c.accent} strokeWidth={5}
                  strokeLinecap="round" />}
              </g>
            );
          })}
        </g>
      </g>
    </svg>
  );
}

export default Preview;
