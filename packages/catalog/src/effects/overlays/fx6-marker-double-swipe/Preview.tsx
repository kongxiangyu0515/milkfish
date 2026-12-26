import React from "react";
import { clamp, easeOutCubic, resolvePhaseProgress, staggerProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { paramsSchema, defaultParams, type Params } from "./schema";

export function Preview({ timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const { width, height, viewBox, isPortrait } = getViewport(aspectRatio);
  const scale = Math.min(width, height) / 1000;
  const w = width / scale;
  const h = height / scale;
  const c = palette.tokens;
  const phase = resolvePhaseProgress(timeMs, durationMs, timing);
  const enter = phase.enterProgress;
  const hold = phase.holdProgress;
  const exit = phase.exitProgress;
  const parsed = paramsSchema.safeParse(params);
  const { phrase, slant } = parsed.success ? parsed.data : defaultParams;

  const cx = w / 2;
  const cy = h * (isPortrait ? 0.49 : 0.5);
  const cardW = Math.min(w - 110, isPortrait ? 880 : 1040);
  const cardH = isPortrait ? 470 : 390;
  const cardX = cx - cardW / 2;
  const cardY = cy - cardH / 2;
  const cardK = easeOutCubic(clamp(enter / 0.68));
  const outK = exit * exit;
  const cardOp = clamp(enter * 3.2) * (1 - outK);
  const cardShift = (1 - cardK) * 38 + outK * 30;
  const textSize = clamp((cardW - 230) / Math.max(phrase.length * 0.6, 3), 30, 78);
  const textW = phrase.length * textSize * 0.6;
  const ky = cy + 6;
  const bandW = Math.min(cardW - 150, textW + 76);
  const bandH = textSize * 0.8;
  const bandX0 = cx - bandW / 2 + 10;
  const bandTop = ky - textSize * 0.5;
  const p1 = easeOutCubic(clamp(staggerProgress(enter, 0, 2, 0.55) / 0.72));
  const p2 = easeOutCubic(clamp(staggerProgress(enter, 1, 2, 0.55) / 0.72));
  const shrink = 1 - outK;
  const w1 = bandW * p1 * shrink;
  const w2 = bandW * 0.9 * p2 * shrink;
  const startX2 = bandX0 + bandW * 0.07;
  const secondY = bandTop + bandH * 0.42;
  const p2Active = p2 > 0.015;
  const tipX = p2Active ? startX2 + w2 : bandX0 + w1;
  const tipY = p2Active ? secondY + bandH * 0.5 : bandTop + bandH * 0.5;
  const markerOp = clamp(enter * 3) * (1 - clamp(exit * 1.8));
  const tickK = clamp((Math.min(p1, p2) - 0.86) / 0.14) * (1 - outK);
  const tickX = clamp(bandX0 + bandW + 26, cardX + 60, cardX + cardW - 44);
  const tickY = bandTop - 6;
  const textOp = clamp(enter * 2.6) * (1 - outK);
  const bob = Math.sin(hold * Math.PI * 6) * 2.5;

  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" viewBox={viewBox} className={className}
      fontFamily="Arial, sans-serif" fill={c.inkPrimary}>
      <rect width="100%" height="100%" fill={c.bg} />
      <g transform={`scale(${scale})`}>
        <g opacity={cardOp} transform={`translate(0 ${cardShift})`}>
          <rect x={cardX + 11} y={cardY + 14} width={cardW} height={cardH} rx={22} fill={c.surfaceAlt} />
          <rect x={cardX} y={cardY} width={cardW} height={cardH} rx={22} fill={c.surface} stroke={c.stroke} strokeWidth={1.8} />
          {Array.from({ length: 6 }, (_, i) => (
            <line key={i} x1={cardX + 28} y1={cardY + 102 + i * 46} x2={cardX + cardW - 28} y2={cardY + 102 + i * 46}
              stroke={c.stroke} strokeWidth={1} opacity={0.24} />
          ))}
          <line x1={cardX + 74} y1={cardY + 26} x2={cardX + 74} y2={cardY + cardH - 26} stroke={c.danger} strokeWidth={2} opacity={0.45} />
          <g transform={`translate(${cardX + 102} ${cardY + 36})`}>
            <rect width={86} height={28} rx={14} fill={c.accent} />
            <text x={43} y={19} textAnchor="middle" fontSize={13} fontWeight={800} letterSpacing={1.5} fill={c.bg}>NOTE</text>
            <rect x={102} y={9} width={170} height={10} rx={5} fill={c.inkMuted} opacity={0.42} />
            <circle cx={cardW - 148} cy={14} r={7} fill={c.accentAlt} opacity={0.8} />
            <circle cx={cardW - 126} cy={14} r={7} fill={c.stroke} opacity={0.6} />
          </g>
          <path d={`M${cardX + cardW - 42} ${cardY} h42 v42Z`} fill={c.accentSoft} stroke={c.stroke} strokeWidth={1.2} />
          <g opacity={textOp}>
            <g transform={`translate(${cardX + 160} ${cardY + 84})`}>
              <rect width={230} height={12} rx={6} fill={c.inkSecondary} opacity={0.5} />
              <rect x={248} width={140} height={12} rx={6} fill={c.inkMuted} opacity={0.32} />
            </g>
            {w1 > 0.5 && (
              <g transform={`translate(${bandX0} ${bandTop}) skewX(${-slant})`}>
                <rect x={0} y={0} width={w1} height={bandH} rx={7} fill={c.highlight} opacity={0.82} />
                <rect x={0} y={bandH - 7} width={w1} height={7} rx={3.5} fill={c.accent} opacity={0.45} />
              </g>
            )}
            {w2 > 0.5 && (
              <g transform={`translate(${startX2} ${secondY}) skewX(${-slant})`}>
                <rect x={0} y={0} width={w2} height={bandH * 0.82} rx={7} fill={c.accent} opacity={0.3} />
                <rect x={0} y={bandH * 0.82 - 5} width={w2} height={5} rx={2.5} fill={c.accent} opacity={0.55} />
              </g>
            )}
            <text x={cx} y={ky + textSize * 0.24} textAnchor="middle" fontSize={textSize} fontWeight={800} letterSpacing={0.5} fill={c.inkPrimary}>{phrase}</text>
            <g transform={`translate(${cardX + 102} ${cardY + cardH - 82})`}>
              <rect width={120} height={9} rx={4.5} fill={c.inkMuted} opacity={0.4} />
              <rect y={20} width={230} height={9} rx={4.5} fill={c.inkMuted} opacity={0.28} />
              <rect y={40} width={160} height={9} rx={4.5} fill={c.inkMuted} opacity={0.22} />
            </g>
          </g>
          {tickK > 0.001 && (
            <g transform={`translate(${tickX} ${tickY}) scale(${tickK})`} opacity={tickK}>
              <circle r={21} fill={c.accent} stroke={c.bg} strokeWidth={4} />
              <path d="M-9 0 L-2 7 L10 -7" fill="none" stroke={c.bg} strokeWidth={4.5} strokeLinecap="round" strokeLinejoin="round" />
            </g>
          )}
        </g>
        {markerOp > 0.001 && (
          <g opacity={markerOp} transform={`translate(${tipX} ${tipY + bob}) rotate(${slant * 0.6})`}>
            <rect x={-102} y={-17} width={62} height={34} rx={8} fill={c.inkPrimary} />
            <rect x={-118} y={-15} width={18} height={30} rx={5} fill={c.accent} />
            <rect x={-82} y={-5} width={26} height={10} rx={4} fill={c.bg} opacity={0.35} />
            <path d="M-40 -16 L-4 -9 L14 0 L-4 9 L-40 16Z" fill={c.inkPrimary} stroke={c.bg} strokeWidth={2} strokeLinejoin="round" />
            <path d="M-4 -9 L14 0 L-4 9Z" fill={c.accent} />
          </g>
        )}
      </g>
    </svg>
  );
}

export default Preview;
