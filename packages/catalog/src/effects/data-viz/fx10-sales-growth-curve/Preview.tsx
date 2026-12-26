import React, { useId } from "react";
import { clamp, easeInCubic, easeOutBack, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { paramsSchema, defaultParams, type Params } from "./schema";

const thousands = (value: number) => String(Math.round(value)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");

export function Preview({ locale, timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const rawId = useId();
  const uid = "fx10sgc" + rawId.replace(/[^a-zA-Z0-9]/g, "");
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

  const panelW = tall ? w * 0.88 : w * 0.76;
  const panelH = tall ? h * 0.6 : h * 0.78;
  const x = (w - panelW) / 2, y = (h - panelH) / 2;
  const padX = panelW * 0.1, padTop = panelH * 0.22, padBottom = panelH * 0.16;
  const chartW = panelW - padX - panelW * 0.06;
  const chartH = panelH - padTop - padBottom;
  const maxValue = Math.max(...points.map(pt => pt.value), 1);
  const fade = easeOutCubic(enter) * (1 - clamp(exit) ** 2);
  const draw = easeOutCubic(clamp((hold - 0.02) / 0.55));
  const shrink = easeInCubic(clamp(exit));
  const vshrink = 1 - shrink;
  const coords = points.map((pt, i) => ({
    x: x + padX + (chartW * i) / Math.max(1, points.length - 1),
    y: y + padTop + chartH - (chartH * pt.value) / maxValue * vshrink,
    row: pt,
  }));
  const path = coords.map((pt, i) => `${i === 0 ? "M" : "L"}${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`).join(" ");
  const area = `${path} L${coords[coords.length - 1]!.x.toFixed(1)} ${(y + padTop + chartH).toFixed(1)} L${coords[0]!.x.toFixed(1)} ${(y + padTop + chartH).toFixed(1)} Z`;
  const peak = coords.reduce((best, pt) => (pt.y < best.y ? pt : best), coords[0]!);
  const peakPop = easeOutBack(clamp((hold - 0.5) / 0.24));

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} fill={c.inkPrimary}>
      <defs>
        <clipPath id={`${uid}-area`}>
          <rect x={x} y={y} width={panelW * (0.2 + 0.8 * draw)} height={panelH} />
        </clipPath>
      </defs>
      <rect width={width} height={height} fill={c.bg} />
      <g transform={`scale(${scale})`} opacity={fade}>
        <rect x={x} y={y} width={panelW} height={panelH} rx={28} fill={c.surface} stroke={c.stroke} strokeWidth={2.2} />
        <text x={x + padX} y={y + (tall ? 64 : 54)} fontSize={tall ? 32 : 28} fontWeight={800} fill={c.inkPrimary} textAnchor="start" opacity={clamp(enter * 2)}>{title}</text>
        <g opacity={clamp(enter * 1.6)}>
          {[0, 0.25, 0.5, 0.75, 1].map((step, i) => (
            <g key={step}>
              <line x1={x + padX} y1={y + padTop + chartH * step} x2={x + padX + chartW} y2={y + padTop + chartH * step}
                stroke={c.stroke} strokeWidth={1.2} opacity={i === 4 ? 0.55 : 0.22} />
              <text x={x + padX - 16} y={y + padTop + chartH * step + 7} fontSize={tall ? 19 : 17} fill={c.inkMuted} textAnchor="end">
                {thousands(maxValue * (1 - step))}
              </text>
            </g>
          ))}
          {coords.map((pt, i) => (
            <text key={i} x={pt.x} y={y + padTop + chartH + (tall ? 40 : 34)} fontSize={tall ? 21 : 19} fill={c.inkMuted} textAnchor="middle">{pt.row.label}</text>
          ))}
        </g>
        <g clipPath={`url(#${uid}-area)`}>
          <path d={area} fill={c.accent} opacity={0.16} />
        </g>
        <path d={path} fill="none" stroke={c.accent} strokeWidth={4.2} strokeLinecap="round" strokeLinejoin="round"
          pathLength={1000} strokeDasharray={1000} strokeDashoffset={1000 * (1 - draw)} />
        {coords.map((pt, i) => (
          <circle key={i} cx={pt.x} cy={pt.y} r={tall ? 8 : 7} fill={c.bg} stroke={c.accent} strokeWidth={3}
            opacity={clamp((draw * 1.1 - i / coords.length) * 6)} />
        ))}
        <g opacity={clamp(peakPop * 1.5)} transform={`translate(${peak.x} ${peak.y - 8}) scale(${0.6 + 0.4 * clamp(peakPop)})`}>
          <line x1={0} y1={0} x2={0} y2={tall ? -60 : -52} stroke={c.accent} strokeWidth={3} strokeDasharray="7 6" />
          <rect x={tall ? -104 : -96} y={tall ? -108 : -96} width={tall ? 208 : 192} height={tall ? 52 : 46} rx={tall ? 26 : 23} fill={c.accent} />
          <text y={tall ? -74 : -66} fontSize={tall ? 24 : 22} fontWeight={800} fill={c.bg} textAnchor="middle">{`${locale === "en" ? "Peak" : "峰值"} ${thousands(peak.row.value)}`}</text>
          <circle r={5} fill={c.accent} />
        </g>
      </g>
    </svg>
  );
}

export default Preview;