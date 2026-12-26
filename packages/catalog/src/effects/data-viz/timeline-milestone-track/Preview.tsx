import React from "react";
import { resolvePhaseProgress, easeOutCubic, clamp } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { Label } from "../Label";
import { paramsSchema, type Params } from "./schema";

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
    <text x={width/2} y={height/2} textAnchor="middle" fontSize={32} fill={c.inkPrimary}>No data</text>
  </svg>;
  const { title, dates, events } = parsed.data;
  const last = dates.length-1;
  const progress = clamp(hold/.82);
  const active = Math.floor(progress*last);
  const x = tall ? 160 : w*.15, y = tall ? h*.27 : h*.4;
  const dx = tall ? 0 : w*.7, dy = tall ? h*.55 : 0;
  const cardX = tall ? 420 : w*.1, cardY = tall ? y+dy*active/last-150 : h*.54;
  const cardWidth = tall ? 480 : w*.8;
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} textAnchor="middle" fill={c.inkPrimary}>
      <rect width={width} height={height} fill={c.bg}/>
      <g transform={`scale(${scale})`} opacity={easeOutCubic(enter)*(1-exit**2)}>
        <rect x={w*.05} y={h*.06} width={w*.9} height={h*.88} rx={32} fill={c.surface} stroke={c.stroke}/>
        <Label x={w/2} y={h*.14} width={w*.82} size={44}>{title}</Label>
        <g strokeWidth={9} strokeLinecap="round">
          <line x1={x} y1={y} x2={x+dx} y2={y+dy} stroke={c.stroke}/>
          <line x1={x} y1={y} x2={x+dx*progress} y2={y+dy*progress} stroke={c.accent}/>
        </g>
        {dates.map((date,i) => {
          const cx = x+dx*i/last, cy = y+dy*i/last;
          return <g key={date}>
            {active === i && <circle cx={cx} cy={cy} r={37} fill={c.accentSoft} stroke={c.accent} strokeWidth={3}/>}
            <circle cx={cx} cy={cy} r={18} fill={i <= active ? c.accent : c.surface}
              stroke={i <= active ? c.accent : c.stroke} strokeWidth={6}/>
            <text x={tall ? 302 : cx} y={tall ? cy+11 : cy-70} fontSize={32}
              fill={i <= active ? c.inkPrimary : c.inkMuted}>{date}</text>
          </g>;
        })}
        {!tall && <path d={`M${x+dx*active/last} ${y+40}V${cardY}`} stroke={c.accent} strokeWidth={3}/>}
        <g transform={`translate(${cardX} ${cardY})`}>
          <rect width={cardWidth} height={300} rx={26} fill={c.surfaceAlt} stroke={c.accent} strokeWidth={3}/>
          <text x={cardWidth/2} y={85} fontSize={36} fill={c.accent}>{dates[active]}</text>
          <Label x={cardWidth/2} y={186} width={cardWidth-64} size={46}>{events[active]!}</Label>
        </g>
      </g>
    </svg>
  );
}

export default Preview;
