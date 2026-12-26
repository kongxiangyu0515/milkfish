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

  const rows = data.steps;
  const height = wide ? 364 : 110 + rows.length * 116;
  const stride = wide ? (width - 48) / rows.length : 116;
  const node = wide ? stride - 44 : width - 96;
  const body = rows.map((s, i) => {
    const p = reveal(i, rows.length);
    const active = i === Math.min(rows.length - 1, Math.floor(phase.holdProgress * rows.length / 0.6));
    return <g key={i} transform={`translate(${wide ? 24 + stride * (i + 0.5) : width / 2} ${wide ? 210 : 148 + stride * i})`} opacity={p}>
      {i > 0 && <path transform={wide ? `translate(${-stride / 2} 0)` : "translate(0 -58) rotate(90)"} d="M-14 0 H13 M4 -9 L13 0 L4 9" stroke={t.accent} strokeWidth={4} fill="none"/>}
      <rect x={-node / 2} y={wide ? -94 : -37} width={node} height={wide ? 188 : 74} rx={18} fill={active ? t.inkPrimary : t.surfaceAlt}/>
      {title("0" + (i + 1), wide ? 0 : -240, wide ? -18 : 11, 70, 34, active ? t.surface : t.accent)}
      {title(s, wide ? 0 : 38, wide ? 44 : 11, node - (wide ? 16 : 150), 34, active ? t.surface : t.inkPrimary)}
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
    </g>
  </svg>;
}
