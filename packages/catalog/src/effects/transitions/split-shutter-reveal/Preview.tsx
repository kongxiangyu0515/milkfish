import React from "react";
import { resolvePhaseProgress, easeInOutCubic } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { Scene } from "../Scene";
import { paramsSchema, defaultParams, type Params } from "./schema";

export function Preview({ timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const { width, height, viewBox } = getViewport(aspectRatio);
  const scale = Math.min(width, height) / 1000;
  const w = width / scale, h = height / scale;
  const c = palette.tokens;
  const { enterProgress: enter, holdProgress: hold, exitProgress: exit, rawProgress } =
    resolvePhaseProgress(timeMs, durationMs, timing);
  const parsed = paramsSchema.safeParse(params);
  const incoming = rawProgress >= .5;
  const closed = easeInOutCubic(enter) - easeInOutCubic(exit);
  const flash = 1 - Math.abs(2*hold - 1);
  const { orientation } = parsed.success ? parsed.data : defaultParams;
  const vertical = orientation === "vertical";
  const length = vertical ? h : w, span = vertical ? w : h;
  // One unit of overlap prevents an antialiased gap at the cut.
  const depth = (length/2 + 1)*closed;
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} textAnchor="middle" fill={c.inkPrimary}>
      <rect width={width} height={height} fill={c.bg}/>
      <g transform={`scale(${scale})`}>
        <Scene w={w} h={h} tokens={c} incoming={incoming} label={incoming ? "SCENE B" : "SCENE A"}/>
        {closed > 0 && <g transform={vertical ? "matrix(0 1 1 0 0 0)" : undefined}>
          {[false,true].map(reverse => (
            <g key={String(reverse)} transform={reverse ? `translate(${length} 0) scale(-1 1)` : undefined}>
              <rect width={depth} height={span} fill={c.bg}/>
              <rect width={Math.max(0,depth-24)} height={span} fill={c.surfaceAlt}/>
              <path d={`M${depth-55} 0v${span}M${depth-75} ${span*.5}h40`} stroke={c.stroke} strokeWidth={3}/>
              <rect x={depth-7} width={7} height={span} fill={c.accent}/>
            </g>
          ))}
          {closed === 1 && <g>
            <path d={`M${length/2} 0v${span}`} stroke={c.inkPrimary} strokeWidth={2}/>
            <rect x={length/2-12*flash} y={span*(.5-.23*flash)} width={24*flash} height={span*.46*flash} fill={c.highlight}/>
          </g>}
        </g>}
      </g>
    </svg>
  );
}

export default Preview;
