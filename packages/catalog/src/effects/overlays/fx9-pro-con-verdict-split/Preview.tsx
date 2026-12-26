import React from "react";
import { clamp, easeOutCubic, resolvePhaseProgress, staggerProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { fit } from "../../talking-head/type-layout";
import { paramsSchema, type Params } from "./schema";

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
  const { title, pros, cons, verdict } = parsed.data;
  const panelW = tall ? w * .82 : w * .4;
  const panelH = tall ? h * .25 : h * .5;
  const leftX = tall ? w * .09 : w * .08;
  const topY = tall ? h * .2 : h * .22;
  const secondY = tall ? topY + panelH + h * .035 : topY;
  const secondX = tall ? leftX : leftX + panelW + w * .04;
  const barY = tall ? secondY + panelH + h * .06 : topY + panelH + h * .07;
  const barH = tall ? h * .12 : h * .13;
  const rowY = (i: number, count: number, hh: number) => hh * (.34 + (.66 / count) * i);
  const panel = (rows: string[], x: number, y: number, positive: boolean) => (
    <g transform={`translate(${x} ${y})`}>
      <rect width={panelW} height={panelH} rx={24} fill={c.surfaceAlt} stroke={c.stroke} strokeWidth={2}/>
      <rect width={panelW} height={62} rx={24} fill={positive ? c.success : c.danger} opacity={.16}/>
      <text x={panelW / 2} y={42} fontSize={30} fontWeight={700} fill={positive ? c.success : c.danger}>
        {positive ? (locale === "en" ? "Pros" : "优点") : (locale === "en" ? "Cons" : "缺点")}</text>
      {rows.map((row, i) => {
        const p = staggerProgress(hold, i + (positive ? 0 : .5), 4, .55);
        const y0 = rowY(i, rows.length, panelH);
        return <g key={row} opacity={clamp(p * 3)} transform={`translate(0 ${(1 - p) * 26})`}>
          <circle cx={40} cy={y0} r={17} fill={positive ? c.success : c.danger} opacity={.2}/>
          <path d={positive ? `M32 ${y0}h16M40 ${y0 - 8}v16` : `M32 ${y0 - 8}l16 16M48 ${y0 - 8}l-16 16`}
            stroke={positive ? c.success : c.danger} strokeWidth={4} strokeLinecap="round" fill="none"/>
          <text x={panelW / 2 + 16} y={y0 + 11} fontSize={fit(row, panelW - 100, 30)}
            fill={c.inkSecondary}>{row}</text>
        </g>;
      })}
    </g>
  );
  const barP = easeOutCubic(clamp((hold - .35) / .3));
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} textAnchor="middle" fill={c.inkPrimary}>
      <rect width={width} height={height} fill={c.bg}/>
      <g transform={`scale(${scale})`} opacity={easeOutCubic(enter) * (1 - exit ** 2)}>
        <rect x={w * .05} y={h * .06} width={w * .9} height={h * .88} rx={32} fill={c.surface} stroke={c.stroke}/>
        <text x={w / 2} y={h * .13} fontSize={42} fontWeight={700}>{title}</text>
        {panel(pros, leftX, topY, true)}
        {panel(cons, secondX, secondY, false)}
        <g transform={`translate(${w * .08} ${barY}) translate(0 ${(1 - barP) * 60})`} opacity={barP}>
          <rect width={w * .84} height={barH} rx={20} fill={c.accentSoft} stroke={c.accent} strokeWidth={3}/>
          <rect width={172} height={barH} rx={20} fill={c.accent}/>
          <text x={86} y={barH / 2 + 12} fontSize={32} fontWeight={900} fill={c.bg}>{locale === "en" ? "Verdict" : "结论"}</text>
          <text x={172 + (w * .84 - 172) / 2} y={barH / 2 + 12} fontSize={fit(verdict, w * .84 - 220, 34)}
            fill={c.inkPrimary}>{verdict}</text>
        </g>
      </g>
    </svg>
  );
}

export default Preview;