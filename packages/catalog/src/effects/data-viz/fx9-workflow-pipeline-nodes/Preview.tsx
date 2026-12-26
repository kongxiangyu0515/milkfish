import React from "react";
import { clamp, easeOutCubic, lerp, resolvePhaseProgress } from "@milkfish/schema";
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
    <text x={width / 2} y={height / 2} textAnchor="middle" fontSize={32} fill={c.inkPrimary}>No data</text>
  </svg>;
  const { title, nodes } = parsed.data;
  const n = nodes.length;
  const box = Math.min(w * .13, h * .17);
  const at = (i: number) => tall
    ? { x: w / 2, y: lerp(h * .24, h * .74, i / (n - 1)) }
    : { x: lerp(w * .16, w * .84, i / (n - 1)), y: h * .53 };
  const travel = clamp((hold - .03) / .82);
  const cursor = travel * (n - 1);
  const lead = Math.min(n - 1, Math.floor(cursor));
  const frac = clamp(cursor - lead);
  const from = at(lead), to = at(Math.min(n - 1, lead + 1));
  const pulse = { x: lerp(from.x, to.x, frac), y: lerp(from.y, to.y, frac) };
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} textAnchor="middle" fill={c.inkPrimary}>
      <rect width={width} height={height} fill={c.bg}/>
      <g transform={`scale(${scale})`} opacity={easeOutCubic(enter) * (1 - exit ** 2)}>
        <rect x={w * .06} y={h * .06} width={w * .88} height={h * .88} rx={32} fill={c.surface} stroke={c.stroke}/>
        <text x={w / 2} y={h * .15} fontSize={42} fontWeight={700}>{title}</text>
        {nodes.slice(0, -1).map((name, i) => {
          const a = at(i), b = at(i + 1);
          const grow = clamp(cursor - i);
          return <g key={name}>
            <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={c.stroke} strokeWidth={9} strokeLinecap="round"/>
            <line x1={a.x} y1={a.y} x2={lerp(a.x, b.x, grow)} y2={lerp(a.y, b.y, grow)}
              stroke={c.accent} strokeWidth={9} strokeLinecap="round"/>
          </g>;
        })}
        {nodes.map((name, i) => {
          const { x, y } = at(i);
          const done = cursor >= i + .16;
          const active = !done && cursor >= i - .02;
          const pop = easeOutCubic(clamp((cursor - i + .8) / .7));
          return <g key={name} opacity={clamp(pop * 2)}>
            <rect x={x - box / 2} y={y - box / 2} width={box} height={box} rx={box * .26}
              fill={done ? c.accent : active ? c.accentSoft : c.surfaceAlt}
              stroke={active || done ? c.accent : c.stroke} strokeWidth={3}/>
            {done
              ? <path d={`M${x - box * .2} ${y}l${box * .13} ${box * .14}l${box * .26} -${box * .28}`} fill="none"
                stroke={c.bg} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round"/>
              : <text x={x} y={y + box * .13} fontSize={box * .46} fontWeight={900}
                fill={active ? c.accent : c.inkMuted}>{String(i + 1)}</text>}
            {tall
              ? <Label x={x + box * .86} y={y} width={w * .4} size={30}>{name}</Label>
              : <Label x={x} y={y + box * .86} width={box * 1.6} size={28}>{name}</Label>}
          </g>;
        })}
        {travel > 0 && travel < 1 && <circle cx={pulse.x} cy={pulse.y} r={16} fill={c.highlight}
          stroke={c.inkPrimary} strokeWidth={3}/>}
      </g>
    </svg>
  );
}

export default Preview;