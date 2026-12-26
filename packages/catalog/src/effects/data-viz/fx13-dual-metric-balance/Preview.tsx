import React from "react";
import { clamp, easeInCubic, easeInOutCubic, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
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
  const { leftLabel, leftValue, rightLabel, rightValue } = parsed.data;

  const cx = w / 2, beamY = tall ? h * .42 : h * .38;
  const L = tall ? w * .78 : w * .64;
  const half = L / 2;
  const delta = (rightValue - leftValue) / 100;
  const tilt = 14 * Math.PI / 180 * delta * easeInOutCubic(clamp((hold - .02) / .46));
  const deg = tilt * 180 / Math.PI;
  const grow = easeOutCubic(enter);
  const fade = 1 - easeInCubic(exit);
  const countP = easeOutCubic(clamp((hold - .06) / .5));
  const shownLeft = Math.round(leftValue * countP);
  const shownRight = Math.round(rightValue * countP);
  const panW = Math.min(L * .34, tall ? w * .34 : w * .2);
  const panH = panW * .26;
  const strLen = tall ? h * .12 : h * .17;
  const rightX = cx + Math.cos(tilt) * half, rightY = beamY + Math.sin(tilt) * half;
  const leftX = cx - Math.cos(tilt) * half, leftY = beamY - Math.sin(tilt) * half;
  const labelSize = Math.min(panW * .2, 40);
  const valueSize = Math.min(panW * .34, 72);

  const pan = (x: number, y: number, fill: string, label: string, value: number) => (
    <g transform={`translate(${x} ${y})`} opacity={clamp((enter - .2) / .5)}>
      <line x1={0} y1={0} x2={0} y2={strLen} stroke={c.inkMuted} strokeWidth={2.5} opacity={.7}/>
      <circle cx={0} cy={0} r={7} fill={c.inkMuted}/>
      <path d={`M${-panW / 2} ${strLen}h${panW}l${-panW * .1} ${panH}h${-panW * .8}z`}
        fill={fill} stroke={c.stroke} strokeWidth={2}/>
      <path d={`M${-panW * .38} ${strLen + panH * .12}h${panW * .76}`} stroke={c.stroke} strokeWidth={2}
        opacity={.5}/>
      <text y={strLen + panH * .68} fontSize={valueSize} fontWeight={900} fill={c.inkPrimary}>{value}</text>
      <text y={strLen + panH * 2} fontSize={labelSize} fill={c.inkSecondary}
        letterSpacing={1}>{label}</text>
    </g>
  );

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={700} textAnchor="middle" fill={c.inkPrimary}>
      <rect width={width} height={height} fill={c.bg}/>
      <g transform={`scale(${scale})`} opacity={fade}>
        <g opacity={clamp(enter * 2)} stroke={c.stroke} strokeWidth={3} fill="none">
          <path d={`M${cx} ${beamY}v${h * .3}`}/>
          <path d={`M${cx - w * .07} ${beamY + h * .3}h${w * .14}`} strokeWidth={6} strokeLinecap="round"/>
        </g>
        <g transform={`rotate(${deg} ${cx} ${beamY})`}>
          <rect x={cx - half * grow} y={beamY - 8} width={L * grow} height={16} rx={8} fill={c.surfaceAlt}
            stroke={c.stroke} strokeWidth={2}/>
          <circle cx={cx} cy={beamY} r={16} fill={c.accent}/>
        </g>
        <g transform={`rotate(${deg} ${cx} ${beamY})`} opacity={clamp((enter - .3) / .55)}>
          <circle cx={cx - half} cy={-14} r={9} fill={c.accentAlt}/>
          <circle cx={cx + half} cy={-14} r={9} fill={c.accent}/>
        </g>
        {pan(leftX, leftY, c.surface, leftLabel, shownLeft)}
        {pan(rightX, rightY, c.accentSoft, rightLabel, shownRight)}
        <g opacity={clamp((hold - .28) / .3)}>
          <rect x={cx - w * .1} y={beamY + h * .33} width={w * .2} height={h * .07} rx={h * .035}
            fill={c.surface} stroke={c.stroke} strokeWidth={2}/>
          <text x={cx} y={beamY + h * .33 + h * .048} fontSize={Math.min(h * .045, 32)} fill={c.inkSecondary}>
            {Math.abs(rightValue - leftValue) === 0 ? (locale === "en" ? "Even" : "持平") : (locale === "en" ? "Gap " : "相差 ") + Math.abs(rightValue - leftValue)}
          </text>
        </g>
        <text x={cx} y={h * .92} fontSize={Math.min(tall ? h * .035 : h * .055, 40)} fill={c.inkMuted}
          letterSpacing={4} opacity={clamp((hold - .5) / .35)}>{locale === "en" ? "METRICS" : "双 指 标 对 照"}</text>
      </g>
    </svg>
  );
}

export default Preview;