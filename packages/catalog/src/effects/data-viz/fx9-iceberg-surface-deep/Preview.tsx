import React from "react";
import { clamp, easeOutCubic, lerp, resolvePhaseProgress, staggerProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { fit } from "../../talking-head/type-layout";
import { paramsSchema, type Params } from "./schema";

export function Preview({ locale, timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const { width, height, viewBox } = getViewport(aspectRatio);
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
  const { title, tip, depth } = parsed.data;
  const cx = w / 2, water = h * .42;
  const tipH = h * .15, bodyH = h * .38;
  const tipHalf = w * .11, bodyTop = w * .24, bodyFloor = w * .1;
  const n = depth.length;
  const spread = easeOutCubic(clamp((hold - .04) / .35));
  const bodyP = easeOutCubic(clamp((hold - .12) / .3));
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} textAnchor="middle" fill={c.inkPrimary}>
      <rect width={width} height={height} fill={c.bg}/>
      <g transform={`scale(${scale})`} opacity={easeOutCubic(enter) * (1 - exit ** 2)}>
        <rect x={w * .06} y={h * .06} width={w * .88} height={h * .88} rx={32} fill={c.surface} stroke={c.stroke}/>
        <text x={w / 2} y={h * .13} fontSize={40} fontWeight={700}>{title}</text>
        <g opacity={bodyP}>
          <path d={`M${cx - bodyTop} ${water} L${cx - bodyFloor} ${water + bodyH} L${cx + bodyFloor} ${water + bodyH} L${cx + bodyTop} ${water}Z`}
            fill={c.surfaceAlt} stroke={c.stroke} strokeWidth={4}
            transform={`translate(0 ${bodyH * .45 * (1 - bodyP)})`}/>
        </g>
        <path d={`M${cx} ${water - tipH} L${cx - tipHalf} ${water} L${cx + tipHalf} ${water}Z`}
          fill={c.accentSoft} stroke={c.accent} strokeWidth={4}/>
        <g transform={`translate(0 ${water})`} opacity={spread}>
          <line x1={cx - lerp(tipHalf, w * .42, spread)} y1={0} x2={cx + lerp(tipHalf, w * .42, spread)} y2={0}
            stroke={c.inkMuted} strokeWidth={4} strokeDasharray="12 10"/>
          {[0, 1, 2].map(i => <circle key={i} cx={cx + (i - 1) * w * .28} cy={0} r={6} fill={c.highlight}/>)}
        </g>
        <text x={cx} y={water - tipH - 40} fontSize={fit(tip, w * .52, 34)} fill={c.inkPrimary}
          opacity={clamp(enter * 2)}>{tip}</text>
        <text x={cx - w * .34} y={water - 22} fontSize={24} fill={c.inkMuted} opacity={spread}>{locale === "en" ? "Surface" : "表象"}</text>
        <text x={cx + w * .34} y={water + 44} fontSize={24} fill={c.inkMuted} opacity={bodyP}>{locale === "en" ? "Underlying" : "底层"}</text>
        {depth.map((cause, i) => {
          const p = staggerProgress(hold, i, n, .5);
          const down = n === 1 ? .35 : .18 + .62 * (i / (n - 1));
          const y = water + bodyH * down + (1 - easeOutCubic(p)) * 30;
          const half = lerp(bodyTop, bodyFloor, down) * .9;
          return <g key={cause} opacity={clamp(p * 3)}>
            <circle cx={cx - half + 16} cy={y} r={8} fill={c.accent}/>
            <text x={cx + 10} y={y + 9} fontSize={fit(cause, half * 1.4, 28)} fill={c.inkSecondary}>{cause}</text>
          </g>;
        })}
      </g>
    </svg>
  );
}

export default Preview;