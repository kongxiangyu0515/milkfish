import React from "react";
import { clamp, easeInOutCubic, resolvePhaseProgress } from "@milkfish/schema";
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
  const { seam } = parsed.success ? parsed.data : defaultParams;
  const incoming = rawProgress >= .5;
  const closed = clamp(easeInOutCubic(enter) - easeInOutCubic(exit));
  const doorW = w * seam / 100;
  const flash = 1 - Math.abs(2 * hold - 1);
  const rightX = w - doorW * closed;
  const leftX = -doorW * (1 - closed);
  const door = (x: number, fill: string, edge: string, handleX: number) => (
    <g>
      <rect x={x} y={0} width={doorW + 1} height={h + 1} fill={fill}/>
      <rect x={handleX} y={0} width={9} height={h} fill={edge}/>
      <rect x={handleX - 34} y={h * .45} width={22} height={h * .1} rx={11} fill={edge} opacity={.5}/>
    </g>
  );
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} textAnchor="middle" fill={c.inkPrimary}>
      <rect width={width} height={height} fill={c.bg}/>
      <g transform={`scale(${scale})`}>
        <Scene w={w} h={h} tokens={c} incoming={incoming} label={incoming ? "SCENE B" : "SCENE A"}/>
        {closed > 0 && <g>
          {door(leftX, c.surfaceAlt, c.accent, leftX + doorW - 9)}
          {door(rightX, c.surface, c.accentAlt, rightX)}
          <g opacity={clamp((closed - .96) / .04)}>
            <rect x={w * seam / 100 - 3} y={0} width={6} height={h} fill={c.highlight} opacity={.4 + .6 * flash}/>
          </g>
        </g>}
      </g>
    </svg>
  );
}

export default Preview;