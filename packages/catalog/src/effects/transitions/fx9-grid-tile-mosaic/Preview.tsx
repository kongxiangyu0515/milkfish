import React from "react";
import { clamp, easeInOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { Scene } from "../Scene";
import { paramsSchema, defaultParams, type Params } from "./schema";

export function Preview({ timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const { width, height, viewBox, isPortrait: tall } = getViewport(aspectRatio);
  const scale = Math.min(width, height) / 1000;
  const w = width / scale, h = height / scale;
  const c = palette.tokens;
  const { enterProgress: enter, exitProgress: exit, rawProgress } =
    resolvePhaseProgress(timeMs, durationMs, timing);
  const parsed = paramsSchema.safeParse(params);
  const { order } = parsed.success ? parsed.data : defaultParams;
  const incoming = rawProgress >= .5;
  const columns = tall ? 3 : 4, rows = tall ? 5 : 3;
  const tileW = w / columns, tileH = h / rows;
  const span = order === "diagonal" ? columns + rows - 2 : columns * rows - 1;
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} textAnchor="middle" fill={c.inkPrimary}>
      <rect width={width} height={height} fill={c.bg}/>
      <g transform={`scale(${scale})`}>
        <Scene w={w} h={h} tokens={c} incoming={incoming} label={incoming ? "SCENE B" : "SCENE A"}/>
        {Array.from({ length: columns * rows }, (_, i) => {
          const col = i % columns, row = Math.floor(i / columns);
          const step = order === "diagonal" ? col + row : row * columns + col;
          const local = (t: number) => easeInOutCubic(clamp((t - .45 * step / Math.max(1, span)) / .5));
          const closed = clamp(local(enter) - local(exit));
          if (closed <= 0) return null;
          const x = (col + .5) * tileW, y = (row + .5) * tileH;
          const seam = 4 * closed * (1 - closed);
          return <g key={i} transform={`translate(${x} ${y})`}>
            {/* Overscan seals fractional pixel seams where four tiles meet. */}
            <g transform={`scale(1 ${Math.max(.001, closed)})`}>
              <rect x={-tileW / 2 - 1} y={-tileH / 2 - 1} width={tileW + 2} height={tileH + 2} fill={c.stroke}/>
              <rect x={-tileW / 2} y={-tileH / 2} width={tileW} height={tileH}
                fill={(row + col) % 2 ? c.surface : c.surfaceAlt}/>
              <circle cx={0} cy={0} r={Math.min(tileW, tileH) * .07} fill={c.inkMuted} opacity={.35}/>
            </g>
            <rect x={-tileW / 2} y={-3} width={tileW} height={6} fill={c.accent} opacity={clamp(seam)}/>
          </g>;
        })}
      </g>
    </svg>
  );
}

export default Preview;