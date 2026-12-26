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

  const rows = data.models.map(row => row.split("=").map(s => s.trim()));
  const height = 180 + rows.length * 104;
  const col = (width - 48) / 4;
  const headers = [(locale === "en" ? "Model" : "模型"), (locale === "en" ? "Speed (tok/s) ↑" : "速度 tok/s ↑"), (locale === "en" ? "CNY/M tokens ↓" : "元/百万 token ↓"), (locale === "en" ? "Accuracy % ↑" : "准确率 % ↑")];
  const body = <>
    {headers.map((s, j) => <g key={j}>{title(s, 24 + col * (j + 0.5), 138, col - 10, 26, t.inkSecondary)}</g>)}
    {rows.map((row, i) => {
      const p = reveal(i, rows.length);
      const active = data.winner === i + 1;
      return <g key={i} transform={`translate(24 ${164 + 104 * i})`} opacity={p}>
        <rect width={width - 48} height={94} rx={16} fill={t.surfaceAlt} stroke={active ? t.accent : t.stroke} strokeWidth={active ? 3 : 1}/>
        {row.map((s, j) => {
          const max = j === 0 ? 1 : Math.max(...rows.map(r => Number(r[j])), 0.01);
          return <g key={j} transform={`translate(${j * col} 0)`}>
            {title(s, col / 2, active && !j ? 38 : j ? 46 : 59, col - 16, 34)}
            {j > 0 && <>
              <rect x={14} y={64} width={col - 28} height={10} rx={5} fill={t.stroke}/>
              <rect x={14} y={64} width={(col - 28) * p * Number(s) / max} height={10} rx={5} fill={j === 2 ? t.accentAlt : t.accent}/>
            </>}
            {!j && active && <>
              <rect x={col / 2 - 47} y={48} width={94} height={35} rx={17} fill={t.inkPrimary}/>
              {title((locale === "en" ? "Winner" : "胜出"), col / 2, 74, 84, 24, t.surface)}
            </>}
          </g>;
        })}
      </g>;
    })}
  </>;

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
