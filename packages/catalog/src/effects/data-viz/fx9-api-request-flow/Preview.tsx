import React from "react";
import { clamp, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { paramsSchema, type Params } from "./schema";
import { fit } from "../../talking-head/type-layout";

export function Preview({ timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const { width, height, viewBox } = getViewport(aspectRatio);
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
  const { client, server, steps, reply } = parsed.data;
  const xA = w * .16, xB = w * .84, midY = h * .46;
  const trip = clamp((hold - .05) / .9);
  const outward = Math.min(1, trip * 2);
  const back = clamp((trip - .5) * 2);
  const dotX = xA + (xB - xA) * (outward - back);
  const node = (x: number, label: string) => (
    <g transform={`translate(${x} ${midY})`}>
      <rect x={-90} y={-46} width={180} height={92} rx={20} fill={c.accentSoft} stroke={c.accent} strokeWidth={3}/>
      <text y={10} fontSize={fit(label, 150, 34)} fill={c.inkPrimary}>{label}</text>
    </g>
  );
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} textAnchor="middle" fill={c.inkPrimary}>
      <rect width={width} height={height} fill={c.bg}/>
      <g transform={`scale(${scale})`} opacity={easeOutCubic(enter) * (1 - exit ** 2)}>
        <rect x={w * .06} y={h * .06} width={w * .88} height={h * .88} rx={32} fill={c.surface} stroke={c.stroke}/>
        <line x1={xA + 90} y1={midY} x2={xB - 90} y2={midY} stroke={c.stroke} strokeWidth={4}/>
        {node(xA, client)}
        {node(xB, server)}
        <g transform={`translate(0 ${midY - 34})`}>
          <path d={`M${xA + 90} 0 L${xB - 90} 0`} stroke={c.accent} strokeWidth={3}
            strokeDasharray="2 10" opacity={outward}/>
          <circle cx={dotX} cy={0} r={back > 0 ? 9 : 11} fill={back > 0 ? c.success : c.accent}
            opacity={trip > 0 && trip < 1 ? 1 : 0}/>
        </g>
        {steps.map((s, i) => {
          const p = clamp(outward * steps.length - i);
          return <text key={s} x={xA + 90 + (xB - xA - 180) * (i + .5) / steps.length} y={midY - 66}
            fontSize={fit(s, (xB - xA - 180) / steps.length, 24)} fill={c.inkSecondary} opacity={clamp(p * 3)}>{s}</text>;
        })}
        <text x={(xA + xB) / 2} y={midY + 66} fontSize={fit(reply, w * .3, 26)} fill={c.inkMuted} opacity={back}>
          {back > 0 ? reply : ""}</text>
      </g>
    </svg>
  );
}

export default Preview;
