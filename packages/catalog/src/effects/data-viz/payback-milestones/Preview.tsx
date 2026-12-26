import React from "react";
import { clamp, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import type { EffectPreviewProps } from "../../../core";
import { paramsSchema, type Params } from "./schema";

export function Preview({ locale, timeMs, durationMs, timing, aspectRatio, palette, params,
  transparentBg, contentHeight = 1, className }: EffectPreviewProps<Params>) {
  const phase = resolvePhaseProgress(timeMs, durationMs, timing);
  const t = palette.tokens;
  const input = paramsSchema.safeParse(params);
  const wide = aspectRatio === "16:9";
  const portrait = aspectRatio === "9:16";
  const w = wide ? 1600 : 900, h = portrait ? 1600 : 900;
  if (!input.success) return (
    <svg xmlns="http://www.w3.org/2000/svg" className={className} width="100%" height="100%" viewBox={`0 0 ${w} ${h}`}>
      <text x="50%" y="50%" textAnchor="middle" fontSize={36} fill={t.inkSecondary}>{locale === "en" ? "Invalid input" : "参数无效"}</text>
    </svg>
  );
  const data = input.data;
  const width = wide ? 1260 : 700;
  const reveal = (i: number, n: number) => easeOutCubic(clamp((phase.holdProgress - i * 0.6 / n) / 0.15));
  const title = (s: string, x: number, y: number, span: number, size: number, fill = t.inkPrimary) =>
    <text x={x} y={y} fill={fill} fontSize={Math.min(size, span / Array.from(s).length)}>{s}</text>;

  const rows = data.metrics;
  const height = wide ? 400 : 180 + rows.length * 108;
  const stride = wide ? (width - 60) / rows.length : 108;
  const body = rows.map((row, i) => {
    const [label = "", value = ""] = row.split("=").map(s => s.trim());
    const age = phase.holdProgress * rows.length / 0.6 - i;
    const active = age >= 0 && (age < 1 || i === rows.length - 1);
    const pulse = clamp(age / 1.2);
    const p = reveal(i, rows.length);
    const x = wide ? 30 + stride * (i + 0.5) : 60;
    const y = wide ? 207 : 150 + stride * i;
    return <g key={i} transform={`translate(${x} ${y})`} opacity={p}>
      {i > 0 && <path d={wide ? `M${-stride+17} 0 C${-stride*.6} 0 ${-stride*.36} -36 -16 0` :
        `M0 ${-stride+17} C0 -68 26 -52 0 -16`} fill="none" stroke={t.accent} strokeWidth={5}
        strokeLinecap="round" pathLength={1000} strokeDasharray="1000" strokeDashoffset={1000*(1-p)}/>}
      <circle r={18 + 22 * pulse} fill="none" stroke={t.accent} strokeWidth={3} opacity={1 - pulse}/>
      <rect x={wide ? -stride/2+6 : 333} y={wide ? 39 : -37} width={wide ? stride-12 : 284}
        height={74} rx={20} fill={active ? t.accentSoft : t.surfaceAlt} />
      <circle r={active ? 19 : 12} fill={active ? t.accent : t.inkSecondary} stroke={t.surface} strokeWidth={5}/>
      {title(label, wide ? 0 : 200, wide ? -48 : 10, wide ? stride - 16 : 234, 30, t.inkSecondary)}
      {title(value, wide ? 0 : 475, wide ? 87 : 14, wide ? stride - 16 : 264, 46, active ? t.accent : t.inkPrimary)}
    </g>;
  });

  const available = h * Math.min(contentHeight, portrait ? 0.82 : 1);
  const scale = Math.min(1, available * 0.9 / height);
  const x = ((portrait ? w * 0.86 : w) - width * scale) / 2;
  const y = (available - height * scale) / 2;
  return <svg xmlns="http://www.w3.org/2000/svg" className={className} width="100%" height="100%"
    viewBox={`0 0 ${w} ${h}`} textAnchor="middle" fontFamily="system-ui, sans-serif" fontWeight={700}>
    {!transparentBg && <rect width={w} height={h} fill={t.bg}/>}
    <g transform={`translate(${x} ${y}) scale(${scale})`} opacity={easeOutCubic(phase.enterProgress) * (1 - phase.exitProgress ** 2)}>
      <rect width={width} height={height} rx={28} fill={t.surface} stroke={t.stroke} strokeWidth={2}/>
      <rect x={26} y={26} width={8} height={40} rx={4} fill={t.accent}/>
      {title(data.heading, width / 2, 60, width - 90, 40)}
      {body}
      <rect x={24} y={height - 68} width={width - 48} height={48} rx={14} fill={t.surfaceAlt}/>
      {title((locale === "en" ? "Simulation only · Payback and totals may vary" : "模拟示例 · 回本时间及累计值不构成承诺"), width / 2, height - 35, width - 76, 25, t.inkSecondary)}
    </g>
  </svg>;
}
