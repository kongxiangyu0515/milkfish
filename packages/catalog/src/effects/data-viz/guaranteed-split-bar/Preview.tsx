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

  const height = 536;
  const colors = [t.accent, t.accentAlt, t.inkMuted];
  const body = data.shares.map((share, i, rows) => {
    const p = reveal(i, 3);
    const unit = (width - 80) / 100;
    const start = rows.slice(0, i).reduce((sum, n) => sum + Number(n), 0);
    return <g key={i} opacity={p}>
      <rect x={40 + unit * start} y={116} width={unit * Number(share) * p} height={76} fill={colors[i]}/>
      <g transform={`translate(40 ${250 + i * 76})`}>
        <rect y={-21} width={23} height={23} rx={5} fill={colors[i]}/>
        {title([(locale === "en" ? "Base benefit" : "保证收益"), (locale === "en" ? "Reversionary bonus" : "归原红利"), (locale === "en" ? "Terminal bonus" : "终期红利")][i] ?? "", 135, 0, 185, 34)}
        {title(i ? (locale === "en" ? "Variable" : "非保证") : (locale === "en" ? "Fixed" : "保证"), width * 0.51, 0, 128, 28, t.inkSecondary)}
        {title(share + "%", width - 163, 3, 166, 40)}
      </g>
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
      {title((locale === "en" ? "Illustration · Both bonuses may vary" : "模拟占比 · 归原及终期红利均非保证"), width / 2, height - 35, width - 76, 25, t.inkSecondary)}
    </g>
  </svg>;
}
