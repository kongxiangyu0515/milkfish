import React from "react";
import { clamp, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { paramsSchema, type Params } from "./schema";
import { label } from "../../talking-head/diagram";

export function Preview({ locale, timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const viewport = getViewport(aspectRatio);
  const scale = Math.min(viewport.width, viewport.height) / 1000;
  const W = viewport.width * 0.88 / scale;
  const H = viewport.height * 0.88 / scale;
  const { isPortrait: tall, isLandscape: wide, isSquare: square } = viewport;
  const c = palette.tokens;
  const phase = resolvePhaseProgress(timeMs, durationMs, timing);
  const enter = easeOutCubic(phase.enterProgress);
  const hold = phase.holdProgress;
  const exit = phase.exitProgress ** 2;
  const input = paramsSchema.safeParse(params);
  if (!input.success) {
    return <svg viewBox={viewport.viewBox} className={className}>
      <text x="50%" y="50%" textAnchor="middle" fill={c.inkSecondary} fontSize={32}>{locale === "en" ? "Invalid input" : "参数无效"}</text>
    </svg>;
  }
  const { screen, x, y, scroll, zoom } = input.data;
  const height = (square ? 780 : 840) * H / 880;
  const width = height * 0.49;
  const left = wide ? W * 0.72 - width / 2 : (W - width) / 2;
  const top = (square ? H - height : (H - height) / 2) + 40 * (1 - enter);
  // Work in fixed screen units so the gesture stays registered at every size.
  const tx = x * 440;
  const ty = y * 900;
  const tap = clamp(hold / 0.15);
  const offset = scroll * 900 * clamp((hold - 0.15) / 0.35);
  const focus = clamp((hold - 0.5) / 0.25) * (1 - exit);
  const factor = 1 + (zoom - 1) * focus;
  const cutout = `M${tx - 58.8} ${ty - offset - 72} h117.6 q16 0 16 16 v112 q0 16 -16 16 h-117.6 q-16 0 -16 -16 v-112 q0 -16 16 -16 Z`;
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" viewBox={viewport.viewBox}
      className={className} fontFamily="Arial, sans-serif" textAnchor="middle" fill={c.inkPrimary}>
      <rect width="100%" height="100%" fill={c.bg} />
      <g transform={`translate(${viewport.width * 0.06} ${viewport.height * 0.06}) scale(${scale})`}>
        <g opacity={enter * (1 - exit)}>
          {!tall && label(screen, wide ? W * 0.26 : W / 2, wide ? 344 : 44, 720, wide ? 56 : 42)}
          {wide && [(locale === "en" ? "Tap" : "点按"), (locale === "en" ? "Scroll" : "滚动"), (locale === "en" ? "Locate" : "定位")].map((word, i) => (
            <g key={word} transform={`translate(${W * 0.26 + (i - 1) * 182} 484)`}>
              <rect x={-78} y={-48} width={156} height={96} rx={48}
                fill={i === (hold < 0.15 ? 0 : hold < 0.5 ? 1 : 2) ? c.accentSoft : c.surfaceAlt} />
              <text y={13} fontSize={36}>{word}</text>
            </g>
          ))}
          <g transform={`translate(${left} ${top}) scale(${width / 490} ${height / 1000})`}>
            <rect x={3} y={3} width={484} height={994} rx={66} fill={c.surfaceAlt} stroke={c.inkPrimary} strokeWidth={6} />
            <rect x={188} y={22} width={114} height={10} rx={5} fill={c.inkPrimary} />
            <rect x={166} y={966} width={158} height={8} rx={4} fill={c.inkSecondary} />
            <svg x={25} y={50} width={440} height={900} overflow="hidden">
              <rect width={440} height={900} fill={c.surface} />
              <g transform={`translate(${tx} ${ty - offset}) scale(${factor}) translate(${-tx} ${-ty})`}>
                {label(screen, 220, 66, 394, 34)}
                {Array.from({ length: 10 }, (_, i) => (
                  <g key={i} transform={`translate(18 ${128 + i * 112})`}>
                    <rect width={404} height={96} rx={16} fill={c.surfaceAlt} />
                    <rect x={16} y={16} width={64} height={64} rx={12} fill={c.accentSoft} />
                    <rect x={102} y={26} width={224 - (i % 3) * 36} height={14} rx={7} fill={c.inkSecondary} />
                    <rect x={102} y={58} width={130} height={10} rx={5} fill={c.inkMuted} />
                    <path d="M366 38 l10 10 -10 10" stroke={c.inkMuted} strokeWidth={5} fill="none" />
                  </g>
                ))}
              </g>
              <circle cx={tx} cy={ty} r={64 * tap} opacity={1 - tap} fill="none" stroke={c.accent} strokeWidth={9} />
              <g opacity={focus}>
                <path d={`M0 0H440V900H0Z ${cutout}`} fillRule="evenodd" fill={c.bg} opacity={0.72} />
                <path d={cutout} stroke={c.accent} strokeWidth={6} fill="none" />
              </g>
            </svg>
          </g>
        </g>
      </g>
    </svg>
  );
}

export default Preview;
