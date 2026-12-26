import React from "react";
import { clamp, easeInCubic, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { fit } from "../../talking-head/type-layout";
import { paramsSchema, defaultParams, type Params } from "./schema";

export function Preview({ locale, timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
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
  const { title, value, unit } = parsed.data;

  const cx = w / 2, cy = h * .53;
  const R = Math.min(w, tall ? h * .2 : h * .28);
  const ringW = R * .13;
  const sweep = easeOutCubic(clamp((hold - .02) / .72));
  const shown = Math.round(value * sweep);
  const angle = -90 + 360 * (value / 100) * sweep;
  const fade = 1 - easeInCubic(exit);
  const titleSize = fit(title, w * .6, Math.min(h * .08, 54));
  const numberSize = R * .58;
  const ticks = 30;

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={700} textAnchor="middle" fill={c.inkPrimary}>
      <rect width={width} height={height} fill={c.bg}/>
      <g transform={`scale(${scale})`} opacity={fade}>
        <text x={cx} y={cy - R * 1.42} fontSize={titleSize} fill={c.inkSecondary}
          opacity={clamp(enter * 1.8)}>{title}</text>
        <g opacity={clamp(enter * 2)}>
          <circle cx={cx} cy={cy} r={R} fill="none" stroke={c.surfaceAlt} strokeWidth={ringW}/>
          <circle cx={cx} cy={cy} r={R} fill="none" stroke={c.accent} strokeWidth={ringW} pathLength={1000}
            strokeDasharray={`${1000 * (value / 100) * sweep} 1000`} strokeLinecap="round"
            transform={`rotate(-90 ${cx} ${cy})`}/>
          <circle cx={cx} cy={cy} r={R + ringW * .9} fill="none" stroke={c.stroke} strokeWidth={1.5}
            opacity={.4}/>
          {Array.from({ length: ticks }, (_, i) => {
            const tickAngle = (Math.PI * 2 * i) / ticks - Math.PI / 2;
            const filled = (i / ticks) * 100 <= value * sweep;
            const inner = R + ringW * 1.1, outer = R + ringW * (filled ? 1.5 : 1.28);
            return <line key={i} x1={cx + Math.cos(tickAngle) * inner} y1={cy + Math.sin(tickAngle) * inner}
              x2={cx + Math.cos(tickAngle) * outer} y2={cy + Math.sin(tickAngle) * outer}
              stroke={filled ? c.accent : c.stroke} strokeWidth={2} strokeLinecap="round"
              opacity={filled ? .9 : .45}/>;
          })}
        </g>
        <text x={cx} y={cy + numberSize * .34} fontSize={numberSize} fill={c.inkPrimary}
          fontWeight={900} opacity={clamp((hold - .02) / .2)}>{shown}</text>
        <text x={cx} y={cy + numberSize * .78} fontSize={numberSize * .34} fill={c.inkMuted}
          opacity={clamp((hold - .1) / .3)}>{unit}</text>
        {sweep > .01 && <g transform={`translate(${cx + Math.cos(angle * Math.PI / 180) * R} ${cy + Math.sin(angle * Math.PI / 180) * R})`}>
          <circle r={ringW * .62} fill={c.bg} stroke={c.accent} strokeWidth={ringW * .3}/>
          <circle r={ringW * .2} fill={c.highlight}/>
        </g>}
        <g opacity={clamp((hold - .5) / .4)}>
          <rect x={cx - R * .5} y={cy + R * 1.44} width={R * .34} height={3} fill={c.accent}/>
          <text x={cx + R * .34} y={cy + R * 1.53} fontSize={Math.min(h * .045, 32)} fill={c.inkMuted}
            textAnchor="start">{locale === "en" ? "Target" : "目标"} {value}{unit}</text>
        </g>
      </g>
    </svg>
  );
}

export default Preview;