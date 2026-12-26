import React from "react";
import { clamp, easeInCubic, easeOutBack, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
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
  const { label, count } = parsed.data;

  const cx = w / 2, cy = h * .47;
  const R = Math.min(w, tall ? h * .22 : h * .3);
  const slot = hold * count;
  const beat = Math.floor(slot) % count;
  const local = slot - Math.floor(slot);
  const digit = String(count - beat);
  const pop = easeOutBack(clamp((enter - beat * .02) / .7));
  const numberScale = (.86 + .14 * pop) * (1 + .1 * (1 - easeOutCubic(local)));
  const pulse = easeOutCubic(local);
  const ringR = R * (1 + .34 * pulse);
  const fade = clamp(enter * 3) * (1 - easeInCubic(exit));
  const ticks = 24;

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={900} textAnchor="middle" fill={c.inkPrimary}>
      <rect width={width} height={height} fill={c.bg}/>
      <g transform={`scale(${scale})`} opacity={fade}>
        <circle cx={cx} cy={cy} r={R * (1 - .08 * easeInCubic(exit))} fill={c.surface} stroke={c.stroke}
          strokeWidth={2}/>
        <g opacity={.85}>
          {Array.from({ length: ticks }, (_, i) => {
            const angle = (Math.PI * 2 * i) / ticks - Math.PI / 2;
            const active = i <= (ticks - 1) * (1 - (beat + local) / count);
            const inner = R * .9, outer = R * (active ? .98 : .94);
            return <line key={i} x1={cx + Math.cos(angle) * inner} y1={cy + Math.sin(angle) * inner}
              x2={cx + Math.cos(angle) * outer} y2={cy + Math.sin(angle) * outer}
              stroke={active ? c.accent : c.stroke} strokeWidth={active ? 5 : 3} strokeLinecap="round"/>;
          })}
        </g>
        <circle cx={cx} cy={cy} r={R * .74} fill="none" stroke={c.surfaceAlt} strokeWidth={10}/>
        <circle cx={cx} cy={cy} r={R * .74} fill="none" stroke={c.accent} strokeWidth={10} pathLength={1000}
          strokeLinecap="round" strokeDasharray={`${1000 * (1 - (beat + local) / count)} 1000`}
          transform={`rotate(-90 ${cx} ${cy})`}/>
        <circle cx={cx} cy={cy} r={ringR} fill="none" stroke={c.accent} strokeWidth={3 * (1 - pulse)}
          opacity={(1 - pulse) * .8}/>
        <circle cx={cx} cy={cy} r={ringR * .78} fill="none" stroke={c.accentSoft} strokeWidth={2}
          opacity={(1 - pulse) * .6}/>
        <g transform={`translate(${cx} ${cy}) scale(${numberScale})`}>
          <text y={R * .32} fontSize={R * .96} fill={c.inkPrimary}>{digit}</text>
        </g>
        <g opacity={clamp((hold - .12) / .3)}>
          <text x={cx} y={cy + R * 1.42} fontSize={Math.min(tall ? h * .05 : h * .085, 66)} fill={c.inkSecondary}
            letterSpacing={Math.min(tall ? h * .05 : h * .085, 66) * .28}>{label}</text>
          <rect x={cx - R * .42} y={cy + R * 1.62} width={R * .84 * clamp((hold - .2) / .4)} height={3}
            fill={c.stroke} opacity={.7}/>
        </g>
        <g opacity={.5} fill="none" stroke={c.stroke} strokeWidth={2}>
          <path d={`M${w * .1} ${h * .14}h${w * .05}M${w * .1} ${h * .14}v${h * .04}`}/>
          <path d={`M${w * .9} ${h * .86}h${-w * .05}M${w * .9} ${h * .86}v${-h * .04}`}/>
        </g>
      </g>
    </svg>
  );
}

export default Preview;