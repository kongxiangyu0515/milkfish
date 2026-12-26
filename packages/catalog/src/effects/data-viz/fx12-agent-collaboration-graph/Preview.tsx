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
  const { title, agents } = parsed.data;
  const n = agents.length;
  const cx = w / 2;
  const cy = tall ? h * .5 : h * .56;
  const radius = Math.min(w * .3, h * .3);
  const rx = tall ? radius : radius * 1.45;
  const ry = tall ? radius * 1.5 : radius;
  const opened = easeOutCubic(clamp(enter * 1.2));
  const cursor = clamp((hold - .06) / .8) * n;
  const hub = Math.min(w * .17, h * .19);
  const at = (i: number) => {
    const angle = -Math.PI / 2 + (i * Math.PI * 2) / n;
    return { x: cx + Math.cos(angle) * rx * opened, y: cy + Math.sin(angle) * ry * opened };
  };
  const lead = Math.min(n - 1, Math.floor(clamp(cursor, 0, n - 1)));
  const step = clamp(cursor - lead);
  const target = at(lead);
  const pulseAt = { x: lerp(cx, target.x, step), y: lerp(cy, target.y, step) };
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} textAnchor="middle" fill={c.inkPrimary}>
      <rect width={width} height={height} fill={c.bg}/>
      <g transform={`scale(${scale})`} opacity={easeOutCubic(enter) * (1 - exit ** 2)}>
        <rect x={w * .05} y={h * .06} width={w * .9} height={h * .88} rx={30} fill={c.surface} stroke={c.stroke}/>
        <Label x={cx} y={h * .14} width={w * .74} size={38}>{title}</Label>
        {agents.map((name, i) => {
          const spot = at(i);
          const grow = easeOutCubic(clamp(cursor - i + .7));
          const done = clamp((cursor - i - .12) * 3);
          return <g key={name}>
            <line x1={cx} y1={cy} x2={spot.x} y2={spot.y} stroke={c.stroke} strokeWidth={7} strokeLinecap="round"/>
            <line x1={cx} y1={cy} x2={lerp(cx, spot.x, grow)} y2={lerp(cy, spot.y, grow)}
              stroke={c.accent} strokeWidth={7} strokeLinecap="round"/>
            <circle cx={spot.x} cy={spot.y} r={Math.min(w * .072, h * .078)}
              fill={done > .5 ? c.accentSoft : c.surfaceAlt} stroke={done > .5 ? c.accent : c.stroke} strokeWidth={3}/>
            <Label x={spot.x} y={spot.y + Math.min(w * .072, h * .078) + 30}
              width={tall ? w * .36 : w * .2} size={26}>{name}</Label>
          </g>;
        })}
        <circle cx={cx} cy={cy} r={hub * .52 + hub * .2 * clamp(hold * 2)} fill="none" stroke={c.highlight}
          strokeWidth={3} opacity={.45}/>
        <circle cx={cx} cy={cy} r={hub * .52} fill={c.accent}/>
        <text x={cx} y={cy + hub * .16} fontSize={hub * .38} fontWeight={800} fill={c.bg}>{String(n)}</text>
        {cursor < n && <circle cx={pulseAt.x} cy={pulseAt.y} r={11} fill={c.highlight}
          stroke={c.inkPrimary} strokeWidth={2}/>}
      </g>
    </svg>
  );
}

export default Preview;