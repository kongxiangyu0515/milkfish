import React, { useId } from "react";
import { clamp, easeInCubic, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { fit } from "../../talking-head/type-layout";
import { paramsSchema, defaultParams, type Params } from "./schema";

export function Preview({ timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  // useId stays above the early return so the hook order never changes.
  const uid = "n" + useId().replace(/[^a-zA-Z0-9]/g, "");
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
  const { title, tagline } = parsed.data;

  const size = fit(title, w * .7, Math.min(tall ? h * .15 : h * .26, 200));
  const centerY = h / 2;
  // Tube power ramps in over a stuttering absolute-sine envelope, then steadies.
  const noise = Math.abs(Math.sin(enter * 41.3) * Math.sin(enter * 17.7 + .7)) ** .7;
  const steady = easeOutCubic(clamp((enter - .55) / .45));
  const flicker = clamp(.16 + .84 * noise) * (1 - steady) + steady;
  const brightness = flicker * (1 - .88 * easeInCubic(exit));
  const glowId = `neon-glow-${uid}`;
  const tubeW = size * .045;
  const rule = easeOutCubic(clamp((hold - .1) / .45));
  const buzz = Math.sin(hold * 44) * 1.1 * (1 - easeOutCubic(clamp(hold * 6)));

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={800} textAnchor="middle" fill={c.inkPrimary}>
      <defs>
        <filter id={glowId} x="-35%" y="-35%" width="170%" height="170%">
          <feGaussianBlur stdDeviation={size * .085}/>
        </filter>
      </defs>
      <rect width={width} height={height} fill={c.bg}/>
      <g transform={`scale(${scale}) translate(${buzz} 0)`}>
        <g opacity={brightness * .9} filter={`url(#${glowId})`} fill="none" stroke={c.accent}
          strokeWidth={tubeW * 1.7}>
          <text x={w / 2} y={centerY + size * .3} fontSize={size}>{title}</text>
          <path d={`M${w / 2 - w * .18} ${centerY + size * 1.02}h${w * .36 * rule}`} strokeLinecap="round"/>
        </g>
        <g fill="none" stroke={c.accent} strokeWidth={tubeW} opacity={brightness}>
          <text x={w / 2} y={centerY + size * .3} fontSize={size} strokeLinejoin="round">{title}</text>
          <path d={`M${w / 2 - w * .18} ${centerY + size * 1.02}h${w * .36 * rule}`} strokeLinecap="round"/>
        </g>
        <text x={w / 2} y={centerY + size * .3} fontSize={size} fill={c.bg} opacity={brightness * .92}>{title}</text>
        <g opacity={clamp((hold - .2) / .35) * brightness}>
          <text x={w / 2} y={centerY + size * 1.28} fontSize={Math.min(size * .26, 40)} fill={c.inkSecondary}
            letterSpacing={Math.min(size * .26, 40) * .3}>{tagline}</text>
        </g>
        <g fill={c.accent} opacity={brightness * .8}>
          <circle cx={w / 2 - w * .3} cy={centerY + size * .3 - size * .32} r={size * .035}/>
          <circle cx={w / 2 + w * .3} cy={centerY + size * .3 - size * .32} r={size * .035}/>
        </g>
        <g opacity={brightness * .55} fill="none" stroke={c.stroke} strokeWidth={2}>
          <path d={`M${w * .1} ${h * .12}h${w * .07}M${w * .1} ${h * .12}v${h * .05}`}/>
          <path d={`M${w * .9} ${h * .88}h${-w * .07}M${w * .9} ${h * .88}v${-h * .05}`}/>
        </g>
      </g>
    </svg>
  );
}

export default Preview;