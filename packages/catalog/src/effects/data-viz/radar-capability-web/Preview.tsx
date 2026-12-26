import React from "react";
import { resolvePhaseProgress, easeOutCubic, clamp } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { Label } from "../Label";
import { paramsSchema, type Params } from "./schema";

export function Preview({ locale, timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const { width, height, viewBox, isPortrait: tall, isLandscape: wide } = getViewport(aspectRatio);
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
  const { title, baseline, candidate } = parsed.data;
  const cx = wide ? 583 : 500, cy = wide ? 585 : tall ? 790 : 460;
  const radius = wide ? 288 : tall ? 280 : 207;
  const active = Math.min(4, Math.floor(hold*5));
  const axes = baseline.map(({label, value}, i) => {
    const angle = i*2*Math.PI/5;
    const point = (distance: number) => ({
      x: cx + Math.sin(angle)*distance, y: cy - Math.cos(angle)*distance,
    });
    const score = candidate.find(row => row.label === label)!.value;
    return { label, value, score, point };
  });
  const focus = axes[active]!;
  const polygon = (values: number[]) => axes.map(({point},i) => {
    const {x,y} = point(radius*values[i]!/100);
    return `${x},${y}`;
  }).join(" ");
  const expansion = easeOutCubic(clamp(hold*4));
  const cardX = wide ? 1100 : 120, cardY = wide ? 348 : tall ? 1250 : 714;
  const cardW = wide ? 540 : 760, cardH = wide ? 400 : tall ? 310 : 200;
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} textAnchor="middle" fill={c.inkPrimary}>
      <rect width={width} height={height} fill={c.bg}/>
      <g transform={`scale(${scale})`} opacity={easeOutCubic(enter)*(1-exit**2)}>
        <rect x={w*.05} y={h*.06} width={w*.9} height={h*.88} rx={32} fill={c.surface} stroke={c.stroke}/>
        <Label x={w/2} y={h*.14} width={w*.82} size={44}>{title}</Label>
        {[20,40,60,80,100].map(level =>
          <polygon key={level} points={polygon(Array(5).fill(level))} stroke={c.stroke} strokeWidth={2} fill="none"/>
        )}
        {axes.map(({label, point}, i) => {
          const tip = point(radius);
          // Reserve a full two-line label box beyond the largest possible marker.
          const side = i === 1 || i === 4;
          const pos = side ? { x: tip.x + (i === 1 ? 108 : -108), y: tip.y }
            : point(radius + (wide || tall ? 80 : 56));
          const selected = active === i;
          return <g key={label}>
            <line x1={cx} y1={cy} x2={tip.x} y2={tip.y} stroke={selected ? c.accent : c.stroke}
              strokeWidth={selected ? 5 : 2}/>
            <g fill={selected ? c.accent : c.inkSecondary}>
              <Label x={pos.x} y={pos.y} width={side ? (tall ? 120 : 160) : 208}
                size={side ? (tall ? 28 : 30) : wide || tall ? 32 : 26}>{label}</Label>
            </g>
          </g>;
        })}
        <polygon points={polygon(axes.map(axis => axis.value*easeOutCubic(enter)))}
          stroke={c.inkSecondary} strokeWidth={5} strokeDasharray="12 8" fill={c.inkSecondary} fillOpacity={.08}/>
        <polygon points={polygon(axes.map(axis => axis.score*expansion))}
          stroke={c.accent} strokeWidth={6} fill={c.accent} fillOpacity={.18}/>
        {axes.map(({label, score, point},i) => {
          const {x,y} = point(radius*score*expansion/100);
          return <circle key={label} cx={x} cy={y} r={active === i ? 14 : 8} opacity={expansion}
            fill={c.accent} stroke={c.surface} strokeWidth={3}/>;
        })}
        <g transform={`translate(${cardX} ${cardY})`}>
          <rect width={cardW} height={cardH} rx={24} fill={c.surfaceAlt} stroke={c.stroke} strokeWidth={2}/>
          <Label x={cardW/2} y={cardH*.22} width={cardW-60} size={38}>{focus.label}</Label>
          <path d={`M${cardW/2} ${cardH*.4}v${cardH*.46}`} stroke={c.stroke} strokeWidth={2}/>
          {[focus.value,focus.score].map((score,i) => (
            <g key={i} transform={`translate(${cardW*(.25+.5*i)} 0)`} fill={i ? c.accent : c.inkSecondary}>
              <path d={`M-72 ${cardH*.4}h144`} stroke={i ? c.accent : c.inkSecondary}
                strokeWidth={4} strokeDasharray={i ? undefined : "12 8"}/>
              <text y={cardH*.53+10} fontSize={28}>{i ? (locale === "en" ? "Candidate" : "候选") : (locale === "en" ? "Baseline" : "基线")}</text>
              <text y={cardH*.76+18} fontSize={54}>{score}</text>
            </g>
          ))}
        </g>
      </g>
    </svg>
  );
}

export default Preview;
