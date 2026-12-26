import React from "react";
import { clamp, easeInCubic, easeOutCubic, resolvePhaseProgress, staggerProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { fit, wrap } from "../../talking-head/type-layout";
import { paramsSchema, defaultParams, type Params } from "./schema";

export function Preview({ locale, timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const { width, height, viewBox, isPortrait: tall, isSquare } = getViewport(aspectRatio);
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
  const { quote, author } = parsed.data;

  const frameW = tall ? w * .84 : isSquare ? w * .78 : w * .66;
  const size = fit(quote, frameW - (tall ? w * .1 : w * .12), Math.min(tall ? h * .05 : h * .075, 62));
  const lines = wrap(quote, (frameW - size * 2.6) / size).slice(0, 4);
  const lineH = size * 1.62;
  const authorSize = size * .6;
  const frameH = lineH * lines.length + authorSize * 3.4;
  const x = (w - frameW) / 2, y = (h - frameH) / 2;
  const breathe = 1 + .016 * Math.sin(hold * Math.PI * 2.8);
  const frameIn = easeOutCubic(enter);
  const fade = 1 - easeInCubic(exit);
  const strokeW = 2 + 4 * (1 - frameIn);
  const padX = size * 1.3;

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} textAnchor="middle" fill={c.inkPrimary}>
      <rect width={width} height={height} fill={c.bg}/>
      <g transform={`scale(${scale})`} opacity={fade}>
        <circle cx={w / 2} cy={h / 2} r={Math.max(frameW, frameH) * .58 * breathe} fill={c.accentSoft}
          opacity={.16 * frameIn}/>
        <g transform={`translate(${w / 2} ${h / 2}) scale(${breathe}) translate(${-w / 2} ${-h / 2})`}>
          <rect x={x} y={y} width={frameW} height={frameH} rx={Math.min(frameW, frameH) * .09} fill={c.surface}
            stroke={c.stroke} strokeWidth={strokeW} opacity={frameIn}/>
          <rect x={x + frameW * .5 * (1 - frameIn)} y={y} width={frameW * frameIn} height={2.5}
            fill={c.accent} opacity={frameIn}/>
          <text x={x + padX * .4} y={y + size * 1.9} fontSize={size * 2.4} fill={c.accent}
            textAnchor="start" opacity={.22 * frameIn}>“</text>
          {lines.map((line, i) => {
            const p = staggerProgress(clamp((enter - .25) / .75), i, Math.max(2, lines.length), .45);
            return <text key={i} x={w / 2} y={y + size * 1.9 + lineH * i}
              fontSize={size} fill={c.inkPrimary} opacity={clamp(p * 2.4)}
              transform={`translate(0 ${(1 - easeOutCubic(p)) * 14})`}>{line}</text>;
          })}
          <g opacity={clamp((hold - .2) / .3) * fade}>
            <rect x={w / 2 - size * .9} y={y + frameH - authorSize * 2} width={size * 1.8} height={2}
              fill={c.stroke} opacity={.8}/>
            <text x={w / 2} y={y + frameH - authorSize * .82} fontSize={authorSize} fill={c.inkSecondary}>
              {author}</text>
          </g>
          <g stroke={c.accent} strokeWidth={3} fill="none" opacity={frameIn * .9}>
            <path d={`M${x + 22} ${y + 26}v-16h16`}/>
            <path d={`M${x + frameW - 22} ${y + 26}v-16h-16`}/>
            <path d={`M${x + 22} ${y + frameH - 26}v16h16`}/>
            <path d={`M${x + frameW - 22} ${y + frameH - 26}v16h-16`}/>
          </g>
        </g>
        <text x={w / 2} y={y + frameH + Math.min(46, h * .05)} fontSize={Math.min(28, h * .026)}
          letterSpacing={5} fill={c.inkMuted} opacity={clamp((hold - .35) / .3)}>{locale === "en" ? "QUOTE" : "引 语 停 留"}</text>
      </g>
    </svg>
  );
}

export default Preview;