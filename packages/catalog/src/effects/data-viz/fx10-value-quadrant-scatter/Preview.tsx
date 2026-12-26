import React, { useId } from "react";
import { clamp, easeInCubic, easeOutBack, easeOutCubic, resolvePhaseProgress, staggerProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { paramsSchema, defaultParams, type Params } from "./schema";

export function Preview({ locale, timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const rawId = useId();
  const uid = "fx10vqs" + rawId.replace(/[^a-zA-Z0-9]/g, "");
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
  const { title, points } = parsed.data;

  const panelW = tall ? w * 0.88 : w * 0.74;
  const panelH = tall ? h * 0.62 : h * 0.78;
  const x = (w - panelW) / 2, y = (h - panelH) / 2;
  const padX = panelW * 0.1, padTop = panelH * 0.18, padBottom = panelH * 0.12;
  const plotW = panelW - padX * 2;
  const plotH = panelH - padTop - padBottom;
  const midX = x + padX + plotW / 2;
  const midY = y + padTop + plotH / 2;
  const fade = easeOutCubic(enter) * (1 - clamp(exit) ** 2);
  const shrink = 1 - easeInCubic(clamp(exit));
  const dots = points.map(pt => ({
    row: pt,
    x: midX + (pt.x - 50) / 50 * (plotW / 2) * shrink,
    y: midY - (pt.y - 50) / 50 * (plotH / 2) * shrink,
  }));
  const best = dots.reduce((bestDot, dot) => (dot.row.x + dot.row.y > bestDot.row.x + bestDot.row.y ? dot : bestDot), dots[0]!);
  const ring = easeOutBack(clamp((hold - 0.45) / 0.25));
  const pulse = 1 + 0.06 * Math.sin((clamp(timeMs, 0, durationMs) / 1000) * 4.2);

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} fill={c.inkPrimary}>
      <defs>
        <clipPath id={`${uid}-plot`}>
          <rect x={x + padX} y={y + padTop} width={plotW} height={plotH} rx={10} />
        </clipPath>
      </defs>
      <rect width={width} height={height} fill={c.bg} />
      <g transform={`scale(${scale})`} opacity={fade}>
        <rect x={x} y={y} width={panelW} height={panelH} rx={28} fill={c.surface} stroke={c.stroke} strokeWidth={2.2} />
        <text x={x + padX} y={y + (tall ? 60 : 50)} fontSize={tall ? 32 : 28} fontWeight={800} fill={c.inkPrimary} textAnchor="start" opacity={clamp(enter * 2)}>{title}</text>
        <g clipPath={`url(#${uid}-plot)`} opacity={clamp(enter * 1.4)}>
          <rect x={x + padX} y={y + padTop} width={plotW / 2} height={plotH / 2} fill={c.accent} opacity={0.06} />
          <rect x={midX} y={y + padTop} width={plotW / 2} height={plotH / 2} fill={c.accentAlt} opacity={0.08} />
          <rect x={x + padX} y={midY} width={plotW / 2} height={plotH / 2} fill={c.stroke} opacity={0.06} />
          <rect x={midX} y={midY} width={plotW / 2} height={plotH / 2} fill={c.surfaceAlt} opacity={0.6} />
        </g>
        <g opacity={clamp(enter * 1.6)}>
          <line x1={x + padX} y1={y + padTop + plotH} x2={x + padX + plotW} y2={y + padTop + plotH} stroke={c.stroke} strokeWidth={2} opacity={0.6} />
          <line x1={x + padX} y1={y + padTop} x2={x + padX} y2={y + padTop + plotH} stroke={c.stroke} strokeWidth={2} opacity={0.6} />
          <line x1={midX} y1={y + padTop} x2={midX} y2={y + padTop + plotH} stroke={c.stroke} strokeWidth={1.4} strokeDasharray="8 8" opacity={0.45} />
          <line x1={x + padX} y1={midY} x2={x + padX + plotW} y2={midY} stroke={c.stroke} strokeWidth={1.4} strokeDasharray="8 8" opacity={0.45} />
          <text x={x + padX + plotW - 6} y={y + padTop + plotH + (tall ? 30 : 26)} fontSize={tall ? 19 : 17} fill={c.inkMuted} textAnchor="end">{locale === "en" ? "Affordable" : "价格友好"}</text>
          <text x={x + padX + 6} y={y + padTop + plotH + (tall ? 30 : 26)} fontSize={tall ? 19 : 17} fill={c.inkMuted} textAnchor="start">{locale === "en" ? "Price sensitive" : "价格敏感"}</text>
          <text x={x + padX + 6} y={y + padTop - 10} fontSize={tall ? 19 : 17} fill={c.inkMuted} textAnchor="start">{locale === "en" ? "Better experience" : "体验更强"}</text>
          <text x={x + padX + plotW * 0.56} y={y + padTop + 26} fontSize={tall ? 18 : 16} fill={c.accent} textAnchor="start" fontWeight={800}>{locale === "en" ? "Strong value and experience" : "高体验高性价比"}</text>
        </g>
        {dots.map((dot, i) => {
          const p = easeOutBack(clamp(staggerProgress(clamp(hold * 2.4), i, dots.length, 0.4) * 1.2));
          return (
            <g key={dot.row.label} opacity={clamp(p * 1.5)} transform={`translate(${dot.x} ${dot.y}) scale(${0.3 + 0.7 * clamp(p)})`}>
              <circle r={tall ? 12 : 10} fill={c.accentAlt} opacity={0.85} />
              <circle r={tall ? 12 : 10} fill="none" stroke={c.bg} strokeWidth={2} opacity={0.9} />
              <text x={0} y={tall ? -20 : -17} fontSize={tall ? 20 : 18} fill={c.inkSecondary} textAnchor="middle">{dot.row.label}</text>
            </g>
          );
        })}
        <g opacity={clamp(ring * 1.4)} transform={`translate(${best.x} ${best.y}) scale(${pulse})`}>
          <circle r={tall ? 34 : 29} fill="none" stroke={c.accent} strokeWidth={3} />
          <circle r={tall ? 41 : 35} fill="none" stroke={c.accent} strokeWidth={1.6} opacity={0.5} />
          <rect x={tall ? -78 : -68} y={tall ? -92 : -82} width={tall ? 156 : 136} height={tall ? 42 : 36} rx={tall ? 21 : 18} fill={c.accent} />
          <text y={tall ? -64 : -57} fontSize={tall ? 21 : 19} fontWeight={800} fill={c.bg} textAnchor="middle">{`${locale === "en" ? "Top pick" : "首选"} ${best.row.label}`}</text>
        </g>
      </g>
    </svg>
  );
}

export default Preview;