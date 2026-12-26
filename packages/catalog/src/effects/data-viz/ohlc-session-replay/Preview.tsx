import React from "react";
import { resolvePhaseProgress, easeOutCubic, clamp, lerp } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { Label } from "../Label";
import { split } from "../fields";
import { paramsSchema, type Params } from "./schema";

export function Preview({ timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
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
  const { ticker, bars, focus, convention } = parsed.data;
  const candles = bars.map(row => split(row).map(Number) as [number,number,number,number]);
  const low = Math.min(...candles.map(d => d[2])), high = Math.max(...candles.map(d => d[1]));
  const top = tall ? h*.34 : 220, bottom = tall ? h*.84 : wide ? 820 : 665;
  const right = w*(wide ? .66 : .9);
  const left = w*.06+100;
  const step = (right-left)/bars.length;
  const x = (i: number) => left+(i+.5)*step;
  const y = (v: number) => lerp(bottom,top,high === low ? .5 : ((v-low)/(high-low)+.05)/1.1);
  const pin = clamp((hold-.65)/.15)*(1-exit);
  const readings = split(bars[focus]!);
  const cols = wide ? 1 : tall || readings.some(s => s.length > 6) ? 2 : 4;
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} textAnchor="middle" fill={c.inkPrimary}>
      <rect width={width} height={height} fill={c.bg}/>
      <g transform={`scale(${scale})`} opacity={easeOutCubic(enter)*(1-exit**2)}>
        <rect x={w*.06} y={h*.06} width={w*.88} height={h*.88} rx={32} fill={c.surface} stroke={c.stroke}/>
        <Label x={w/2} y={h*.13} width={w*.78} size={46}>{ticker}</Label>
        {[0,.25,.5,.75,1].map(t => <path key={t} d={`M${left} ${lerp(top,bottom,t)}H${right}`}
          stroke={c.stroke} strokeDasharray="6 8"/>)}
        {[high,low].map((v,i) => (i===0 || high!==low) &&
          <Label key={i} x={left-50} y={y(v)} width={88} size={24} numeric>{String(v)}</Label>)}
        <path d={`M${x(focus)} ${top}V${lerp(top,bottom,pin)}`} stroke={c.accent} strokeDasharray="10 8" strokeWidth={3}/>
        {candles.map(([o,hi,lo,close],i) => {
          const p = clamp(hold/.65*bars.length-i);
          const color = close===o ? c.inkSecondary : (close>o)===(convention==="cn") ? c.danger : c.success;
          const a = y(o), b = lerp(a,y(close),p);
          const r = Math.min(step*.27,66);
          return <g key={i} transform={`translate(${x(i)} 0)`}>
            <g opacity={p>0 ? 1 : 0} stroke={color} strokeWidth={4}>
              <path d={`M0 ${lerp(a,y(hi),p)}V${lerp(a,y(lo),p)}`}/>
              {o===close ? <path d={`M${-r*p} ${a}h${2*r*p}`}/> :
                <rect x={-r} y={Math.min(a,b)} width={2*r} height={Math.abs(b-a)} fill={close>o ? c.surface : color}/>}
            </g>
            {(!tall || i===0 || i===bars.length-1) && <text y={bottom+45} fontSize={26} fill={c.inkMuted}>{i+1}</text>}
          </g>;
        })}
        <g opacity={pin}>
          {readings.map((v,i) => <Label key={i} x={wide ? w*.8 : 100+800*(i%cols+.5)/cols}
            y={wide ? 300+i*145 : (tall ? 365 : 805)+Math.floor(i/cols)*80}
            width={wide ? 390 : 750/cols} numeric>{["O","H","L","C"][i]+"  "+v}</Label>)}
        </g>
      </g>
    </svg>
  );
}

export default Preview;
