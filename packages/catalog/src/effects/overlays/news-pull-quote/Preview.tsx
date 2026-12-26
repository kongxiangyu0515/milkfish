import React from "react";
import { clamp, easeInCubic, easeOutCubic, easeInOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { fit, wrap } from "../../talking-head/type-layout";
import type { Params } from "./schema";

export function Preview({ timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const viewport = getViewport(aspectRatio);
  const scale = Math.min(viewport.width, viewport.height) / 720;
  const w = viewport.width / scale;
  const h = viewport.height / scale;
  const c = palette.tokens;
  const { enterProgress: enter, holdProgress: hold, exitProgress: exit } = resolvePhaseProgress(timeMs, durationMs, timing);
  const exitEase = easeInCubic(exit);
  const { quote, attribution } = params;
  const width = Math.min(820, w * 0.86);
  const lines = wrap(quote, width / 34 * 1.0).slice(0, 3);
  const lineH = 96;
  const height = 150 + lines.length * lineH + 70;
  const underline = easeInOutCubic(clamp((hold - 0.16) / 0.55));
  const markW = (width - 140) * underline;
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewport.viewBox} width="100%" height="100%"
      className={className} fontFamily="Arial, sans-serif" fill={c.inkPrimary}>
      <rect width="100%" height="100%" fill={c.bg} />
      <g transform={`scale(${scale})`}>
        <g transform={`translate(${(w - width) / 2} ${(h - height) / 2 + 24 * exitEase})`}
          opacity={easeOutCubic(enter) * (1 - exitEase)}>
          <rect width={width} height={height} rx={26} fill={c.surface} stroke={c.stroke} strokeWidth={2} />
          <text x={40} y={104} fontSize={120} fill={c.accent} fontWeight={800} opacity={clamp(enter * 2.4)}>“</text>
          <g transform={`translate(140 ${96 + 20 * (1 - easeOutCubic(enter))})`}>
            {lines.map((line, i) => (
              <text key={i} x={0} y={i * lineH} fontSize={fit(line, width - 180, 42)} fontWeight={700}
                fill={c.inkPrimary}>{line}</text>
            ))}
            <rect x={-8} y={lines.length * lineH - 34} width={markW} height={30} rx={8} fill={c.highlight} fillOpacity={0.4} />
            <text x={0} y={lines.length * lineH + 56} fontSize={fit(attribution, width - 180, 26)} fill={c.inkSecondary}
              opacity={underline}>{attribution}</text>
          </g>
        </g>
      </g>
    </svg>
  );
}

export default Preview;
