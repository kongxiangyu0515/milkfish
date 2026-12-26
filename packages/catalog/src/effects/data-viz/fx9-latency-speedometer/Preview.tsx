import React from "react";
import { clamp, easeOutCubic, lerp, resolvePhaseProgress, staggerProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { split } from "../fields";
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
  const { title, ceiling, dials } = parsed.data;
  const readings = dials.map(row => {
    const [label, value] = split(row);
    return { label: label!, ms: Number(value), frac: clamp(Number(value) / ceiling) };
  });
  const a = readings[0]!, b = readings[1]!;
  const tag = (ms: number) => ms === a.ms && ms === b.ms ? (locale === "en" ? "Even" : "持平") : ms === a.ms && a.ms < b.ms ? (locale === "en" ? "Faster" : "更快")
    : ms === a.ms ? (locale === "en" ? "Slower" : "偏慢") : ms === b.ms && b.ms < a.ms ? (locale === "en" ? "Faster" : "更快") : (locale === "en" ? "Slower" : "偏慢");
  const r = Math.min(w * .2, h * .28), cy = h * .54;
  const arc = (cx: number) => `M${cx - r} ${cy} A${r} ${r} 0 0 1 ${cx + r} ${cy}`;
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%"
      className={className} fontFamily="Arial, sans-serif" fontWeight={600} textAnchor="middle" fill={c.inkPrimary}>
      <rect width={width} height={height} fill={c.bg}/>
      <g transform={`scale(${scale})`} opacity={easeOutCubic(enter) * (1 - exit ** 2)}>
        <rect x={w * .06} y={h * .06} width={w * .88} height={h * .88} rx={32} fill={c.surface} stroke={c.stroke}/>
        <text x={w / 2} y={h * .15} fontSize={42} fontWeight={700}>{title}</text>
        {readings.map((d, i) => {
          const cx = w * (i ? .72 : .28);
          const p = easeOutCubic(staggerProgress(hold, i, 2, .45));
          return <g key={d.label}>
            <path d={arc(cx)} stroke={c.surfaceAlt} strokeWidth={26} strokeLinecap="round" fill="none"/>
            <path d={arc(cx)} stroke={i ? c.accentAlt : c.accent} strokeWidth={26} strokeLinecap="round" fill="none"
              pathLength={1000} strokeDasharray={`${1000 * d.frac * p} 1000`}/>
            {[0, .25, .5, .75, 1].map(f => {
              const ang = Math.PI * (1 + f);
              return <line key={f} x1={cx + Math.cos(ang) * (r + 22)} y1={cy + Math.sin(ang) * (r + 22)}
                x2={cx + Math.cos(ang) * (r + 38)} y2={cy + Math.sin(ang) * (r + 38)}
                stroke={c.stroke} strokeWidth={4} opacity={clamp(p * 4)}/>;
            })}
            <g transform={`translate(${cx} ${cy}) rotate(${lerp(-90, 90, d.frac * p)})`} opacity={clamp(p * 3)}>
              <line y1={18} y2={-r * .72} stroke={c.inkPrimary} strokeWidth={9} strokeLinecap="round"/>
              <circle r={18} fill={c.inkPrimary}/>
              <circle r={8} fill={c.bg}/>
            </g>
            <text x={cx} y={cy + 78} fontSize={72} fontWeight={900} fill={c.inkPrimary}
              opacity={clamp(p * 2)}>{d.ms}</text>
            <text x={cx} y={cy + 116} fontSize={26} fill={c.inkMuted} opacity={clamp(p * 2)}>{locale === "en" ? " ms" : "毫秒"}</text>
            <text x={cx} y={cy + 174} fontSize={32} fill={c.inkSecondary}>{d.label}</text>
            <g opacity={clamp((p - .8) / .2)}>
              <rect x={cx - 92} y={cy + 192} width={184} height={56} rx={28} fill={i ? c.accentSoft : c.accent}/>
              <text x={cx} y={cy + 230} fontSize={28} fontWeight={700} fill={i ? c.inkPrimary : c.bg}>{tag(d.ms)}</text>
            </g>
          </g>;
        })}
      </g>
    </svg>
  );
}

export default Preview;