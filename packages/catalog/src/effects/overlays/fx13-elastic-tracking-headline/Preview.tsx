import React from "react";
import { clamp, easeInCubic, easeOutBack, easeOutCubic, resolvePhaseProgress, staggerProgress } from "@milkfish/schema";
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
  const { title, kicker } = parsed.data;

  const chars = Array.from(title);
  const size = fit(title, w * .78, Math.min(tall ? h * .13 : h * .21, 168));
  // Tracking snaps open with a back-ease overshoot, then settles to a light spread.
  const track = size * (-.14 + .2 * easeOutBack(enter)) * (1 - .7 * easeInCubic(exit));
  const widths = chars.map(char => em(char) * size);
  const total = widths.reduce((sum, width) => sum + width, 0) + track * Math.max(0, chars.length - 1);
  const centerY = h / 2;
  const rule = easeOutCubic(clamp((hold - .1) / .45));
  const groupFade = 1 - easeInCubic(exit);
  let cursor = w / 2 - total / 2;

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={800} textAnchor="middle" fill={c.inkPrimary}>
      <rect width={width} height={height} fill={c.bg}/>
      <g transform={`scale(${scale})`} opacity={groupFade}>
        <text x={w / 2} y={centerY - size * 1.32} fontSize={Math.min(size * .3, 44)} fontWeight={600}
          letterSpacing={Math.min(size * .3, 44) * .34} fill={c.inkMuted}
          opacity={easeOutCubic(clamp(enter * 1.6))}>{kicker}</text>
        <g transform={`translate(${0} ${(1 - easeOutCubic(enter)) * size * .18})`}>
          {chars.map((char, i) => {
            const x = cursor + widths[i]! / 2;
            cursor += widths[i]! + track;
            const p = staggerProgress(enter, i, chars.length, .62);
            return <text key={i} x={x} y={centerY} fontSize={size} fill={c.inkPrimary}
              opacity={clamp(p * 2.6)}>{char}</text>;
          })}
        </g>
        <g opacity={rule}>
          <rect x={w / 2 - w * .18 * rule} y={centerY + size * .86} width={w * .36 * rule} height={3}
            fill={c.stroke} opacity={.65}/>
          <rect x={w / 2 - 52 * rule} y={centerY + size * .86 - 5} width={104 * rule} height={12} rx={6}
            fill={c.accent}/>
        </g>
        <g opacity={clamp((hold - .3) / .3) * groupFade} fill="none" stroke={c.accent} strokeWidth={3}>
          <path d={`M${w / 2 - total / 2 - 46} ${centerY - size * .62}h-26v${size * .62}`}/>
          <path d={`M${w / 2 + total / 2 + 46} ${centerY - size * .62}h26v${size * .62}`}/>
        </g>
      </g>
    </svg>
  );
}

export default Preview;