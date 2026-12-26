import React, { useId } from "react";
import { clamp, easeInCubic, easeOutBack, easeOutCubic, resolvePhaseProgress, staggerProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { paramsSchema, defaultParams, type Params } from "./schema";

const thousands = (value: number) => String(Math.round(value)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");

function starPath(cx: number, cy: number, radius: number) {
  const points: string[] = [];
  for (let i = 0; i < 10; i += 1) {
    const angle = (Math.PI * i) / 5 - Math.PI / 2;
    const r = i % 2 === 0 ? radius : radius * 0.44;
    points.push(`${(cx + Math.cos(angle) * r).toFixed(2)} ${(cy + Math.sin(angle) * r).toFixed(2)}`);
  }
  return "M" + points.join(" L") + " Z";
}

export function Preview({ locale, timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const rawId = useId();
  const uid = "fx10srs" + rawId.replace(/[^a-zA-Z0-9]/g, "");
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
  const { store, score, reviews } = parsed.data;

  const plateW = tall ? w * 0.84 : w * 0.66;
  const plateH = tall ? h * 0.42 : h * 0.5;
  const x = (w - plateW) / 2, y = (h - plateH) / 2;
  const pop = easeOutBack(clamp(enter * 1.1));
  const fade = easeOutCubic(enter) * (1 - clamp(exit) ** 2);
  const rowY = y + plateH * 0.76;
  const starR = tall ? 34 : 30;
  const gap = starR * 2.5;
  const startX = x + plateW / 2 - (gap * 4) / 2;
  const shown = Math.round(score * easeOutCubic(clamp((hold - 0.04) / 0.42)) * 10) / 10;
  const reviewsShown = Math.round(reviews * easeOutCubic(clamp((hold - 0.12) / 0.5)));
  const starFills = [0, 1, 2, 3, 4].map(i => clamp((shown - i) / 1));
  const fadeStar = easeInCubic(clamp(exit));

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} fill={c.inkPrimary}>
      <defs>
        {starFills.map((fillP, i) => fillP > 0.01 && fillP < 0.99 && (
          <linearGradient key={i} id={`${uid}-f${i}`} x1="0" y1="0" x2="1" y2="0">
            <stop offset={clamp(fillP)} stopColor={c.accent} />
            <stop offset={clamp(fillP)} stopColor={c.stroke} stopOpacity={0.28} />
          </linearGradient>
        ))}
      </defs>
      <rect width={width} height={height} fill={c.bg} />
      <g transform={`scale(${scale})`} opacity={fade}>
        <g transform={`translate(${w / 2} ${h / 2}) scale(${0.8 + 0.2 * pop}) translate(${-w / 2} ${-h / 2})`}>
          <rect x={x} y={y} width={plateW} height={plateH} rx={32} fill={c.surface} stroke={c.stroke} strokeWidth={2.4} />
          <g opacity={clamp(enter * 1.5)}>
            <circle cx={x + plateW / 2} cy={y + plateH * 0.2} r={plateH * 0.13} fill={c.accentSoft} stroke={c.accent} strokeWidth={2.4} />
            <path d={starPath(x + plateW / 2, y + plateH * 0.2, plateH * 0.08)} fill={c.accent} />
            <text x={x + plateW / 2} y={y + plateH * 0.43 + 12} fontSize={tall ? 42 : 38} fontWeight={900} fill={c.inkPrimary} textAnchor="middle">{store}</text>
          </g>
          <g opacity={clamp((hold - 0.14) / 0.2)}>
            <text x={x + plateW / 2} y={y + plateH * 0.56} fontSize={tall ? 60 : 54} fontWeight={900} fill={c.accent} textAnchor="middle">{shown.toFixed(1)}</text>
          </g>
          {[0, 1, 2, 3, 4].map(i => {
            const p = easeOutBack(clamp(staggerProgress(clamp(hold * 2.4), i, 5, 0.35)));
            const fillP = starFills[i] ?? 0;
            const cx = startX + gap * i;
            const popScale = 0.6 + 0.4 * clamp(p);
            const fill = fillP >= 0.99 ? c.accent : fillP <= 0.01 ? c.stroke : `url(#${uid}-f${i})`;
            return (
              <g key={i} opacity={clamp(p * 1.5) * (1 - fadeStar)} transform={`translate(${cx} ${rowY}) scale(${popScale})`}>
                <path d={starPath(0, 0, starR)} fill={fill} fillOpacity={fillP <= 0.01 ? 0.24 : 1} />
                <path d={starPath(0, 0, starR)} fill="none" stroke={c.accent} strokeWidth={2} opacity={0.7} />
              </g>
            );
          })}
          <g opacity={clamp((hold - 0.3) / 0.2)}>
            <text x={x + plateW / 2} y={rowY + starR + 46} fontSize={tall ? 24 : 21} fill={c.inkSecondary} textAnchor="middle">{`${thousands(reviewsShown)} ${locale === "en" ? " reviews" : "条评价"}`}</text>
          </g>
        </g>
      </g>
    </svg>
  );
}

export default Preview;