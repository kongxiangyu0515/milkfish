import React from "react";
import { resolvePhaseProgress, easeInOutCubic, clamp } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { Scene } from "../Scene";
import { paramsSchema, defaultParams, type Params } from "./schema";

export function Preview({ timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const { width, height, viewBox, isPortrait: tall } = getViewport(aspectRatio);
  const scale = Math.min(width, height) / 1000;
  const w = width / scale, h = height / scale;
  const c = palette.tokens;
  const { enterProgress: enter, holdProgress: hold, exitProgress: exit, rawProgress } =
    resolvePhaseProgress(timeMs, durationMs, timing);
  const parsed = paramsSchema.safeParse(params);
  const incoming = rawProgress >= .5;

  const { direction } = parsed.success ? parsed.data : defaultParams;
  const reverse = direction === "bottom-right";
  const columns = tall ? 3 : 4, rows = tall ? 4 : 3;
  const tileW = w/columns, tileH = h/rows;
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} textAnchor="middle" fill={c.inkPrimary}>
      <rect width={width} height={height} fill={c.bg}/>
      <g transform={`scale(${scale})`}>
        <Scene w={w} h={h} tokens={c} incoming={incoming} label={incoming ? "SCENE B" : "SCENE A"}/>
        {Array.from({length: columns*rows}, (_,i) => {
          const col = i%columns, row = Math.floor(i/columns);
          const diagonal = reverse ? columns+rows-2-col-row : col+row;
          const local = (t: number) => easeInOutCubic(clamp((t-.11*diagonal)/.45));
          const closed = local(enter) - local(exit);
          if (closed === 0) return null;
          const flash = 4*closed*(1-closed);
          const x = (col+.5)*tileW, y = (row+.5)*tileH;
          return <g key={i} transform={`translate(${x} ${y}) scale(${closed})`} opacity={closed}>
            {/* Overscan the backing to seal fractional pixel seams at the cut. */}
            <rect x={-tileW/2-2} y={-tileH/2-2} width={tileW+4} height={tileH+4} fill={c.stroke}/>
            <rect x={-tileW/2+3} y={-tileH/2+3} width={tileW-6} height={tileH-6}
              fill={(row+col)%2 ? c.surface : c.surfaceAlt}/>
            <path transform={reverse ? "scale(-1)" : undefined}
              d={`M${-tileW/2+10} ${tileH/2-10}h${tileW-20}v${20-tileH}`}
              fill="none" stroke={c.accent} strokeWidth={14} opacity={flash}/>
            <path d="M-14 0h28M0 -14v28" stroke={c.inkMuted} strokeWidth={3} opacity={.4+.6*hold*(1-hold)}/>
          </g>;
        })}
      </g>
    </svg>
  );
}

export default Preview;
