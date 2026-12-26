import React from "react";
import { resolvePhaseProgress, easeOutCubic, clamp, lerp } from "@milkfish/schema";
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
  const { suite, tasks, models, results } = parsed.data;
  const rows = models.map((model,i) => {
    const scores = split(results[i]!).map(Number);
    return { model, scores, mean:scores.reduce((a,b) => a+b,0)/tasks.length };
  });
  const sorted = [...rows].sort((a,b) => b.mean-a.mean);
  const move = clamp((hold-.5)*4);
  const step = h*(wide ? .56 : tall ? .65 : .49)/models.length;
  const cell = w*(tall ? .8 : .44)/tasks.length;
  const x = (j: number) => w*(tall ? .1 : .32)+cell*(j+.5);
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} textAnchor="middle" fill={c.inkPrimary}>
      <rect width={width} height={height} fill={c.bg}/>
      <g transform={`scale(${scale})`} opacity={easeOutCubic(enter)*(1-exit**2)}>
        <rect x={w*.06} y={h*.06} width={w*.88} height={h*.88} rx={32} fill={c.surface} stroke={c.stroke}/>
        <Label x={w/2} y={h*.13} width={w*.8} size={40}>{suite}</Label>
        {tasks.map((task,j) => <g key={j} fill={c.inkSecondary}>
          <Label x={x(j)} y={h*.235} width={cell*.94} size={26}>{wide || tall ? task : String(j+1)}</Label>
          {!wide && !tall && <Label x={200+200*j} y={864} width={184} size={22}>{j+1+" · "+task}</Label>}
        </g>)}
        {!tall && <text x={w*.845} y={h*.245} fontSize={28}>{locale === "en" ? "Mean" : "均分"}</text>}
        {rows.map((row,i) => {
          const rank = sorted.findIndex(d => d.mean===row.mean)+1;
          const y = h*.3+step*(.5+lerp(i,sorted.indexOf(row),move));
          const baseline = tall ? -step*.2 : 0;
          return <g key={i} transform={`translate(0 ${y})`}>
            <rect x={w*.08} y={-step*.46} width={w*.84} height={step*.92} rx={18} fill={c.surfaceAlt}/>
            <text x={w*.114} y={baseline+11} fontSize={30} fill={c.accent} opacity={move}>{rank}</text>
            {rank===1 && <text x={w*.114} y={baseline-18} fontSize={24} fill={c.accent} opacity={clamp((hold-.75)*12)}>★</text>}
            <Label x={w*(tall ? .42 : .226)} y={baseline} width={w*(tall ? .48 : .16)} size={26}>{row.model}</Label>
            <g opacity={clamp(move*4)}>
              <Label x={w*.845} y={baseline} width={w*.13} size={34} numeric>{row.mean.toFixed(2)}</Label>
            </g>
            {row.scores.map((score,j) => {
              const p = clamp(hold*2*tasks.length-j);
              return <g key={j} transform={`translate(${x(j)} ${tall ? step*.21 : 0})`} opacity={p}>
                <rect x={-cell*.46} y={-28} width={cell*.92*score/100*p} height={56} rx={8} fill={c.accentSoft}/>
                <text y={11} fontSize={32}>{score}</text>
              </g>;
            })}
          </g>;
        })}
      </g>
    </svg>
  );
}

export default Preview;
