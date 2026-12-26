import React from "react";
import { resolvePhaseProgress, easeOutCubic, lerp } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { Label } from "../../data-viz/Label";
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
  const { direction, label, ax, ay, bx, by } = parsed.data;
  const source = hold < .5;
  const phone = source === (direction==="phone-web");
  const shell = source ? 1-easeOutCubic(enter) : exit**2;
  const sh = h*(phone && tall ? .82 : .84);
  const sw = phone ? sh*.54 : w*(wide ? .88 : .84);
  const left = (w-sw)/2, top = (h-sh)/2;
  const cw = sw-64, ch = sh-148;
  const x = left+32+cw*(source ? ax : bx);
  const y = top+106+ch*(source ? ay : by);
  const slot = Math.min(260,cw*.38);
  const card = lerp(260,slot,shell);
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} textAnchor="middle" fill={c.inkPrimary}>
      <rect width={width} height={height} fill={c.bg}/>
      <g transform={`scale(${scale})`}>
        <g opacity={shell}>
          <rect x={left} y={top} width={sw} height={sh} rx={phone ? 58 : 26} fill={c.surface} stroke={c.stroke} strokeWidth={5}/>
          {phone ? <rect x={w/2-56} y={top+19} width={112} height={12} rx={6} fill={c.inkMuted}/> :
            [34,62,90].map(dx => <circle key={dx} cx={left+dx} cy={top+45} r={8} fill={c.inkMuted}/>)}
          <text x={w/2} y={top+75} fontSize={25} fill={c.inkSecondary}>{source ? "SCENE A" : "SCENE B"} · {phone ? "PHONE" : "WEB"}</text>
          {Array.from({length:Math.floor(ch/118)},(_,i) => {
            const cy = top+165+i*118;
            if (Math.abs(cy-y)<108) return null;
            return <g key={i}>
              <rect x={left+32} y={cy-43} width={cw} height={86} rx={16} fill={c.surfaceAlt}/>
              <circle cx={left+78} cy={cy} r={21} fill={c.stroke}/>
              <rect x={left+120} y={cy-9} width={cw*.48} height={18} rx={9} fill={c.stroke}/>
              {!phone && !tall && <rect x={left+cw*.8} y={cy-15} width={cw*.17} height={30} rx={10} fill={c.stroke}/>}
            </g>;
          })}
          <rect x={x-slot/2} y={y-45} width={slot} height={90} rx={18} fill="none" stroke={c.stroke} strokeDasharray="8 7"/>
        </g>
        <g data-anchor="" transform={`translate(${lerp(w/2,x,shell)} ${lerp(h/2,y,shell)})`}>
          <rect x={-card/2} y={-45} width={card} height={90} rx={18} fill={c.accentSoft} stroke={c.accent} strokeWidth={4}/>
          <Label x={0} y={0} width={card-18} size={Math.min(32,(card-18)/Math.ceil(Array.from(label).length/2))}>{label}</Label>
        </g>
      </g>
    </svg>
  );
}

export default Preview;
