import React, { useId } from "react";
import { clamp, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { paramsSchema, defaultParams, type Params } from "./schema";

export function Preview({ timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const rawId = useId();
  const uid = "fx6bas" + rawId.replace(/[^a-zA-Z0-9]/g, "");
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
  const { position, beforeLabel, afterLabel } = parsed.success ? parsed.data : defaultParams;

  const margin = 44;
  const frameX = margin;
  const frameY = margin;
  const frameW = w - margin * 2;
  const frameH = h - margin * 2;
  const settle = easeOutCubic(clamp(enter / 0.82));
  const enterK = easeOutCubic(clamp(enter / 0.78));
  const close = easeOutCubic(exit);
  const outK = exit * exit;
  const containerOp = clamp(enter * 3.2) * (1 - outK);
  const containerShift = (1 - enterK) * 26 + outK * 24;
  const pos = clamp(position + (1 - settle) * 14 + Math.sin(hold * Math.PI * 2) * 5 * enterK + close * (100 - position), 0, 100);
  const horizontalAxis = isPortrait;
  const slideX = frameX + (frameW * pos) / 100;
  const slideY = frameY + (frameH * pos) / 100;
  const afterX = horizontalAxis ? frameX : slideX;
  const afterY = horizontalAxis ? slideY : frameY;
  const afterW = Math.max(0, frameX + frameW - afterX);
  const afterH = Math.max(0, frameY + frameH - afterY);
  const handleK = clamp(enter * 2.6) * (1 - clamp(exit * 1.6));
  const pulse = 0.5 + 0.5 * Math.sin(hold * Math.PI * 6);
  const beforePillW = beforeLabel.length * 11 + 38;
  const afterPillW = afterLabel.length * 11 + 38;

  function comparison(mode: "before" | "after") {
    const vivid = mode === "after";
    const pad = 52;
    const cardX = pad;
    const cardY = pad;
    const cardW = frameW - pad * 2;
    const cardH = frameH - pad * 2;
    const chartX = cardX + cardW * 0.54;
    const chartY = cardY + 54;
    const chartW = cardW * 0.42;
    const chartH = Math.min(cardH * 0.5, 380);
    const bottomY = cardY + cardH * 0.69;
    const bottomH = cardH * 0.18;
    const bottomGap = 20;
    const bottomW = (cardW - 64 - bottomGap * 2) / 3;
    const barHeightsBefore = [0.26, 0.38, 0.3, 0.44, 0.36, 0.46];
    const barHeightsAfter = [0.4, 0.54, 0.48, 0.68, 0.82, 0.96];
    const bars = vivid ? barHeightsAfter : barHeightsBefore;
    return (
      <g>
        <rect width={frameW} height={frameH} fill={vivid ? c.bg : c.surfaceAlt} />
        {vivid && <rect x={0} y={0} width={frameW} height={frameH} fill={c.accentSoft} opacity={0.32} />}
        {vivid && <circle cx={frameW * 0.88} cy={frameH * 0.12} r={frameH * 0.16} fill={c.highlight} opacity={0.35} />}
        <rect x={cardX + 8} y={cardY + 10} width={cardW} height={cardH} rx={22} fill={vivid ? c.accent : c.stroke} opacity={vivid ? 0.32 : 0.22} />
        <rect x={cardX} y={cardY} width={cardW} height={cardH} rx={22} fill={c.surface} stroke={vivid ? c.accent : c.stroke} strokeWidth={vivid ? 2.4 : 1.4} />
        <rect x={cardX + 32} y={cardY + 28} width={vivid ? 150 : 124} height={18} rx={9} fill={vivid ? c.accent : c.inkMuted} opacity={vivid ? 0.95 : 0.5} />
        {[0, 1, 2].map(i => (
          <circle key={i} cx={cardX + cardW - 40 - i * 26} cy={cardY + 37} r={8} fill={vivid ? c.accentSoft : c.surfaceAlt} stroke={vivid ? c.accent : c.stroke} strokeWidth={1.2} />
        ))}
        <rect x={cardX + 32} y={cardY + 78} width={cardW * (vivid ? 0.4 : 0.32)} height={38} rx={10} fill={vivid ? c.inkPrimary : c.inkMuted} opacity={vivid ? 0.92 : 0.42} />
        <rect x={cardX + 32} y={cardY + 124} width={cardW * (vivid ? 0.3 : 0.24)} height={38} rx={10} fill={vivid ? c.inkPrimary : c.inkMuted} opacity={vivid ? 0.92 : 0.32} />
        <rect x={cardX + 32} y={cardY + 180} width={cardW * 0.3} height={12} rx={6} fill={vivid ? c.inkSecondary : c.inkMuted} opacity={0.5} />
        <rect x={cardX + 32} y={cardY + 202} width={cardW * 0.22} height={12} rx={6} fill={c.inkMuted} opacity={0.32} />
        <rect x={cardX + 32} y={cardY + 240} width={172} height={48} rx={24} fill={vivid ? c.accent : c.surface} stroke={vivid ? c.accent : c.stroke} strokeWidth={vivid ? 0 : 2} />
        <circle cx={cardX + 32 + 148} cy={cardY + 264} r={14} fill={vivid ? c.bg : c.surfaceAlt} />
        <path d={`M${cardX + 32 + 143} ${cardY + 264} h10 m-4 -4 l4 4 l-4 4`} fill="none" stroke={vivid ? c.accent : c.inkMuted} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
        <rect x={cardX + 52} y={cardY + 258} width={92} height={12} rx={6} fill={vivid ? c.bg : c.inkMuted} opacity={vivid ? 0.92 : 0.45} />
        <rect x={chartX} y={chartY} width={chartW} height={chartH} rx={18} fill={vivid ? c.inkPrimary : c.surfaceAlt} stroke={vivid ? c.accent : c.stroke} strokeWidth={1.4} />
        <rect x={chartX + 22} y={chartY + 22} width={chartW * 0.36} height={12} rx={6} fill={vivid ? c.bg : c.inkMuted} opacity={vivid ? 0.82 : 0.45} />
        <rect x={chartX + 22} y={chartY + 42} width={chartW * 0.22} height={9} rx={4.5} fill={vivid ? c.highlight : c.inkMuted} opacity={0.55} />
        {Array.from({ length: 6 }, (_, i) => {
          const bw = (chartW - 44) / 6 - 10;
          const bx = chartX + 22 + i * ((chartW - 44) / 6);
          const maxH = chartH * 0.58;
          const bh = maxH * bars[i]!;
          const baseY = chartY + chartH - 28;
          return (
            <g key={i}>
              <rect x={bx} y={baseY - bh} width={bw} height={bh} rx={6} fill={vivid ? (i === 5 ? c.accent : i === 4 ? c.highlight : c.accentSoft) : i === 5 ? c.stroke : c.inkMuted} opacity={vivid ? 0.95 : 0.5} />
              {vivid && <rect x={bx} y={baseY - bh} width={bw} height={5} rx={2.5} fill={c.bg} opacity={0.55} />}
            </g>
          );
        })}
        <line x1={chartX + 18} y1={chartY + chartH - 26} x2={chartX + chartW - 18} y2={chartY + chartH - 26} stroke={vivid ? c.bg : c.stroke} strokeWidth={1.6} opacity={0.6} />
        {Array.from({ length: 3 }, (_, i) => (
          <g key={i} transform={`translate(${cardX + 32 + i * (bottomW + bottomGap)} ${bottomY})`}>
            <rect width={bottomW} height={bottomH} rx={14} fill={vivid ? (i === 0 ? c.accentSoft : c.surface) : c.surfaceAlt} stroke={vivid ? c.accent : c.stroke} strokeWidth={vivid ? 1.8 : 1.2} />
            <rect x={18} y={18} width={Math.min(40, bottomH * 0.3)} height={Math.min(40, bottomH * 0.3)} rx={10} fill={vivid ? c.accent : c.inkMuted} opacity={vivid ? 0.95 : 0.45} />
            <rect x={18 + Math.min(54, bottomH * 0.42)} y={22} width={bottomW * 0.44} height={12} rx={6} fill={vivid ? c.inkPrimary : c.inkMuted} opacity={vivid ? 0.82 : 0.42} />
            <rect x={18 + Math.min(54, bottomH * 0.42)} y={44} width={bottomW * 0.3} height={9} rx={4.5} fill={c.inkMuted} opacity={0.4} />
            {vivid && <circle cx={bottomW - 26} cy={26} r={8} fill={c.success} opacity={0.85} />}
          </g>
        ))}
      </g>
    );
  }

  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" viewBox={viewBox} className={className}
      fontFamily="Arial, sans-serif" fill={c.inkPrimary}>
      <rect width="100%" height="100%" fill={c.bg} />
      <defs>
        <clipPath id={`${uid}-frame`}>
          <rect x={frameX} y={frameY} width={frameW} height={frameH} rx={22} />
        </clipPath>
        <clipPath id={`${uid}-after`}>
          <rect x={afterX} y={afterY} width={afterW} height={afterH} />
        </clipPath>
      </defs>
      <g transform={`scale(${scale})`}>
        <g opacity={containerOp} transform={`translate(0 ${containerShift})`}>
          <rect x={frameX + 9} y={frameY + 11} width={frameW} height={frameH} rx={22} fill={c.surfaceAlt} />
          <g clipPath={`url(#${uid}-frame)`}>
            <g transform={`translate(${frameX} ${frameY})`}>{comparison("before")}</g>
            <g clipPath={`url(#${uid}-after)`}>
              <g transform={`translate(${frameX} ${frameY})`}>{comparison("after")}</g>
            </g>
          </g>
          <rect x={frameX} y={frameY} width={frameW} height={frameH} rx={22} fill="none" stroke={c.stroke} strokeWidth={2} />
          <g transform={`translate(${frameX + 24} ${frameY + 24})`}>
            <rect width={beforePillW} height={36} rx={18} fill={c.inkPrimary} opacity={0.88} />
            <circle cx={20} cy={18} r={6} fill={c.inkMuted} />
            <text x={34} y={23} fontSize={15} fontWeight={800} letterSpacing={0.8} fill={c.bg}>{beforeLabel}</text>
          </g>
          <g transform={horizontalAxis ? `translate(${frameX + 24} ${frameY + frameH - 60})` : `translate(${frameX + frameW - 24 - afterPillW} ${frameY + 24})`}>
            <rect width={afterPillW} height={36} rx={18} fill={c.accent} />
            <circle cx={20} cy={18} r={6} fill={c.bg} />
            <text x={34} y={23} fontSize={15} fontWeight={800} letterSpacing={0.8} fill={c.bg}>{afterLabel}</text>
          </g>
          {handleK > 0.001 && (
            <g opacity={handleK}>
              {horizontalAxis ? (
                <g>
                  <line x1={frameX} y1={slideY + 3} x2={frameX + frameW} y2={slideY + 3} stroke={c.inkPrimary} strokeWidth={7} opacity={0.25} />
                  <line x1={frameX} y1={slideY} x2={frameX + frameW} y2={slideY} stroke={c.surface} strokeWidth={7} />
                  <line x1={frameX} y1={slideY} x2={frameX + frameW} y2={slideY} stroke={c.accent} strokeWidth={2.6} />
                  <circle cx={frameX + frameW / 2} cy={slideY} r={34 + 8 * pulse} fill="none" stroke={c.accent} strokeWidth={2.4} opacity={0.3} />
                  <circle cx={frameX + frameW / 2} cy={slideY} r={31} fill={c.surface} stroke={c.accent} strokeWidth={3.4} />
                  <path d={`M${frameX + frameW / 2 - 10} ${slideY - 8} l-8 8 l8 8 M${frameX + frameW / 2 + 10} ${slideY - 8} l8 8 l-8 8`}
                    fill="none" stroke={c.inkPrimary} strokeWidth={3.4} strokeLinecap="round" strokeLinejoin="round" />
                </g>
              ) : (
                <g>
                  <line x1={slideX + 3} y1={frameY} x2={slideX + 3} y2={frameY + frameH} stroke={c.inkPrimary} strokeWidth={7} opacity={0.25} />
                  <line x1={slideX} y1={frameY} x2={slideX} y2={frameY + frameH} stroke={c.surface} strokeWidth={7} />
                  <line x1={slideX} y1={frameY} x2={slideX} y2={frameY + frameH} stroke={c.accent} strokeWidth={2.6} />
                  <circle cx={slideX} cy={frameY + frameH / 2} r={34 + 8 * pulse} fill="none" stroke={c.accent} strokeWidth={2.4} opacity={0.3} />
                  <circle cx={slideX} cy={frameY + frameH / 2} r={31} fill={c.surface} stroke={c.accent} strokeWidth={3.4} />
                  <path d={`M${slideX - 8} ${frameY + frameH / 2 - 10} l8 -8 l8 8 M${slideX - 8} ${frameY + frameH / 2 + 10} l8 8 l8 -8`}
                    fill="none" stroke={c.inkPrimary} strokeWidth={3.4} strokeLinecap="round" strokeLinejoin="round" />
                </g>
              )}
            </g>
          )}
        </g>
      </g>
    </svg>
  );
}

export default Preview;
