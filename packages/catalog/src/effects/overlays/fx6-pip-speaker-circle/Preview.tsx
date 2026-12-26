import React, { useId } from "react";
import { clamp, easeOutBack, easeOutCubic, resolvePhaseProgress, staggerProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { paramsSchema, defaultParams, type Params } from "./schema";

export function Preview({ timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const rawId = useId();
  const uid = "fx6pipc" + rawId.replace(/[^a-zA-Z0-9]/g, "");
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
  const { speaker, corner, size } = parsed.success ? parsed.data : defaultParams;

  const margin = 44;
  const cardW = w - margin * 2;
  const cardH = h - margin * 2;
  const r = size * 5;
  const dockAtRight = corner !== "bottom-left";
  const dockTop = corner === "top-right";
  const pad = 34;
  const cx = dockAtRight ? w - margin - r - pad : margin + r + pad;
  const cy = dockTop ? margin + r + pad + 30 : h - margin - r - pad;
  const slideIn = 1 - easeOutCubic(clamp(enter / 0.82));
  const out = easeOutCubic(exit);
  const pipIn = easeOutCubic(clamp(enter / 0.8));
  const pipScale = Math.max(0, easeOutBack(clamp((enter - 0.08) / 0.92), 1.35)) * (1 - out);
  const clipK = clamp(pipIn) * (1 - out);
  const ringPop = clamp(easeOutBack(clamp((enter - 0.2) / 0.8))) * (1 - out);
  const pulse = 0.5 + 0.5 * Math.sin(hold * Math.PI * 6);
  const pageIn = clamp(enter * 3.5);
  const titleK = easeOutCubic(clamp(enter / 0.75));
  const barK = (i: number) => easeOutCubic(clamp(staggerProgress(enter, i, 7, 0.55) / 0.7));
  const heights = [0.4, 0.56, 0.34, 0.68, 0.48, 0.84, 0.6];
  const plotX = margin + 62;
  const plotY = margin + (isPortrait ? 220 : 176);
  const plotW = w - margin * 2 - 124;
  const plotH = (isPortrait ? h * 0.42 : cardH - 360);
  const baseY = plotY + plotH;
  const barW = plotW / 13;
  const liveOn = Math.sin(hold * Math.PI * 8) > -0.25;
  const pillW = clamp(speaker.length * 22 + 76, 128, 280);
  const pillY = dockTop ? cy + r + 30 : cy - r - 30 - 24;
  const pillX = clamp(cx, margin + pillW / 2 + 12, w - margin - pillW / 2 - 12);

  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" viewBox={viewBox} className={className}
      fontFamily="Arial, sans-serif" fill={c.inkPrimary}>
      <rect width="100%" height="100%" fill={c.bg} />
      <g transform={`scale(${scale})`}>
        <g opacity={pageIn} transform={`translate(0 ${(1 - easeOutCubic(clamp(enter / 0.8))) * 26})`}>
          <rect x={margin} y={margin} width={cardW} height={cardH} rx={24} fill={c.surface} stroke={c.stroke} strokeWidth={1.6} />
          <clipPath id={`${uid}-slide`}>
            <rect x={margin} y={margin} width={cardW} height={cardH} rx={24} />
          </clipPath>
          <g clipPath={`url(#${uid}-slide)`}>
            <rect x={margin} y={margin} width={cardW} height={10} fill={c.accent} />
            <rect x={margin + 56} y={margin + 54} width={78 * titleK} height={24} rx={12} fill={c.accentSoft} />
            <rect x={margin + 146} y={margin + 62} width={150 * titleK} height={8} rx={4} fill={c.accent} />
            <rect x={margin + 56} y={margin + 96} width={360 * titleK} height={26} rx={8} fill={c.inkPrimary} />
            <rect x={margin + 56} y={margin + 134} width={232 * titleK} height={11} rx={5.5} fill={c.inkMuted} opacity={0.6} />
            {[0, 1, 2, 3].map(i => (
              <line key={i} x1={plotX} y1={plotY + (plotH * i) / 3} x2={plotX + plotW} y2={plotY + (plotH * i) / 3}
                stroke={c.stroke} strokeWidth={1} strokeDasharray="4 10" opacity={0.42} />
            ))}
            {heights.map((value, i) => {
              const reveal = barK(i);
              const bh = plotH * 0.82 * value * reveal;
              const x = plotX + barW * (1 + i * 1.72);
              return (
                <g key={i}>
                  <rect x={x} y={baseY - bh} width={barW * 0.9} height={bh} rx={7} fill={i === 5 ? c.accent : i === 3 ? c.accentAlt : c.accentSoft} />
                  <rect x={x} y={baseY - bh} width={barW * 0.9} height={6} rx={3} fill={i === 5 ? c.highlight : c.bg} opacity={0.5} />
                </g>
              );
            })}
            <line x1={plotX} y1={baseY} x2={plotX + plotW} y2={baseY} stroke={c.inkPrimary} strokeWidth={2} opacity={0.75} />
            {[0, 1, 2].map(i => (
              <g key={i} transform={`translate(${margin + 56} ${baseY + 46 + i * 28})`}>
                <circle cx={8} cy={0} r={7} fill={i === 0 ? c.accent : c.stroke} opacity={0.85} />
                <rect x={28} y={-6} width={(plotW - 30) * [0.62, 0.5, 0.72][i]! * titleK} height={11} rx={5.5} fill={c.inkSecondary} opacity={0.5} />
              </g>
            ))}
          </g>
        </g>
        {pipScale > 0.001 && (
          <g transform={`translate(${cx + (dockAtRight ? 1 : -1) * slideIn * 70} ${cy + (dockTop ? -1 : 1) * slideIn * 70}) scale(${Math.max(0, pipScale)})`}>
            <circle cx={7} cy={10} r={r} fill={c.surfaceAlt} opacity={0.9} />
            {ringPop > 0.001 && (
              <g>
                <circle r={r + 12 + pulse * 12} fill="none" stroke={c.accent} strokeWidth={3} opacity={0.28 * ringPop * (1 - pulse * 0.5)} />
                <circle r={r + 11} fill="none" stroke={c.accent} strokeWidth={3.5} strokeDasharray="20 12"
                  strokeDashoffset={-hold * 120} opacity={ringPop} />
              </g>
            )}
            <circle r={r} fill={c.bg} />
            <clipPath id={`${uid}-pip`}>
              <circle r={Math.max(0, r * clipK)} />
            </clipPath>
            <g clipPath={`url(#${uid}-pip)`}>
              <circle r={r} fill={c.surfaceAlt} />
              <circle cx={-r * 0.4} cy={-r * 0.42} r={r * 0.62} fill={c.accentSoft} />
              <circle cx={r * 0.5} cy={r * 0.55} r={r * 0.45} fill={c.accent} opacity={0.22} />
              <circle cx={0} cy={-r * 0.14} r={r * 0.34} fill={c.inkSecondary} />
              <path d={`M${-r * 0.88} ${r} q0 ${-r * 0.78} ${r * 0.88} ${-r * 0.78} q${r * 0.88} 0 ${r * 0.88} ${r * 0.78}Z`} fill={c.inkSecondary} />
              <path d={`M${-r * 0.5} ${-r * 0.46} a${r * 0.52} ${r * 0.52} 0 0 1 ${r * 0.62} ${-r * 0.2}`} fill="none" stroke={c.bg} strokeWidth={r * 0.07} strokeLinecap="round" opacity={0.4} />
            </g>
            {ringPop > 0.001 && (
              <circle r={r} fill="none" stroke={c.accent} strokeWidth={4.5} opacity={ringPop} />
            )}
            <g transform={`translate(${r * 0.68} ${-r * 0.68})`} opacity={ringPop}>
              <circle r={15} fill={c.bg} stroke={c.danger} strokeWidth={2} />
              <circle r={7} fill={c.danger} opacity={liveOn ? 1 : 0.35} />
            </g>
          </g>
        )}
        <g opacity={clamp(enter * 2.2) * (1 - out)} transform={`translate(0 ${(1 - easeOutCubic(clamp(enter / 0.8))) * 14})`}>
          <rect x={pillX - pillW / 2} y={pillY} width={pillW} height={48} rx={24} fill={c.surface} stroke={c.stroke} strokeWidth={1.8} />
          <circle cx={pillX - pillW / 2 + 26} cy={pillY + 24} r={7} fill={c.accent} />
          <text x={pillX - pillW / 2 + 44} y={pillY + 32} fontSize={22} fontWeight={700} fill={c.inkPrimary}>{speaker}</text>
        </g>
      </g>
    </svg>
  );
}

export default Preview;
