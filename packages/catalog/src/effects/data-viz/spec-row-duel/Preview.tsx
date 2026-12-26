import React from "react";
import { resolvePhaseProgress, easeOutCubic, clamp } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { Label } from "../Label";
import { split } from "../fields";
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
  const { products, rows } = parsed.data;
  const left = tall ? .1 : wide ? .34 : .366;
  const cell = w*(.9-left)/2;
  const x = (i: number) => left*w+cell*(i+.5);
  const pivot = easeOutCubic(clamp((hold - 0.2) / 0.16));
  const step = h*.67/rows.length;
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} textAnchor="middle" fill={c.inkPrimary}>
      <rect width={width} height={height} fill={c.bg}/>
      <g transform={`scale(${scale})`} opacity={easeOutCubic(enter)*(1-exit**2)}>
        <rect x={w*.06} y={h*.06} width={w*.88} height={h*.88} rx={32} fill={c.surface} stroke={c.stroke}/>
        <rect x={left*w} y={h*.09} width={cell} height={h*.81} rx={22} fill={c.inkMuted} opacity={0.09}/>
        <rect x={left*w+cell} y={h*.09} width={cell} height={h*.81} rx={22} fill={c.accentSoft} opacity={pivot*.42}/>
        <g transform={`translate(${left*w+cell} ${h*.16}) scale(${.8+.2*pivot})`} opacity={pivot}>
          <circle r={33} fill={c.accent}/>
          <text y={10} fontSize={29} fontWeight={900} fill={c.bg}>VS</text>
        </g>
        {!tall && <text x={left*w*.61} y={h*.17} fontSize={28} fill={c.inkMuted}>{locale === "en" ? "Metric" : "指标"}</text>}
        {products.map((name,i) => <Label key={i} x={x(i)} y={h*.16} width={cell*.76} size={i ? 42 : 35}>{name}</Label>)}
        {rows.map((row,i) => {
          const [metric,unit,a,b,rule] = split(row);
          const p = clamp(hold/.8*rows.length-i);
          const verdict = clamp((p-.7)/.3);
          const tie = Number(a)===Number(b);
          const winner = (Number(a)>Number(b))===(rule==="max") ? 0 : 1;
          const y = h*.23+step*(i+.5);
          return <g key={i} opacity={clamp(rows.length*(1-exit)-i)*clamp(p*5)}>
            <path d={`M${w*.1} ${y-step/2}h${w*.8*p}`} stroke={c.stroke} strokeWidth={2}/>
            <Label x={tall ? w/2 : left*w*.61} y={tall ? y-step*.26 : y} width={tall ? 790 : left*w*.69}
              size={27} numeric>{metric+" / "+unit+(rule==="max" ? " ↑" : " ↓")}</Label>
            {[a,b].map((v,j) => <g key={j} opacity={clamp(p/.7*2-j)}
              transform={`translate(${x(j)} ${tall ? y+step*.15 : y})`}>
              {!tie && j===winner && <rect x={-cell*.47} y={-46} rx={20} width={cell*.94} height={92} fill={c.accentSoft} opacity={verdict}/>}
              <Label x={-22} y={0} width={cell*.66} size={j ? 54 : 45} numeric>{v!}</Label>
              {(tie || j===winner) && <text x={cell*.34} y={14} fill={c.accent} fontSize={40} opacity={verdict}>{tie ? "≈" : "✓"}</text>}
            </g>)}
          </g>;
        })}
      </g>
    </svg>
  );
}

export default Preview;
