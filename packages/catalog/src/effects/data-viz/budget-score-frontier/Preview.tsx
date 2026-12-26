import React from "react";
import { resolvePhaseProgress, easeOutCubic, clamp, lerp } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { Label } from "../Label";
import { paramsSchema, type Params } from "./schema";

export function Preview({ timeMs, durationMs, timing, aspectRatio, palette, params, className, locale }: EffectPreviewProps<Params>) {
  const en = locale === "en";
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
  const { prices, scores, budget, currency } = parsed.data;
  const points = prices.map(({label,value},i) => ({
    label, price:value, score:scores.find(s => s.label===label)!.value, id:i+1,
  }));
  const max = Math.max(1,budget,...points.map(d => d.price));
  const best = Math.max(-1,...points.filter(d => d.price<=budget).map(d => d.score));
  const limit = budget*clamp(hold*2);
  const reveal = clamp((hold-.5)/.2);
  const shortlist = wide || tall ? 0 : reveal;
  const winners = points.filter(d => d.price<=budget && d.score===best);
  const left = w*.06+170;
  const right = w*(wide ? .58 : .84), bottom = h*(wide ? .77 : tall ? .53 : .49);
  const x = (price: number) => lerp(left,right,price/max);
  const y = (score: number) => lerp(bottom,h*.26,score/100);
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} textAnchor="middle" fill={c.inkPrimary}>
      <rect width={width} height={height} fill={c.bg}/>
      <g transform={`scale(${scale})`} opacity={easeOutCubic(enter)*(1-exit**2)}>
        <rect x={w*.06} y={h*.06} width={w*.88} height={h*.88} rx={32} fill={c.surface} stroke={c.stroke}/>
        <Label x={w/2} y={h*.13} width={w*.78} size={42} numeric>{(en ? "Budget  " : "预算  ")+budget+currency}</Label>
        {[0,25,50,75,100].map(score => <g key={score}>
          <text x={left-120} y={y(score)+9} fontSize={24} fill={c.inkMuted}>{score}</text>
          <path d={`M${left} ${y(score)}H${right}`} stroke={c.stroke} strokeDasharray="7 6"/>
        </g>)}
        <path d={`M${left} ${y(100)}V${bottom}H${right}`} stroke={c.stroke} strokeWidth={3} fill="none"/>
        <text x={left} y={bottom+94} fontSize={24}>0</text>
        <Label x={right-160} y={bottom+86} width={360} size={24} numeric>{max+currency}</Label>
        <path d={`M${x(limit*(1-exit))} ${h*.2}V${bottom+18}`} stroke={c.accentAlt} strokeWidth={5} opacity={clamp(hold*12)}/>
        {points.map(({label,id,price,score},i) => {
          const group = points.filter(p => p.price===price && p.score===score);
          const winner = winners.findIndex(d => d.id===id);
          const eligible = winner>=0;
          const row = eligible ? lerp(i,winner,shortlist) : i;
          const ids = group.map(p => p.id).join("/");
          return <g key={id}>
            {group[0]!.id===id && <g transform={`translate(${x(price)} ${y(score)})`}
              opacity={price>limit ? 1-.65*clamp(hold*10) : 1}>
              <rect x={-12-ids.length*7} y={-22} width={24+ids.length*14} height={44} rx={22}
                fill={c.surfaceAlt} stroke={c.accent} strokeWidth={3}/>
              <text y={8} fontSize={24}>{ids}</text>
              {eligible && <circle r={Math.max(34,17+ids.length*7)} stroke={c.highlight} strokeWidth={6} fill="none" opacity={reveal}/>}
            </g>}
            <g opacity={eligible ? 1 : 1-shortlist}
              transform={`translate(${wide ? w*.78 : w*.5} ${wide ? 290+i*105 : h*(.63+row*.057)})`}>
              {eligible && <rect x={wide ? -225 : -399} y={-24} width={wide ? 450 : 798} height={48} rx={14} fill={c.accentSoft} opacity={reveal}/>}
              <Label x={0} y={0} width={wide ? 430 : 760} size={28} numeric>{id+"   "+label+"   "+price+currency+"   /   "+score+(en ? " pts" : "分")}</Label>
              {eligible && <text x={wide ? 245 : 420} y={10} fill={c.accent} fontSize={28} opacity={reveal}>✓</text>}
            </g>
          </g>;
        })}
        {best<0 && <text x={w/2} y={h*(wide || tall ? .916 : .74)} fontSize={28} opacity={reveal}>{en ? "No options within budget" : "预算内无选项"}</text>}
      </g>
    </svg>
  );
}

export default Preview;
