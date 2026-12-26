import React, { useId } from "react";
import { clamp, easeInCubic, easeOutBack, easeOutCubic, resolvePhaseProgress, staggerProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { fit } from "../../talking-head/type-layout";
import { paramsSchema, defaultParams, type Params } from "./schema";

type Row = { name: string; a: number; b: number };

function parseRows(rows: string[]): Row[] {
  return rows.flatMap(row => {
    const parts = row.split(",").map(part => part.trim());
    const a = Number(parts[1]), b = Number(parts[2]);
    if (parts.length !== 3 || !parts[0] || !Number.isFinite(a) || !Number.isFinite(b)) return [];
    return [{ name: parts[0]!, a, b }];
  });
}

const trim = (value: number) => String(Number(value.toFixed(2)));

export function Preview({ locale, timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const rawId = useId();
  const uid = "fx10scc" + rawId.replace(/[^a-zA-Z0-9]/g, "");
  const { width, height, viewBox, isPortrait: tall } = getViewport(aspectRatio);
  const scale = Math.min(width, height) / 1000;
  const w = width / scale, h = height / scale;
  const c = palette.tokens;
  const { enterProgress: enter, holdProgress: hold, exitProgress: exit } =
    resolvePhaseProgress(timeMs, durationMs, timing);
  const parsed = paramsSchema.safeParse(params);
  if (!parsed.success) return <svg viewBox={viewBox} className={className}>
    <rect width={width} height={height} fill={c.bg} />
    <text x={width / 2} y={height / 2} textAnchor="middle" fontSize={32} fill={c.inkPrimary}>No data</text>
  </svg>;
  const { title, productA, productB } = parsed.data;
  const rows = parseRows(parsed.data.rows);

  const cardW = tall ? w * 0.86 : w * 0.74;
  const rowH = tall ? 96 : 76;
  const headH = tall ? 140 : 118;
  const footH = tall ? 84 : 72;
  const cardH = headH + rowH * Math.max(1, rows.length) + footH;
  const x = (w - cardW) / 2, y = (h - cardH) / 2;
  const halfW = cardW / 2;
  const fade = easeOutCubic(enter) * (1 - clamp(exit) ** 2);
  const divider = easeOutCubic(clamp(enter * 1.3));

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} fill={c.inkPrimary}>
      <defs>
        <clipPath id={`${uid}-card`}>
          <rect x={x} y={y} width={cardW} height={cardH} rx={28} />
        </clipPath>
      </defs>
      <rect width={width} height={height} fill={c.bg} />
      <g transform={`scale(${scale})`} opacity={fade}>
        <g opacity={clamp(enter * 1.6)}>
          <rect x={x} y={y - (tall ? 76 : 62)} width={Math.min(cardW * 0.6, 420)} height={tall ? 50 : 42} rx={tall ? 25 : 21} fill={c.accent} />
          <text x={x + Math.min(cardW * 0.6, 420) / 2} y={y - (tall ? 42 : 34)} fontSize={tall ? 26 : 22} fontWeight={800} fill={c.bg} textAnchor="middle">{title}</text>
        </g>
        <rect x={x} y={y} width={cardW} height={cardH} rx={28} fill={c.surface} stroke={c.stroke} strokeWidth={2.2} />
        <g clipPath={`url(#${uid}-card)`}>
          <rect x={x} y={y} width={halfW} height={headH} fill={c.surfaceAlt} />
          <rect x={x + halfW} y={y} width={halfW} height={headH} fill={c.accentSoft} />
          <g opacity={clamp(enter * 1.4)}>
            <text x={x + halfW / 2} y={y + headH * 0.66} fontSize={tall ? 30 : 27} fontWeight={800} fill={c.inkPrimary} textAnchor="middle">{productA}</text>
            <text x={x + halfW * 1.5} y={y + headH * 0.66} fontSize={tall ? 30 : 27} fontWeight={800} fill={c.inkPrimary} textAnchor="middle">{productB}</text>
          </g>
          {rows.map((row, i) => {
            const p = easeOutCubic(clamp(staggerProgress(clamp(hold * 2.4), i, rows.length, 0.4)));
            const rowY = y + headH + rowH * i;
            const aWin = row.a > row.b, bWin = row.b > row.a;
            const pulse = 1 + 0.12 * Math.max(0, Math.sin(Math.PI * clamp((hold - i * 0.08 - 0.2) / 0.18)));
            return (
              <g key={row.name} opacity={clamp(p * 1.5)} transform={`translate(0 ${(1 - p) * 16})`}>
                <rect x={x} y={rowY} width={cardW} height={rowH} fill={i % 2 === 0 ? c.bg : c.surface} opacity={0.7} />
                <rect x={x + cardW / 2 - (Array.from(row.name).length * (tall ? 24 : 22)) / 2 - 10} y={rowY + rowH / 2 - (tall ? 18 : 16)}
                  width={Array.from(row.name).length * (tall ? 24 : 22) + 20} height={tall ? 36 : 32} rx={10} fill={i % 2 === 0 ? c.bg : c.surface} />
                <text x={x + cardW / 2} y={rowY + rowH / 2 + 8} fontSize={tall ? 24 : 22} fill={c.inkSecondary} textAnchor="middle">{row.name}</text>
                <g transform={`translate(${x + halfW / 2} ${rowY + rowH / 2}) scale(${aWin ? pulse : 1})`}>
                  {aWin && <rect x={-halfW * 0.42} y={-rowH * 0.34} width={halfW * 0.84} height={rowH * 0.68} rx={12} fill={c.accentSoft} />}
                  <text y={9} fontSize={tall ? 30 : 27} fontWeight={800} fill={aWin ? c.accent : c.inkPrimary} textAnchor="middle">{trim(row.a)}</text>
                </g>
                <g transform={`translate(${x + halfW * 1.5} ${rowY + rowH / 2}) scale(${bWin ? pulse : 1})`}>
                  {bWin && <rect x={-halfW * 0.42} y={-rowH * 0.34} width={halfW * 0.84} height={rowH * 0.68} rx={12} fill={c.accentSoft} />}
                  <text y={9} fontSize={tall ? 30 : 27} fontWeight={800} fill={bWin ? c.accent : c.inkPrimary} textAnchor="middle">{trim(row.b)}</text>
                </g>
              </g>
            );
          })}
          <rect x={x + cardW / 2 - 1} y={y + 12} width={2} height={(cardH - 24) * divider} fill={c.accent} opacity={0.8} />
          <g transform={`translate(${x + cardW / 2} ${y + headH * 0.5})`} opacity={clamp((enter - 0.35) * 2)}>
            <rect x={-34} y={-17} width={68} height={34} rx={17} fill={c.accent} />
            <text y={6} fontSize={tall ? 20 : 18} fontWeight={800} fill={c.bg} textAnchor="middle">{locale === "en" ? "Compare" : "对比"}</text>
          </g>
          <g opacity={clamp((hold - 0.4) / 0.3)}>
            <rect x={x + 20} y={y + cardH - footH + 12} width={cardW - 40} height={footH - 34} rx={14} fill={c.accent} opacity={0.12} />
            <text x={x + cardW / 2} y={y + cardH - footH / 2 - 2} fontSize={tall ? 24 : 21} fill={c.accent} textAnchor="middle" fontWeight={800}>{locale === "en" ? "Best value highlighted in each row" : "逐项对比，更优数值已高亮"}</text>
          </g>
        </g>
      </g>
    </svg>
  );
}

export default Preview;