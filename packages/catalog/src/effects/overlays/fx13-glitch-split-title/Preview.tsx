import React, { useId } from "react";
import { clamp, easeInCubic, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { fit } from "../../talking-head/type-layout";
import { paramsSchema, defaultParams, type Params } from "./schema";

export function Preview({ timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  // useId stays above the early return so the hook order never changes.
  const uid = "g" + useId().replace(/[^a-zA-Z0-9]/g, "");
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
  const { title, intensity } = parsed.data;

  const size = fit(title, w * .72, Math.min(tall ? h * .14 : h * .24, 180));
  const centerY = h / 2 + size * .3;
  const bandCount = 7;
  const boxTop = centerY - size * .82;
  const boxH = size * 1.04;
  const bandH = boxH / bandCount;
  // Burst during the first third of the entrance, lock clean in the hold, then burst again on exit.
  const settle = easeOutCubic(clamp((enter - .45) / .55));
  const burst = (1 - settle) * (1 - enter * .05) + easeInCubic(exit);
  const micro = Math.abs(Math.sin(hold * Math.PI * 7)) ** 10 * .18 * Math.sin(hold * 46);
  const amp = (intensity === "hard" ? 62 : 28) * (burst + Math.abs(micro));
  const fade = clamp(enter * 3) * (1 - easeInCubic(exit));
  const clipBase = `glitch-clip-${uid}`;
  const bars = 14;

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={900} textAnchor="middle" fill={c.inkPrimary}>
      <defs>
        {Array.from({ length: bandCount }, (_, i) => (
          <clipPath key={i} id={`${clipBase}-${i}`}>
            <rect x={0} y={boxTop + i * bandH} width={w} height={bandH + 2.6}/>
          </clipPath>
        ))}
      </defs>
      <rect width={width} height={height} fill={c.bg}/>
      <g transform={`scale(${scale})`} opacity={fade}>
        {/* Faint scan bars behind the burst. */}
        {Array.from({ length: bars }, (_, i) => (
          <rect key={i} x={0} y={(h / bars) * i + 7} width={w} height={2} fill={c.stroke}
            opacity={.1 + .12 * burst}/>
        ))}
        {Array.from({ length: bandCount }, (_, i) => {
          const phase = i * 1.93 + hold * 31;
          // A permanent hairline offset keeps the bands readable as a glitch print, then the burst widens it.
          const dx = Math.sin(phase) * amp + (i % 2 ? 2.2 : -2.2);
          const ghost = Math.sin(phase * 1.7 + 1.2) * amp * .55;
          const showGhost = burst > .02 || Math.abs(micro) > .02;
          return <g key={i} clipPath={`url(#${clipBase}-${i})`}>
            {showGhost && <text x={w / 2 + dx + ghost} y={centerY} fontSize={size} fill={c.accentAlt}
              opacity={.85 * clamp(burst + Math.abs(micro) * 4)}>{title}</text>}
            {showGhost && <text x={w / 2 + dx - ghost} y={centerY} fontSize={size} fill={c.accent}
              opacity={.85 * clamp(burst + Math.abs(micro) * 4)}>{title}</text>}
            <text x={w / 2 + dx} y={centerY} fontSize={size} fill={c.inkPrimary}>{title}</text>
          </g>;
        })}
        <g opacity={clamp((hold - .3) / .4) * (1 - easeInCubic(exit))}>
          <rect x={w / 2 - w * .16} y={centerY + size * .52} width={w * .32} height={3} fill={c.stroke} opacity={.7}/>
          <rect x={w / 2 - 40} y={centerY + size * .52 - 4} width={80} height={11} rx={5.5} fill={c.accent}/>
          <path d={`M${w * .15} ${centerY - size * .55}v${size * 1.1}M${w * .85} ${centerY - size * .55}v${size * 1.1}`}
            stroke={c.stroke} strokeWidth={3} opacity={.6}/>
        </g>
      </g>
    </svg>
  );
}

export default Preview;