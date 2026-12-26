import React from "react";
import { clamp, easeOutCubic, lerp, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { Label } from "../Label";
import { paramsSchema, type Params } from "./schema";

export function Preview({ locale, timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const STATUS = [(locale === "en" ? "Done" : "已完成"), (locale === "en" ? "In progress" : "进行中"), (locale === "en" ? "Pending" : "待执行")];
  const { width, height, viewBox, isPortrait: tall } = getViewport(aspectRatio);
  const scale = Math.min(width, height) / 1000;
  const w = width / scale, h = height / scale;
  const c = palette.tokens;
  const { enterProgress: enter, holdProgress: hold, exitProgress: exit } =
    resolvePhaseProgress(timeMs, durationMs, timing);
  const parsed = paramsSchema.safeParse(params);
  if (!parsed.success) return <svg viewBox={viewBox} className={className}>
    <rect width={width} height={height} fill={c.bg}/>
    <text x={width / 2} y={height / 2} textAnchor="middle" fontSize={32} fill={c.inkPrimary}>No data</text>
  </svg>;
  const { title, stages, active } = parsed.data;
  const n = stages.length;
  const current = Math.min(Math.max(1, active), n);
  const travel = easeOutCubic(clamp((hold - .06) / .74)) * (current - 1);
  const box = Math.min(tall ? w * .26 : w * .15, h * .2);
  const at = (i: number) => tall
    ? { x: w * .32, y: h * .22 + (h * .58 / Math.max(1, n - 1)) * i }
    : { x: w * .12 + (w * .76 / Math.max(1, n - 1)) * i, y: h * .52 };
  const stateOf = (i: number) => i + 1 < current ? 0 : i + 1 === current ? 1 : 2;
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} textAnchor="middle" fill={c.inkPrimary}>
      <rect width={width} height={height} fill={c.bg}/>
      <g transform={`scale(${scale})`} opacity={easeOutCubic(enter) * (1 - exit ** 2)}>
        <rect x={w * .05} y={h * .06} width={w * .9} height={h * .88} rx={30} fill={c.surface} stroke={c.stroke}/>
        <Label x={w / 2} y={h * .13} width={w * .7} size={38}>{title}</Label>
        <text x={w * .88} y={h * .13} fontSize={30} fill={c.accent} fontWeight={800}>{current + "/" + n}</text>
        {stages.slice(0, -1).map((name, i) => {
          const a = at(i), b = at(i + 1);
          const grow = clamp(travel - i);
          return <g key={"rail-" + name}>
            <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={c.stroke} strokeWidth={9} strokeLinecap="round"/>
            <line x1={a.x} y1={a.y} x2={lerp(a.x, b.x, grow)} y2={lerp(a.y, b.y, grow)}
              stroke={c.success} strokeWidth={9} strokeLinecap="round"/>
          </g>;
        })}
        {stages.map((name, i) => {
          const spot = at(i);
          const state = stateOf(i);
          const pop = easeOutCubic(clamp(enter * 1.8 - i * .1));
          const blink = state === 1 ? .5 + .5 * Math.sin(hold * Math.PI * 4) : 1;
          return <g key={name} opacity={pop}>
            <rect x={spot.x - box * .5} y={spot.y - box * .5} width={box} height={box} rx={box * .24}
              fill={state === 0 ? c.success : state === 1 ? c.accentSoft : c.surfaceAlt}
              stroke={state === 0 ? c.success : state === 1 ? c.accent : c.stroke}
              strokeWidth={state === 1 ? 4 : 3} opacity={state === 1 ? .4 + .6 * blink : 1}/>
            {state === 0
              ? <path d={"M" + (spot.x - box * .2) + " " + spot.y + "l" + box * .13 + " " + box * .14 + "l" + box * .26 + " " + -box * .28}
                fill="none" stroke={c.bg} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round"/>
              : <text x={spot.x} y={spot.y + box * .14} fontSize={box * .44} fontWeight={800}
                fill={state === 1 ? c.accent : c.inkMuted}>{String(i + 1)}</text>}
            <text x={spot.x} y={spot.y + box * .95} fontSize={24} fill={c.inkMuted}>{STATUS[state]}</text>
            {tall
              ? <Label x={spot.x + box * .9} y={spot.y} width={w * .4} size={28}>{name}</Label>
              : <Label x={spot.x} y={spot.y - box * .78} width={box * 1.5} size={26}>{name}</Label>}
          </g>;
        })}
      </g>
    </svg>
  );
}

export default Preview;