import React, { useId } from "react";
import { clamp, easeInCubic, easeOutCubic, easeOutExpo, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { em } from "../../talking-head/type-layout";
import { paramsSchema, defaultParams, type Params } from "./schema";

export function Preview({ timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  // useId stays above the early return so the hook order never changes.
  const uid = "ch" + useId().replace(/[^a-zA-Z0-9]/g, "");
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
  const { number, label } = parsed.data;

  const numeralSize = Math.min(tall ? h * .24 : h * .46, w * .42);
  const numeralY = h * .42;
  const enterY = (1 - easeOutExpo(enter)) * -h * .22;
  const fade = 1 - easeInCubic(exit);
  const shrink = 1 - .06 * easeInCubic(exit);
  const fillP = easeOutCubic(clamp((hold - .02) / .34));
  const clipId = `chapter-fill-${uid}`;
  const labelSize = Math.min(tall ? h * .05 : h * .095, 72);
  const labelW = em(label) * labelSize + labelSize * 1.5;
  const slide = easeOutCubic(clamp((hold - .16) / .38));
  const numeralTop = numeralY - numeralSize * .8;
  const numeralH = numeralSize * 1.04;
  const labelY = numeralY + numeralSize * .62;

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={900} textAnchor="middle" fill={c.inkPrimary}>
      <defs>
        <clipPath id={clipId}>
          <rect x={0} y={numeralTop + numeralH * (1 - fillP)} width={w} height={numeralH * fillP + 2}/>
        </clipPath>
      </defs>
      <rect width={width} height={height} fill={c.bg}/>
      <g transform={`scale(${scale})`} opacity={clamp(enter * 3) * fade}>
        <g transform={`translate(${w / 2} ${numeralY}) scale(${shrink}) translate(${-w / 2} ${-numeralY})`}>
          <g transform={`translate(0 ${enterY})`}>
            <text x={w / 2} y={numeralY + numeralSize * .3} fontSize={numeralSize} fill="none"
              stroke={c.stroke} strokeWidth={5} opacity={.85}>{number}</text>
            <g clipPath={`url(#${clipId})`}>
              <text x={w / 2} y={numeralY + numeralSize * .3} fontSize={numeralSize} fill={c.accent} opacity={.9}>{number}</text>
            </g>
            <text x={w / 2} y={numeralY + numeralSize * .3} fontSize={numeralSize} fill="none"
              stroke={c.accent} strokeWidth={numeralSize * .012} opacity={.9}>{number}</text>
          </g>
          <g transform={`translate(${w / 2 + (1 - slide) * w * .3} ${labelY})`} opacity={slide}>
            <rect x={-labelW / 2} y={-labelSize * .82} width={labelW} height={labelSize * 1.64} fill={c.surface}
              stroke={c.stroke} strokeWidth={2}/>
            <rect x={-labelW / 2} y={-labelSize * .82} width={labelSize * .22} height={labelSize * 1.64}
              fill={c.accent}/>
            <text x={labelSize * .11} y={labelSize * .33} fontSize={labelSize} fill={c.inkPrimary}
              fontWeight={800}>{label}</text>
          </g>
        </g>
        <g opacity={clamp((hold - .4) / .4) * fade} stroke={c.stroke} strokeWidth={2} fill="none">
          <path d={`M${w * .1} ${h * .2}v${h * .2}M${w * .1} ${h * .2}h${w * .06}`}/>
          <path d={`M${w * .9} ${h * .8}v${-h * .2}M${w * .9} ${h * .8}h${-w * .06}`}/>
        </g>
        <g opacity={clamp((hold - .5) / .4) * fade}>
          <rect x={w / 2 - w * .2} y={h * .88} width={w * .4} height={3} fill={c.inkMuted} opacity={.5}/>
          <rect x={w / 2 - 30} y={h * .88 - 4} width={60} height={11} rx={5} fill={c.accent}/>
        </g>
      </g>
    </svg>
  );
}

export default Preview;