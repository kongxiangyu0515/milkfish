import React, { useId } from "react";
import { clamp, easeInOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { Scene } from "../Scene";
import { paramsSchema, defaultParams, type Params } from "./schema";

export function Preview({ locale, timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  // useId stays above the early return so the hook order never changes.
  const uid = "f" + useId().replace(/[^a-zA-Z0-9]/g, "");
  const { width, height, viewBox } = getViewport(aspectRatio);
  const scale = Math.min(width, height) / 1000;
  const w = width / scale, h = height / scale;
  const c = palette.tokens;
  const { enterProgress: enter, exitProgress: exit } =
    resolvePhaseProgress(timeMs, durationMs, timing);
  const parsed = paramsSchema.safeParse(params);
  const { frames } = parsed.success ? parsed.data : defaultParams;

  const roll = .5 * easeInOutCubic(enter) + .5 * easeInOutCubic(exit);
  const stripX = w * .06, stripW = w * .88;
  const rail = stripW * .064;
  const insetX = stripX + rail + 12;
  const insetW = stripW - 2 * (rail + 12);
  const holeH = h / 7;
  const seam = clamp(Math.sin(Math.PI * roll));
  const clipA = `film-frame-a-${uid}`;
  const clipB = `film-frame-b-${uid}`;
  const rows = Math.ceil((h * 3) / holeH) + 2;
  const framePlate = (groupClip: string, incoming: boolean, label: string, index: string) => (
    <g>
      <rect x={stripX} y={0} width={stripW} height={h} fill={c.surface}/>
      <g clipPath={`url(#${groupClip})`}>
        <Scene w={w} h={h} tokens={c} incoming={incoming} label={label}/>
      </g>
      <rect x={stripX} y={0} width={stripW} height={h} fill="none" stroke={c.inkMuted} strokeWidth={5}
        opacity={.6}/>
      <text x={insetX + 14} y={30} fontSize={18} textAnchor="start" fill={c.inkMuted}
        letterSpacing={2}>{index}</text>
    </g>
  );

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} textAnchor="middle" fill={c.inkPrimary}>
      <defs>
        <clipPath id={clipA}>
          <rect x={insetX} y={14} width={insetW} height={h - 28}/>
        </clipPath>
        <clipPath id={clipB}>
          <rect x={insetX} y={14} width={insetW} height={h - 28}/>
        </clipPath>
      </defs>
      <rect width={width} height={height} fill={c.bg}/>
      <g transform={`scale(${scale})`}>
        <g transform={`translate(0 ${-h * roll})`}>
          <rect x={stripX} y={-h} width={stripW} height={h * 3} fill={c.inkMuted} opacity={.3}/>
          <rect x={stripX} y={-h} width={rail} height={h * 3} fill={c.inkMuted} opacity={.55}/>
          <rect x={stripX + stripW - rail} y={-h} width={rail} height={h * 3} fill={c.inkMuted} opacity={.55}/>
          {Array.from({ length: rows }, (_, i) => {
            const y = -h + i * holeH + holeH * .2;
            return <g key={i} fill={c.bg} stroke={c.stroke} strokeWidth={2}>
              <rect x={stripX + rail * .2} y={y} width={rail * .6} height={holeH * .46} rx={holeH * .1}/>
              <rect x={stripX + stripW - rail * .8} y={y} width={rail * .6} height={holeH * .46}
                rx={holeH * .1}/>
            </g>;
          })}
          <g transform="translate(0 0)">{framePlate(clipA, false, (locale === "en" ? "Previous" : "前一镜"), (locale === "en" ? "01" : "零一"))}</g>
          <g transform={`translate(0 ${h})`}>{framePlate(clipB, true, (locale === "en" ? "Next" : "后一镜"), (locale === "en" ? "02" : "零二"))}</g>
          <rect x={stripX} y={h - 9} width={stripW} height={18} fill={c.inkMuted} opacity={.55}/>
          <rect x={stripX} y={h - 9} width={stripW} height={3} fill={c.accent} opacity={seam}/>
          <rect x={stripX} y={-h - 9} width={stripW} height={18} fill={c.inkMuted} opacity={.55}/>
        </g>
        <g opacity={.9}>
          {Array.from({ length: frames }, (_, i) => {
            const active = Math.round(roll * (frames - 1)) === i;
            const y = h * .22 + (h * .56 * i) / Math.max(1, frames - 1);
            return <g key={i}>
              <rect x={stripX * .32} y={y - 11} width={active ? 26 : 11} height={22} rx={6}
                fill={active ? c.accent : c.stroke} opacity={active ? 1 : .45}/>
            </g>;
          })}
        </g>
        <g opacity={seam * .85}>
          {[0, 1, 2].map(i => <rect key={i} x={w / 2 - 34 + i * 26} y={h - h * roll - 34} width={13} height={13}
            rx={3} fill={i === 1 ? c.highlight : c.accent}/>)}
        </g>
        <text x={w / 2} y={h - h * .035} fontSize={18} fill={c.inkMuted} opacity={.65} letterSpacing={4}>{locale === "en" ? "Film roll" : "胶片滚动"}</text>
      </g>
    </svg>
  );
}

export default Preview;