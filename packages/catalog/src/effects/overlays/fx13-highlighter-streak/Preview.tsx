import React from "react";
import { clamp, easeInCubic, easeOutCubic, resolvePhaseProgress, staggerProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { em, fit, wrap } from "../../talking-head/type-layout";
import { paramsSchema, defaultParams, type Params } from "./schema";

export function Preview({ timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const { width, height, viewBox, isPortrait: tall } = getViewport(aspectRatio);
  const scale = Math.min(width, height) / 1000;
  const w = width / scale, h = height / scale;
  const c = palette.tokens;
  const { enterProgress: enter, holdProgress: hold, exitProgress: exit } =
    resolvePhaseProgress(timeMs, durationMs, timing);
  const parsed = paramsSchema.safeParse(params);
  if (!parsed.success) return <svg viewBox={viewBox} className={className}>
    <rect width={width} height={height} fill={c.bg}/>
    <text x={width / 2} y={height / 2} textAnchor="middle" fontSize={32} fill={c.inkPrimary}>No data</text>
  </svg>;
  const { text, note } = parsed.data;

  const size = fit(text, w * .68, Math.min(tall ? h * .1 : h * .145, 112));
  const lines = wrap(text, (w * .68) / size).slice(0, 3);
  const lineH = size * 1.5;
  const firstY = h / 2 - ((lines.length - 1) * lineH) / 2;
  const fade = 1 - easeInCubic(exit);
  const noteIn = easeOutCubic(clamp((hold - .28) / .34));

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={800} textAnchor="middle" fill={c.inkPrimary}>
      <rect width={width} height={height} fill={c.bg}/>
      <g transform={`scale(${scale})`} opacity={fade}>
        {lines.map((line, i) => {
          const p = staggerProgress(enter, i, lines.length, .34);
          const drawn = easeOutCubic(p);
          const bandW = (em(line) * size + size * .64) * drawn;
          const bandX = w / 2 - (em(line) * size) / 2 - size * .32;
          const wobble = 1 + .05 * Math.sin(drawn * Math.PI);
          const y = firstY + i * lineH;
          return <g key={i}>
            <g transform={`skewX(-7)`}>
              <rect x={bandX} y={y - size * .74} width={bandW} height={size * 1.06 * wobble}
                rx={size * .26} fill={c.accentSoft} opacity={.95}/>
              <rect x={bandX} y={y - size * .74} width={bandW} height={size * .34 * wobble}
                rx={size * .18} fill={c.accent} opacity={.4}/>
            </g>
            <text x={w / 2} y={y} fontSize={size} fill={c.inkPrimary} opacity={clamp(p * 3)}>{line}</text>
            {drawn > .01 && drawn < .995 && <g transform={`translate(${bandX + bandW} ${y - size * .2})`}>
              <circle r={size * .17} fill={c.accent}/>
              <circle r={size * .07} fill={c.bg}/>
            </g>}
          </g>;
        })}
        <g opacity={noteIn}>
          <text x={w / 2} y={firstY + lines.length * lineH + size * .32} fontSize={Math.min(size * .38, 44)}
            fill={c.inkSecondary} letterSpacing={2}>{note}</text>
          <rect x={w / 2 - w * .09 * noteIn} y={firstY + lines.length * lineH + size * .58} width={w * .18 * noteIn}
            height={4} fill={c.accent}/>
        </g>
        <g opacity={clamp(enter * 2) * .6} stroke={c.stroke} strokeWidth={2} fill="none">
          <path d={`M${w * .12} ${h * .16}h${w * .06}M${w * .12} ${h * .16}v${h * .05}`}/>
          <path d={`M${w * .88} ${h * .84}h${-w * .06}M${w * .88} ${h * .84}v${-h * .05}`}/>
        </g>
      </g>
    </svg>
  );
}

export default Preview;