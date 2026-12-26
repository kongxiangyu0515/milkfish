import React from "react";
import { clamp, easeInCubic, easeOutCubic, resolvePhaseProgress, staggerProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { paramsSchema, defaultParams, type Params } from "./schema";

const thousands = (value: number) => String(Math.round(value)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");

export function Preview({ locale, timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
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
  const { topic, items } = parsed.data;

  const panelW = tall ? w * 0.88 : w * 0.62;
  const rowH = tall ? 108 : 84;
  const headerH = tall ? 104 : 88;
  const panelH = headerH + rowH * items.length + (tall ? 34 : 26);
  const x = (w - panelW) / 2, y = (h - panelH) / 2;
  const slideOut = easeInCubic(clamp(exit)) * panelW * 0.35;
  const fade = easeOutCubic(clamp(enter * 1.4)) * (1 - clamp(exit) ** 2);
  const beat = clamp(hold);
  const clock = clamp(timeMs, 0, durationMs) / 1000;
  const heatBase = [96, 88, 79, 64, 52];
  const arrow = Math.sin(clock * 4.4) * 3.2;

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} fill={c.inkPrimary}>
      <rect width={width} height={height} fill={c.bg} />
      <g transform={`scale(${scale})`} opacity={fade}>
        <g transform={`translate(${slideOut} 0)`}>
          <rect x={x} y={y} width={panelW} height={panelH} rx={28} fill={c.surface} stroke={c.stroke} strokeWidth={2.2} />
          <rect x={x} y={y} width={panelW} height={headerH} rx={28} fill={c.surfaceAlt} />
          <rect x={x} y={y + headerH - 28} width={panelW} height={28} fill={c.surfaceAlt} />
          <g transform={`translate(${x + 30} ${y + headerH / 2})`}>
            <circle cx={22} cy={0} r={22} fill={c.accent} />
            <path d="M12 -4 C12 -14 18 -18 22 -22 C26 -18 32 -14 32 -4 C32 6 28 12 22 12 C16 12 12 6 12 -4 Z" fill={c.bg} opacity={0.9} />
            <text x={58} y={9} fontSize={tall ? 32 : 28} fontWeight={800} fill={c.inkPrimary} textAnchor="start">{locale === "en" ? "Trending now" : "实时热搜"}</text>
            <text x={panelW - 60} y={8} fontSize={tall ? 22 : 20} fill={c.accent} textAnchor="end">{topic}</text>
          </g>
          {items.map((item, i) => {
            const p = easeOutCubic(clamp(staggerProgress(clamp(hold * 2.4), i, items.length, 0.4)));
            const rowY = y + headerH + rowH * i;
            const top = i === 0;
            const heat = heatBase[i] ?? 50;
            const wobble = 0.86 + 0.14 * Math.sin(clock * 3.1 + i * 1.7);
            const barW = (panelW - 270) * (heat / 100) * wobble * easeOutCubic(clamp((hold - 0.06 * i) / 0.4));
            return (
              <g key={item} opacity={clamp(p * 1.3)} transform={`translate(${(1 - p) * 34} 0)`}>
                <rect x={x + 12} y={rowY + 8} width={panelW - 24} height={rowH - 16} rx={16}
                  fill={top ? c.accentSoft : c.bg} opacity={top ? 0.9 : 0.55} />
                <text x={x + 46} y={rowY + rowH / 2 + 10} fontSize={tall ? 28 : 25} fontWeight={800}
                  fill={top ? c.accent : c.inkMuted} textAnchor="middle">{i + 1}</text>
                <text x={x + 80} y={rowY + rowH / 2 + 9} fontSize={tall ? 27 : 24}
                  fill={top ? c.inkPrimary : c.inkSecondary} textAnchor="start">{item}</text>
                <rect x={x + 84} y={rowY + rowH - 26} width={panelW - 270} height={7} rx={3.5} fill={c.stroke} opacity={0.22} />
                <rect x={x + 84} y={rowY + rowH - 26} width={barW} height={7} rx={3.5} fill={top ? c.accent : c.accentAlt} />
                <g transform={`translate(${x + panelW - 168} ${rowY + rowH / 2 + arrow})`}>
                  <path d="M0 -10 L10 6 L-10 6 Z" fill={top ? c.accent : c.accentAlt} />
                </g>
                <text x={x + panelW - 38} y={rowY + rowH / 2 + 8} fontSize={tall ? 22 : 20} fill={c.inkMuted} textAnchor="end">
                  {thousands(128000 + i * 21400 + Math.round(barW * 3))}
                </text>
              </g>
            );
          })}
          <g opacity={clamp(beat * 3)}>
            <rect x={x + 24} y={y + panelH - 18} width={(panelW - 48) * clamp(beat)} height={5} rx={2.5} fill={c.accent} opacity={0.7} />
          </g>
        </g>
      </g>
    </svg>
  );
}

export default Preview;