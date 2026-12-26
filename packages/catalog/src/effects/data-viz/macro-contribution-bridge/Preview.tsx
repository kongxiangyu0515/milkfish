import React from "react";
import { resolvePhaseProgress, easeOutCubic, clamp, lerp } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { Label } from "../Label";
import { paramsSchema, type Params } from "./schema";

export function Preview({ locale, timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const { width, height, viewBox, isPortrait: tall, isLandscape: wide } = getViewport(aspectRatio);
  const scale = Math.min(width,height)/1000;
  const w = width/scale, h = height/scale;
  const c = palette.tokens;
  const { enterProgress: enter, holdProgress: hold, exitProgress: exit } = resolvePhaseProgress(timeMs,durationMs,timing);
  const parsed = paramsSchema.safeParse(params);
  if (!parsed.success) return <svg viewBox={viewBox} className={className}>
    <rect width={width} height={height} fill={c.bg}/>
    <text x={width/2} y={height/2} textAnchor="middle" fontSize={32} fill={c.inkPrimary}>No data</text>
  </svg>;
  const { title, start, changes, unit } = parsed.data;
  const levels = [start];
  for (const d of changes) levels.push(levels[levels.length-1]!+d.value);
  const total = levels[levels.length-1]!;
  const low = Math.min(0,...levels), high = Math.max(0,...levels);
  const magnitude = Math.max(-low,high) || 1;
  const pos = (v: number) => {
    const t = low===high ? .5 : (v/magnitude-low/magnitude)/(high/magnitude-low/magnitude);
    return tall ? lerp(275,890,t) : lerp(680,220,t);
  };
  const items = [{label:(locale === "en" ? "Start" : "期初"),value:start},...changes,{label:(locale === "en" ? "End" : "期末"),value:total}];
  const step = (tall ? h*.73 : w*.8)/items.length;
  const levelUnit = unit===(locale === "en" ? "pp" : "百分点") ? "%" : unit;
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} textAnchor="middle" fill={c.inkPrimary}>
      <rect width={width} height={height} fill={c.bg}/>
      <g transform={`scale(${scale})`} opacity={easeOutCubic(enter)*(1-exit**2)}>
        <rect x={w*.06} y={h*.06} width={w*.88} height={h*.88} rx={32} fill={c.surface} stroke={c.stroke}/>
        <Label x={w/2} y={h*.13} width={w*.8} size={42}>{title}</Label>
        <path d={tall ? `M${pos(0)} ${h*.17}V${h*.9}` : `M${w*.1} ${pos(0)}h${w*.8}`}
          stroke={c.inkMuted} strokeWidth={3}/>
        {items.map(({label,value},i) => {
          const last = i===items.length-1, level = i===0 || last;
          const p = i===0 ? 1 : last ? clamp((hold-.7)/.15) : clamp(hold/.7*changes.length-i+1);
          const center = (tall ? h*.17 : w*.1)+step*(i+.5);
          const r = step*.28;
          const from = pos(level ? 0 : levels[i-1]!);
          const to = lerp(from,pos(last ? total : levels[i]!),p);
          const join = pos(levels[i-1] ?? start);
          const color = level ? c.inkPrimary : value<0 ? c.accentAlt : c.accent;
          const rounded = Number(value.toPrecision(12));
          const reading = (!level && value>0 ? "+" : "")+(Number.isFinite(rounded) ? rounded : value)+(level ? levelUnit : unit);
          const offset = !wide && i%2 ? 64 : 0;
          return <g key={i} opacity={clamp(p*5)}>
            {i>0 && <path d={tall ? `M${join} ${center-step+r}V${center-r}` : `M${center-step+r} ${join}H${center-r}`}
              stroke={c.inkMuted} strokeWidth={3} strokeDasharray="6 5"/>}
            <rect x={tall ? Math.min(from,to) : center-r} y={tall ? center-r : Math.min(from,to)}
              width={tall ? Math.max(4,Math.abs(to-from)) : r*2} height={tall ? r*2 : Math.max(4,Math.abs(to-from))}
              rx={4} fill={color}/>
            <Label x={tall ? 165 : center} y={tall ? center-36 : 770+offset} width={tall ? 192 : step*.94} size={27}>{label}</Label>
            <Label x={tall ? 165 : center} y={tall ? center+39 : 827+offset} width={tall ? 192 : step*.96} size={30} numeric>{reading}</Label>
          </g>;
        })}
      </g>
    </svg>
  );
}

export default Preview;
