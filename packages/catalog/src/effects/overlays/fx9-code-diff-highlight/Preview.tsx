import React from "react";
import { clamp, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { paramsSchema, type Params } from "./schema";
import { fit } from "../../talking-head/type-layout";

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
  const { title, before, after } = parsed.data;
  const colW = tall ? w * .84 : w * .39;
  const panelH = tall ? h * .36 : h * .66;
  const colX = w * .08;
  const rows = Math.max(before.length, after.length);
  const renderPanel = (label: string, lines: string[], tone: string, x: number, y: number, danger: boolean) => (
    <g transform={`translate(${x} ${y})`}>
      <rect width={colW} height={panelH} rx={22} fill={c.surface} stroke={c.stroke} strokeWidth={2}/>
      <rect x={0} y={0} width={colW} height={58} rx={22} fill={danger ? c.danger : c.success} opacity={.16}/>
      <text x={24} y={40} fontSize={28} fill={danger ? c.danger : c.success} fontWeight={700} textAnchor="start">{label}</text>
      {lines.map((ln, i) => {
        const p = easeOutCubic(clamp((hold * rows - i) * 1.6));
        const neg = ln.startsWith("-"), pos = ln.startsWith("+");
        const body = ln.replace(/^[+-]\s*/, "");
        const rowY = 92 + (panelH - 120) * (i + .5) / rows;
        return <g key={i} opacity={clamp(p * 5)}>
          <rect x={12} y={rowY - 26} width={colW - 24} height={52} rx={10} fill={neg ? c.danger : pos ? c.success : c.surfaceAlt}
            opacity={neg || pos ? .16 : .8}/>
          <text x={40} y={rowY + 10} fontSize={24} fill={neg ? c.danger : pos ? c.success : c.inkSecondary}>{neg ? "−" : pos ? "+" : "·"}</text>
          <text x={64} y={rowY + 11} fontSize={fit(body, colW - 88, 28)} fill={tone} textAnchor="start">{body}</text>
        </g>;
      })}
    </g>
  );
  const bX = tall ? colX : w * .08;
  const aX = tall ? colX : w * .53;
  const bY = tall ? h * .17 : h * .2;
  const aY = tall ? h * .55 : h * .2;
  const arrowX = tall ? w / 2 : w * .48;
  const arrowY = tall ? h * .48 : h * .5;
  const rot = tall ? 90 : 0;
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} textAnchor="middle" fill={c.inkPrimary}>
      <rect width={width} height={height} fill={c.bg}/>
      <g transform={`scale(${scale})`} opacity={easeOutCubic(enter) * (1 - exit ** 2)}>
        <rect x={w * .05} y={h * .06} width={w * .9} height={h * .88} rx={28} fill={c.bg}/>
        <text x={w / 2} y={h * .12} fontSize={40} fontWeight={700}>{title}</text>
        {renderPanel((locale === "en" ? "Before" : "改前"), before, c.inkPrimary, bX, bY, true)}
        {renderPanel((locale === "en" ? "After" : "改后"), after, c.inkPrimary, aX, aY, false)}
        <g transform={`translate(${arrowX} ${arrowY}) rotate(${rot})`}>
          <circle r={24} fill={c.accentSoft}/>
          <path d="M-12 0 H10 M2 -8 L10 0 L2 8" stroke={c.accent} strokeWidth={5} fill="none"/>
        </g>
      </g>
    </svg>
  );
}

export default Preview;
