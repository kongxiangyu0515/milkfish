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

  const rows = data.plans.map((row, i) => ({ original: i + 1, cells: row.split("=").map(s => s.trim()) }))
    .filter(row => row.cells.slice(1).some(s => !/^[—–-]*$/.test(s)));
  const count = rows.length;
  const target = Math.max(0, rows.findIndex(row => row.original === data.highlight));
  const cursor = phase.holdProgress * count / 0.82;
  const step = Math.min(count, Math.floor(cursor));
  const current = step === count ? target : step;
  const move = easeOutCubic(clamp((cursor - step) / 0.4));
  const from = Math.max(0, step - 1);
  const focus = from + (current - from) * move;
  const sweep = clamp((phase.holdProgress - 0.55) / 0.32);
  const height = 245 + rows.length * 104;
  const col = (width - 48) / 4;
  const headers = [(locale === "en" ? "Plan" : "方案"), (locale === "en" ? "First withdrawal" : "起提时间"), (locale === "en" ? "Annual amount" : "每年提取"), (locale === "en" ? "Term" : "提取期限")];
  const body = <>
    {headers.map((s, j) => <g key={j}>{title(s, 24 + col * (j + 0.5), 138, col - 10, 26, t.inkSecondary)}</g>)}
    {count > 0 && <g transform={`translate(24 ${164 + 104 * focus})`} opacity={reveal(0,count)}>
      <rect width={width-48} height={94} rx={16} fill={t.accentSoft} stroke={t.accent} strokeWidth={3}/>
      <path d={`M${42 + sweep*(width-118)} 6l-26 82`} stroke={t.highlight} strokeWidth={24} opacity={Math.sin(Math.PI*sweep)*.6}/>
    </g>}
    {rows.map(({cells, original}, i) => {
      const selected = i === current;
      const column = !/^[—–-]*$/.test(cells[2]!) ? 2 : cells.findIndex((s,j) => j > 0 && !/^[—–-]*$/.test(s));
      return <g key={original} transform={`translate(24 ${164 + 104 * i})`} opacity={reveal(i, count)}>
        <rect width={width - 48} height={94} rx={16} fill="none" stroke={t.stroke}/>
        {cells.map((s,j) => {
          const zoom = selected && j === column ? 1 + 0.28 * move : 1;
          return <g key={j} transform={`translate(${(j+.5)*col} 47) scale(${zoom})`}>
            {zoom > 1 && <rect x={-col*.38} y={-29} width={col*.76} height={58} rx={12}
              fill={t.surface} stroke={t.accent} strokeWidth={1.6}/>}
            {title(s, 0, 10, j === column ? col*.73 : col - 16, 32, zoom > 1 ? t.accent : t.inkPrimary)}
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
      <rect x={24} y={height - 68} width={width - 48} height={48} rx={14} fill={t.surfaceAlt}/>
      {title((locale === "en" ? "Example only · See contract for terms" : "虚构示例 · 提取条件以合同为准"), width / 2, height - 35, width - 76, 25, t.inkSecondary)}
    </g>
  </svg>;
}
