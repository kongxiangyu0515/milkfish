import React from "react";
import { clamp, easeInCubic, easeOutCubic, resolvePhaseProgress, staggerProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { paramsSchema, defaultParams, type Params } from "./schema";

export function Preview({ locale, timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const { width, height, viewBox, isPortrait: tall } = getViewport(aspectRatio);
  const scale = Math.min(width, height) / 1000;
  const w = width / scale, h = height / scale;
  const c = palette.tokens;
  const { enterProgress: enter, holdProgress: hold, exitProgress: exit } = resolvePhaseProgress(timeMs, durationMs, timing);
  const parsed = paramsSchema.safeParse(params);
  if (!parsed.success) return <svg viewBox={viewBox} className={className}>
    <rect width={width} height={height} fill={c.bg} />
    <text x={width / 2} y={height / 2} textAnchor="middle" fontSize={32} fill={c.inkPrimary}>No data</text>
  </svg>;
  const { title, groups } = parsed.data;

  const panelW = tall ? w * 0.88 : w * 0.72;
  const panelH = tall ? h * 0.62 : h * 0.76;
  const x = (w - panelW) / 2, y = (h - panelH) / 2;
  const padX = panelW * 0.08, padTop = panelH * 0.24, padBottom = panelH * 0.2;
  const chartW = panelW - padX * 2;
  const chartH = panelH - padTop - padBottom;
  const max = Math.max(...groups.map(group => group.value), 1);
  const fade = easeOutCubic(enter) * (1 - clamp(exit) ** 2);
  const grow = 1 - easeInCubic(clamp(exit));
  const best = groups.reduce((bestIndex, group, i) => (group.value > groups[bestIndex]!.value ? i : bestIndex), 0);
  const gap = chartW / groups.length;
  const barW = gap * 0.52;

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} fill={c.inkPrimary}>
      <rect width={width} height={height} fill={c.bg} />
      <g transform={`scale(${scale})`} opacity={fade}>
        <rect x={x} y={y} width={panelW} height={panelH} rx={28} fill={c.surface} stroke={c.stroke} strokeWidth={2.2} />
        <text x={x + padX} y={y + (tall ? 64 : 54)} fontSize={tall ? 32 : 28} fontWeight={800} fill={c.inkPrimary} textAnchor="start" opacity={clamp(enter * 2)}>{title}</text>
        <text x={x + panelW - padX} y={y + (tall ? 64 : 54)} fontSize={tall ? 22 : 20} fill={c.accent} fontWeight={800} textAnchor="end" opacity={clamp((enter - 0.3) * 2)}>
          {`${locale === "en" ? "Highest density" : "最集中"} ${groups[best]!.label}`}
        </text>
        <g opacity={clamp(enter * 1.6)}>
          {[0, 0.5, 1].map(step => (
            <line key={step} x1={x + padX} y1={y + padTop + chartH * step} x2={x + padX + chartW} y2={y + padTop + chartH * step}
              stroke={c.stroke} strokeWidth={1.2} opacity={step === 1 ? 0.5 : 0.22} />
          ))}
        </g>
        {groups.map((group, i) => {
          const p = easeOutCubic(clamp(staggerProgress(clamp(hold * 2.4), i, groups.length, 0.4)));
          const hRatio = (group.value / max) * p * grow;
          const bh = chartH * hRatio;
          const bx = x + padX + gap * i + (gap - barW) / 2;
          const by = y + padTop + chartH - bh;
          const active = i === best;
          return (
            <g key={group.label}>
              <rect x={bx} y={y + padTop} width={barW} height={chartH} rx={barW * 0.22} fill={c.stroke} opacity={0.12} />
              {bh > 1 && <rect x={bx} y={by} width={barW} height={bh} rx={barW * 0.22} fill={active ? c.accent : c.accentAlt} opacity={active ? 1 : 0.55} />}
              {bh > 1 && <rect x={bx} y={by} width={barW} height={Math.min(bh, barW * 0.22)} rx={barW * 0.11} fill={active ? c.highlight : c.surface} opacity={active ? 0.35 : 0.5} />}
              <text x={bx + barW / 2} y={by - (tall ? 16 : 13)} fontSize={tall ? 24 : 21} fontWeight={800}
                fill={active ? c.accent : c.inkPrimary} textAnchor="middle">{`${Math.round(group.value * p)}%`}</text>
              <text x={bx + barW / 2} y={y + padTop + chartH + (tall ? 40 : 34)} fontSize={tall ? 21 : 18}
                fill={active ? c.accent : c.inkMuted} fontWeight={active ? 800 : 600} textAnchor="middle">{group.label}</text>
              {active && (
                <g opacity={clamp((hold - 0.42) / 0.24)}>
                  <rect x={bx + barW / 2 - 44} y={y + padTop + chartH + (tall ? 66 : 58)} width={88} height={tall ? 30 : 26} rx={tall ? 15 : 13} fill={c.accentSoft} />
                  <circle cx={bx + barW / 2 - 26} cy={y + padTop + chartH + (tall ? 81 : 71)} r={5} fill={c.accent} />
                  <text x={bx + barW / 2 - 14} y={y + padTop + chartH + (tall ? 88 : 77)} fontSize={tall ? 18 : 16} fill={c.accent} fontWeight={800} textAnchor="start">{locale === "en" ? "Core audience" : "主力人群"}</text>
                </g>
              )}
            </g>
          );
        })}
        <g opacity={clamp((hold - 0.55) / 0.25)}>
          <line x1={x + padX} y1={y + padTop + chartH} x2={x + padX + chartW} y2={y + padTop + chartH} stroke={c.accent} strokeWidth={2.6} opacity={0.7} />
        </g>
      </g>
    </svg>
  );
}

export default Preview;