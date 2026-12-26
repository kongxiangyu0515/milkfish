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
  const { title, achieved, goal } = parsed.data;

  const cx = tall ? w * .58 : w * .62;
  const topY = tall ? h * .22 : h * .2;
  const bulbY = tall ? h * .8 : h * .78;
  const bulbR = (tall ? h * .07 : h * .1);
  const tubeW = bulbR * .94;
  const tubeTop = topY - tubeW * .5;
  const scaleIn = easeOutCubic(enter);
  const fillP = easeOutCubic(clamp((hold - .02) / .52));
  const level = clamp((achieved / 100) * fillP);
  const yOf = (v: number) => bulbY - (bulbY - topY) * (v / 100);
  const mercuryTop = yOf(level * 100);
  const fade = 1 - easeInCubic(exit);
  const goalP = easeOutCubic(clamp((hold - .3) / .34));
  const shown = Math.round(achieved * fillP);
  const titleSize = fit(title, w * .5, Math.min(tall ? h * .045 : h * .08, 60));
  const bigSize = Math.min(bulbR * 2.5, tall ? h * .13 : h * .2);
  const tickFont = Math.min(bulbR * .32, 26);

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={700} textAnchor="middle" fill={c.inkPrimary}>
      <rect width={width} height={height} fill={c.bg}/>
      <g transform={`scale(${scale})`} opacity={fade}>
        <text x={w * .08} y={h * .15} fontSize={titleSize} textAnchor="start" fill={c.inkSecondary}
          opacity={clamp(enter * 1.8)}>{title}</text>
        <g opacity={clamp(enter * 2)}>
          <rect x={cx - tubeW / 2} y={tubeTop} width={tubeW} height={bulbY - tubeTop + bulbR * .4}
            rx={tubeW / 2} fill={c.surface} stroke={c.stroke} strokeWidth={3}/>
          <circle cx={cx} cy={bulbY} r={bulbR} fill={c.surface} stroke={c.stroke} strokeWidth={3}/>
          <rect x={cx - tubeW * .3} y={topY + 30} width={tubeW * .12} height={Math.max(0, (bulbY - bulbR - topY - 60) * scaleIn)}
            rx={tubeW * .06} fill={c.inkMuted} opacity={.35}/>
          {/* Mercury column and bulb fill from the bottom up. */}
          <rect x={cx - tubeW * .3} y={Math.min(bulbY, mercuryTop)} width={tubeW * .6}
            height={Math.max(0, bulbY - mercuryTop)} rx={tubeW * .3} fill={c.accent}/>
          <circle cx={cx} cy={bulbY} r={bulbR * .74} fill={c.accent}/>
          <circle cx={cx - bulbR * .22} cy={bulbY - bulbR * .24} r={bulbR * .14} fill={c.highlight} opacity={.7}/>
          <circle cx={cx} cy={Math.min(bulbY, mercuryTop)} r={tubeW * .3} fill={c.accentAlt}
            opacity={level > .01 ? 1 : 0}/>
          {Array.from({ length: 11 }, (_, i) => {
            const v = i * 10;
            const y = yOf(v);
            const major = i % 2 === 0;
            return <g key={v}>
              <line x1={cx + tubeW / 2 + 14} y1={y} x2={cx + tubeW / 2 + (major ? 46 : 30)} y2={y}
                stroke={c.stroke} strokeWidth={major ? 3 : 2} opacity={.75}/>
              {major && <text x={cx + tubeW / 2 + 74} y={y + tickFont * .34} fontSize={tickFont}
                fill={c.inkMuted} textAnchor="middle">{v}</text>}
            </g>;
          })}
          <g opacity={goalP}>
            <line x1={cx - tubeW / 2 - 30} y1={yOf(goal)} x2={cx + tubeW / 2 + 62} y2={yOf(goal)}
              stroke={c.highlight} strokeWidth={4} strokeDasharray="10 8" strokeLinecap="round"/>
            <path d={`M${cx - tubeW / 2 - 30} ${yOf(goal)}l-24 -16v32z`} fill={c.highlight}/>
            <rect x={cx - tubeW / 2 - 152} y={yOf(goal) - 24} width={112} height={48} rx={10} fill={c.highlight}/>
            <text x={cx - tubeW / 2 - 96} y={yOf(goal) + 10} fontSize={tickFont * 1.1} fontWeight={900}
              fill={c.bg}>{locale === "en" ? "Target" : "目标"}</text>
          </g>
        </g>
        <g opacity={clamp((hold - .08) / .24)}>
          <text x={cx - bulbR * 2.1} y={bulbY - bulbR * 2.1} fontSize={bigSize} fontWeight={900}
            fill={c.inkPrimary} textAnchor="end">{shown}<tspan fontSize={bigSize * .46} fill={c.inkMuted} dx={6}>{locale === "en" ? "%" : "％"}</tspan></text>
          <text x={cx - bulbR * 2.1} y={bulbY - bulbR * 1.35} fontSize={tickFont * 1.15} fill={c.inkMuted}
            textAnchor="end">{locale === "en" ? "Progress" : "当前进度"}</text>
        </g>
        <g opacity={clamp((hold - .55) / .35)}>
          <text x={cx - bulbR * 2.1} y={bulbY - bulbR * .2} fontSize={tickFont * 1.15} fill={c.inkSecondary}
            textAnchor="end">{locale === "en" ? "To go" : "距目标还差"} {Math.max(0, goal - achieved)}{locale === "en" ? "%" : "％"}</text>
        </g>
      </g>
    </svg>
  );
}

export default Preview;