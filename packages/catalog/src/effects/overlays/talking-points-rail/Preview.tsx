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
  const width = wide ? 480 : 700;
  const reveal = (i: number, n: number) => easeOutCubic(clamp((phase.holdProgress - i * 0.6 / n) / 0.15));
  const title = (s: string, x: number, y: number, span: number, size: number, fill = t.inkPrimary) =>
    <text x={x} y={y} fill={fill} fontSize={Math.min(size, span / Array.from(s).length)}>{s}</text>;

  const rows = data.points;
  const height = 96 + Math.ceil(rows.length / (wide ? 1 : 2)) * 78;
  const cell = (width - 2 * 18 + 8) / (wide ? 1 : 2);
  const body = rows.map((s, i) => {
    const p = reveal(i, rows.length);
    return <g key={i} opacity={p} transform={`translate(${18 + (wide ? 0 : i % 2 * cell)} ${88 + (wide ? i : Math.floor(i / 2)) * 78 + 12 * (1 - p)})`}>
      <rect width={cell - 8} height={66} rx={16} fill={t.surfaceAlt}/>
      <circle cx={34} cy={33} r={19} fill={t.inkPrimary}/>
      <path d="M24 33 l7 7 13 -15" fill="none" stroke={t.surface} strokeWidth={4} pathLength={1} strokeDasharray={1} strokeDashoffset={1 - p}/>
      {title(s, cell / 2 + 22, 43, cell - 84, 30)}
    </g>;
  });

  const available = h * Math.min(contentHeight, portrait ? 0.82 : 1);
  const scale = Math.min(1, available * 0.9 / height);
  const x = wide ? 60 : ((portrait ? w * 0.86 : w) - width * scale) / 2;
  const y = !wide ? Math.min(48, available * 0.06) : (available - height * scale) / 2;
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
