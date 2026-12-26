import React from "react";
import { clamp, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { fit } from "../../talking-head/type-layout";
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
    <text x={width / 2} y={height / 2} textAnchor="middle" fontSize={32} fill={c.inkPrimary}>No data</text>
  </svg>;
  const { title, stages, polarity } = parsed.data;
  const n = stages.length;
  const cx = w / 2, cy = h * .55;
  const r = Math.min(w * .24, h * .33);
  const dir = polarity === "positive" ? 1 : -1;
  const sweep = easeOutCubic(clamp((hold - .02) / .62));
  const arrowAngle = dir * 360 * sweep;
  const ring = (rr: number) => `M${cx + rr} ${cy} A${rr} ${rr} 0 1 ${dir > 0 ? 1 : 0} ${cx - rr} ${cy}`
    + ` A${rr} ${rr} 0 1 ${dir > 0 ? 1 : 0} ${cx + rr} ${cy}`;
  const ax = cx + Math.cos((arrowAngle * Math.PI) / 180) * r;
  const ay = cy + Math.sin((arrowAngle * Math.PI) / 180) * r;
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} textAnchor="middle" fill={c.inkPrimary}>
      <rect width={width} height={height} fill={c.bg}/>
      <g transform={`scale(${scale})`} opacity={easeOutCubic(enter) * (1 - exit ** 2)}>
        <rect x={w * .06} y={h * .06} width={w * .88} height={h * .88} rx={32} fill={c.surface} stroke={c.stroke}/>
        <text x={w / 2} y={h * .13} fontSize={40} fontWeight={700}>{title}</text>
        <path d={ring(r)} stroke={c.surfaceAlt} strokeWidth={16} fill="none" strokeLinecap="round"/>
        <path d={ring(r)} stroke={polarity === "positive" ? c.accent : c.accentAlt} strokeWidth={16} fill="none"
          strokeLinecap="round" pathLength={1000} strokeDasharray={`${1000 * sweep} 1000`}/>
        {sweep > 0 && sweep < 1 && <g transform={`translate(${ax} ${ay}) rotate(${arrowAngle + 90 * dir})`}>
          <path d="M-14 -12L14 0L-14 12Z" fill={c.inkPrimary}/>
        </g>}
        {stages.map((stage, i) => {
          const ang = ((dir * (360 / n) * i) * Math.PI) / 180;
          const x = cx + Math.cos(ang) * r, y = cy + Math.sin(ang) * r;
          const reached = sweep * n >= i + .25;
          const pop = easeOutCubic(clamp(sweep * n * 1.6 - i));
          return <g key={stage} transform={`translate(${x} ${y})`}>
            <circle r={58 * (.6 + .4 * pop)} fill={reached ? c.accentSoft : c.surface}
              stroke={reached ? c.accent : c.stroke} strokeWidth={4}/>
            <text y={-10} fontSize={26} fill={c.inkMuted} opacity={.9}>{locale === "en" ? "Ch. " : "第"}{String(i + 1)}{locale === "en" ? " stops" : "站"}</text>
            <text y={26} fontSize={fit(stage, 96, 27)} fill={c.inkPrimary}>{stage}</text>
          </g>;
        })}
        <g transform={`translate(${cx} ${cy})`} opacity={clamp((sweep - .55) / .45)}>
          <circle r={78} fill={polarity === "positive" ? c.accent : c.accentAlt}/>
          <text y={-12} fontSize={44} fontWeight={900} fill={c.bg}>{polarity === "positive" ? "+" : "−"}</text>
          <text y={42} fontSize={26} fill={c.bg}>{polarity === "positive" ? (locale === "en" ? "Positive loop" : "正反馈") : (locale === "en" ? "Negative loop" : "负反馈")}</text>
        </g>
      </g>
    </svg>
  );
}

export default Preview;