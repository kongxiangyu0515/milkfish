import React from "react";
import { clamp, easeInCubic, easeOutBack, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { em, fit } from "../../talking-head/type-layout";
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
  const { stamp, byline } = parsed.data;

  const textSize = fit(stamp, (tall ? w : w * .6) * .5, Math.min(h * .11, 104));
  const textW = em(stamp) * textSize;
  const stampW = textW + textSize * 2.1;
  const stampH = textSize * 2.1;
  const cx = w / 2, cy = h * .46;
  const p = easeOutBack(enter);
  const slamScale = 1.6 - .6 * p;
  const rot = -8 + 5 * p;
  const fade = clamp(enter * 4) * (1 - easeInCubic(exit));
  const ringP = clamp((enter - .04) / .5);
  const ringR = textSize * (2.2 + 4.2 * easeOutCubic(ringP));
  const bylineIn = easeOutCubic(clamp((hold - .02) / .26));
  const bylineW = Math.max(em(byline) * textSize * .62 + textSize * 1.2, stampW * .78);

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={900} textAnchor="middle" fill={c.inkPrimary}>
      <rect width={width} height={height} fill={c.bg}/>
      <g transform={`scale(${scale})`}>
        <g opacity={(1 - ringP) * .55} fill="none" stroke={c.accent} strokeWidth={3}>
          <rect x={cx - ringR} y={cy - ringR * .62} width={ringR * 2} height={ringR * 1.24} rx={ringR * .18}
            transform={`rotate(${rot} ${cx} ${cy})`}/>
        </g>
        <g opacity={fade} transform={`translate(${cx} ${cy}) rotate(${rot}) scale(${slamScale})`}>
          <rect x={-stampW / 2} y={-stampH / 2} width={stampW} height={stampH} rx={stampH * .18}
            fill={c.accentSoft} stroke={c.accent} strokeWidth={textSize * .13}/>
          <rect x={-stampW / 2 + textSize * .26} y={-stampH / 2 + textSize * .26}
            width={stampW - textSize * .52} height={stampH - textSize * .52} rx={stampH * .12}
            fill="none" stroke={c.accent} strokeWidth={textSize * .05} opacity={.7}/>
          <text y={textSize * .36} fontSize={textSize} fill={c.accent}>{stamp}</text>
        </g>
        <g opacity={bylineIn * (1 - easeInCubic(exit))} transform={`translate(0 ${(1 - bylineIn) * 46})`}>
          <rect x={cx - bylineW / 2} y={cy + stampH * .62} width={bylineW} height={textSize * .82}
            fill={c.surface} stroke={c.stroke} strokeWidth={2}/>
          <rect x={cx - bylineW / 2} y={cy + stampH * .62} width={textSize * .16} height={textSize * .82}
            fill={c.accent}/>
          <text x={cx} y={cy + stampH * .62 + textSize * .54} fontSize={textSize * .46}
            fill={c.inkSecondary} fontWeight={700}>{byline}</text>
        </g>
        <g opacity={clamp((hold - .35) / .35) * (1 - easeInCubic(exit)) * .5} stroke={c.stroke} strokeWidth={2}
          fill="none">
          <path d={`M${cx - stampW * .9} ${cy - stampH * .9}h${stampW * .5}M${cx - stampW * .9} ${cy - stampH * .9}v${stampH * .35}`}/>
          <path d={`M${cx + stampW * .9} ${cy + stampH * 1.7}h${-stampW * .5}M${cx + stampW * .9} ${cy + stampH * 1.7}v${-stampH * .35}`}/>
        </g>
      </g>
    </svg>
  );
}

export default Preview;