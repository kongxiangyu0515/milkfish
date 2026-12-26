import React from "react";
import { clamp, easeInOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { Scene } from "../Scene";
import { paramsSchema, defaultParams, type Params } from "./schema";

export function Preview({ locale, timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const { width, height, viewBox, isPortrait: tall } = getViewport(aspectRatio);
  const scale = Math.min(width, height) / 1000;
  const w = width / scale, h = height / scale;
  const c = palette.tokens;
  const { enterProgress: enter, holdProgress: hold, exitProgress: exit } =
    resolvePhaseProgress(timeMs, durationMs, timing);
  const parsed = paramsSchema.safeParse(params);
  const { folds } = parsed.success ? parsed.data : defaultParams;

  // Curtains swing shut on the entrance, sit sealed through the hold, then part on the exit.
  const close = enter < 1 ? easeInOutCubic(enter) : 1 - easeInOutCubic(exit);
  // Swap the base shot only while the curtains are sealed, so the cut stays invisible.
  const covered = enter >= 1;
  const panelW = w * .53;
  const top = -h * .02, bottom = h * 1.02, panelH = bottom - top;
  const valance = h * (tall ? .09 : .07);
  const foldW = panelW / folds;
  const seamGlow = clamp(1 - Math.abs(close - .5) * 2.6);

  const panel = (side: -1 | 1) => {
    const x = side < 0 ? -panelW * (1 - close) : w - panelW * close;
    return <g>
      <rect x={x} y={top} width={panelW} height={panelH} fill={c.surface}/>
      {Array.from({ length: folds }, (_, i) => {
        const fx = side < 0 ? x + i * foldW : x + panelW - (i + 1) * foldW;
        return <rect key={i} x={fx} y={top} width={foldW} height={panelH}
          fill={i % 2 ? c.surfaceAlt : c.surface}/>
      })}
      <rect x={x} y={top} width={panelW} height={panelH} fill="none" stroke={c.stroke} strokeWidth={3}/>
      {Array.from({ length: folds }, (_, i) => {
        const fx = side < 0 ? x + i * foldW : x + panelW - (i + 1) * foldW;
        return <line key={i} x1={fx} y1={top} x2={fx} y2={bottom} stroke={c.stroke} strokeWidth={1.5}
          opacity={.55}/>;
      })}
      <rect x={side < 0 ? x + panelW - 14 : x} y={top} width={14} height={panelH} fill={c.accent}/>
      <rect x={x} y={bottom - 22} width={panelW} height={22} fill={c.stroke} opacity={.25}/>
      <g fill={c.bg} opacity={.5}>
        {Array.from({ length: folds }, (_, i) => {
          const fx = side < 0 ? x + i * foldW + foldW * .5 : x + panelW - i * foldW - foldW * .5;
          return <circle key={i} cx={fx} cy={top + panelH * .06} r={foldW * .16}/>;
        })}
      </g>
    </g>;
  };

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} textAnchor="middle" fill={c.inkPrimary}>
      <rect width={width} height={height} fill={c.bg}/>
      <g transform={`scale(${scale})`}>
        <Scene w={w} h={h} tokens={c} incoming={covered} label={covered ? (locale === "en" ? "Next" : "后一镜") : (locale === "en" ? "Previous" : "前一镜")}/>
        {panel(-1)}
        {panel(1)}
        <rect x={0} y={top} width={w} height={valance} fill={c.surfaceAlt} stroke={c.stroke} strokeWidth={3}/>
        {Array.from({ length: 9 }, (_, i) => (
          <path key={i} d={`M${(w / 9) * i} ${top + valance}a${w / 18} ${valance * .8} 0 0 0 ${w / 9} 0`}
            fill={c.surface} stroke={c.stroke} strokeWidth={2}/>
        ))}
        <rect x={0} y={top + valance - 6} width={w} height={6} fill={c.accent} opacity={.85}/>
        <g opacity={seamGlow * .9}>
          <rect x={w / 2 - 3} y={top} width={6} height={panelH} fill={c.highlight}/>
          <rect x={w / 2 - 46} y={h * .42} width={92} height={92} rx={46} fill="none" stroke={c.highlight}
            strokeWidth={4} opacity={clamp((1 - Math.abs(close - .5) * 3.4))}/>
        </g>
        <g opacity={clamp(exit * 1.4)}>
          <text x={w / 2} y={h * .5 - 120} fontSize={Math.min(h * .05, 40)} fill={c.inkMuted}
            textAnchor="middle" letterSpacing={6}>{locale === "en" ? "CURTAIN" : "幕 启"}</text>
        </g>
        <g opacity={clamp((hold - .2) / .5) * .8} fill="none" stroke={c.stroke} strokeWidth={2}>
          <path d={`M${w * .08} ${top + valance + h * .06}h${w * .05}`}/>
          <path d={`M${w * .92} ${top + valance + h * .06}h${-w * .05}`}/>
        </g>
      </g>
    </svg>
  );
}

export default Preview;