import React from "react";
import { resolvePhaseProgress, easeOutCubic, clamp } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { Label } from "../Label";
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
    <text x={width/2} y={height/2} textAnchor="middle" fontSize={32} fill={c.inkPrimary}>No data</text>
  </svg>;
  const { title, stages } = parsed.data;
  const first = stages[0]!.value;
  const step = h*.53/stages.length;
  const conversion = stages[stages.length-1]!.value / first;
  const percent = (ratio: number) => {
    const rounded = (100*ratio).toFixed(1);
    if (ratio > 0 && rounded === "0.0") return "<0.1%";
    if (ratio < 1 && rounded === "100.0") return ">99.9%";
    return rounded + "%";
  };
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} textAnchor="middle" fill={c.inkPrimary}>
      <rect width={width} height={height} fill={c.bg}/>
      <g transform={`scale(${scale})`} opacity={easeOutCubic(enter)*(1-exit**2)}>
        <rect x={w*.05} y={h*.06} width={w*.9} height={h*.88} rx={32} fill={c.surface} stroke={c.stroke}/>
        <Label x={w/2} y={h*.14} width={w*.82} size={44}>{title}</Label>
        <path d={`M${w*.5} ${h*.21}v${h*.52}`} stroke={c.stroke} strokeDasharray="5 8"/>
        {stages.map(({label, value}, i) => {
          const previous = stages[i-1]?.value;
          const loss = previous ? (previous-value)/previous : 0;
          const rate = percent(loss);
          const badge = !previous ? "—" : !loss ? rate : (/^[<>]/.test(rate) ? "↓ " : "−") + rate;
          const color = loss > 0 ? c.danger : c.inkMuted;
          const p = i ? clamp(hold/.72*(stages.length-1)-i+1) : 1;
          const extent = w*.44*(value/first)*p;
          const y = h*.205 + step*(i+.5);
          return <g key={label} opacity={clamp(p*4)}>
            <Label x={w*.17} y={y} width={w*.18} size={32}>{label}</Label>
            <rect x={w*.28} y={y-step*.31} width={w*.44} height={step*.62} rx={10} fill={c.surfaceAlt}/>
            <rect x={(w-extent)/2} y={y-step*.31} width={extent} height={step*.62} rx={10}
              fill={c.accent} fillOpacity={.36}/>
            <Label x={w/2} y={y} width={w*.4} size={38} numeric>{String(value)}</Label>
            {i > 0 && <g fill={color} opacity={clamp(p*3-2)}>
              <rect x={w*.745} y={y-28} width={w*.18} height={56} rx={28} fillOpacity={.1}/>
              <text x={w*.835} y={y+10} fontSize={30}>{badge}</text>
            </g>}
          </g>;
        })}
        <g opacity={clamp((hold-.72)/.16)}>
          <rect x={w*.12} y={h*.77} width={w*.76} height={h*.12} rx={18} fill={c.accentSoft}/>
          <text x={w*.32} y={h*.83+12} fontSize={36}>{locale === "en" ? "Final conversion" : "最终转化率"}</text>
          <text x={w*.68} y={h*.83+20} fontSize={60} fill={c.accent}>{percent(conversion)}</text>
        </g>
      </g>
    </svg>
  );
}

export default Preview;
