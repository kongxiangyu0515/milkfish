import React, { useId } from "react";
import { clamp, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { paramsSchema, defaultParams, type Params } from "./schema";

export function Preview({ timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const rawId = useId();
  const uid = "fx6piec" + rawId.replace(/[^a-zA-Z0-9]/g, "");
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
  const { caption, side, tilt } = parsed.success ? parsed.data : defaultParams;

  const margin = 44;
  const size = Math.min(w, h) * 0.46;
  const landscape = w > h * 1.15;
  const sign = side === "right" ? 1 : -1;
  const baseX = landscape
    ? (side === "right" ? w - margin - size - 26 : margin + 26)
    : clamp((w - size) / 2 + sign * 34, margin, w - margin - size);
  const baseY = landscape ? (h - size) / 2 + 22 : margin + 112;
  const enterK = easeOutCubic(clamp(enter / 0.84));
  const outK = exit * exit;
  const dx = sign * ((1 - enterK) * (size + margin + 120) + outK * (size + margin + 120));
  const swing = sign * ((1 - enterK) * 15 + outK * 9);
  const angle = tilt + swing;
  const cardOp = clamp(enter * 3) * (1 - clamp(exit * 1.1));
  const shadowDx = 16 + (1 - enterK) * 26 + Math.sin(hold * Math.PI * 2) * 3.5;
  const shadowDy = 18 + (1 - enterK) * 12 + Math.cos(hold * Math.PI * 2) * 2;
  const bgK = easeOutCubic(clamp(enter / 0.8));
  const lineK = easeOutCubic(clamp(enter / 0.7));
  const capSize = clamp((size - 64) / Math.max(caption.length * 0.62, 4), 18, 30);
  const mediaSize = size - 86;
  const contentX = landscape ? (side === "right" ? margin : margin * 2 + size + 44) : margin;
  const contentY = landscape ? margin + 84 : clamp(margin + size + 150, 0, h - margin - 300);
  const contentW = landscape ? w - size - margin * 3 - 62 : w - margin * 2;
  const columns = landscape ? 3 : 2;
  const colW = (contentW - (columns - 1) * 26) / columns;

  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" viewBox={viewBox} className={className}
      fontFamily="Arial, sans-serif" fill={c.inkPrimary}>
      <rect width="100%" height="100%" fill={c.bg} />
      <g transform={`scale(${scale})`}>
        <g opacity={bgK} transform={`translate(0 ${(1 - bgK) * 24})`}>
          {[0, 1, 2, 3].map(i => (
            <line key={i} x1={w * (0.08 + i * 0.28)} y1={0} x2={w * (0.08 + i * 0.28)} y2={h} stroke={c.stroke} strokeWidth={1} opacity={0.14} />
          ))}
          <rect x={contentX} y={contentY} width={92 * lineK} height={24} rx={12} fill={c.accent} />
          <text x={contentX + 46} y={contentY + 17} textAnchor="middle" fontSize={13} fontWeight={700} fill={c.bg}>FEATURE</text>
          <rect x={contentX} y={contentY + 44} width={contentW * 0.86 * lineK} height={42} rx={9} fill={c.inkPrimary} />
          <rect x={contentX} y={contentY + 98} width={contentW * 0.58 * lineK} height={42} rx={9} fill={c.inkPrimary} />
          <rect x={contentX + 4} y={contentY + 162} width={contentW * 0.42 * lineK} height={12} rx={6} fill={c.inkMuted} opacity={0.7} />
          <line x1={contentX} y1={contentY + 196} x2={contentX + contentW * lineK} y2={contentY + 196} stroke={c.inkPrimary} strokeWidth={2} />
          {Array.from({ length: columns }, (_, col) => (
            <g key={col} transform={`translate(${contentX + col * (colW + 26)} ${contentY + 220})`}>
              {Array.from({ length: 6 }, (_, row) => (
                <rect key={row} x={0} y={row * 22} width={colW * [0.96, 0.86, 0.92, 0.72, 0.9, 0.6][row]! * clamp(lineK * 1.2 - col * 0.08)}
                  height={9} rx={4.5} fill={row === 0 ? c.inkSecondary : c.inkMuted} opacity={row === 0 ? 0.8 : 0.45} />
              ))}
              {col === 0 && (
                <g transform={`translate(${0} ${6 * 22 + 22})`}>
                  <rect x={0} y={0} width={colW * 0.9} height={82} rx={8} fill={c.surface} stroke={c.stroke} strokeWidth={1.4} />
                  <rect x={14} y={14} width={5} height={54} rx={2.5} fill={c.accent} />
                  <rect x={30} y={20} width={colW * 0.68} height={10} rx={5} fill={c.inkPrimary} opacity={0.8} />
                  <rect x={30} y={40} width={colW * 0.54} height={8} rx={4} fill={c.inkMuted} opacity={0.55} />
                  <rect x={30} y={56} width={colW * 0.62} height={8} rx={4} fill={c.inkMuted} opacity={0.45} />
                </g>
              )}
            </g>
          ))}
        </g>
        {cardOp > 0.001 && (
          <g opacity={cardOp} transform={`translate(${baseX + dx} ${baseY}) rotate(${angle} ${size / 2} ${size / 2})`}>
            <rect x={shadowDx} y={shadowDy} width={size} height={size} rx={8} fill={c.accent} opacity={0.92} />
            <rect x={0} y={0} width={size} height={size} rx={8} fill={c.surface} stroke={c.inkPrimary} strokeWidth={3} />
            <clipPath id={`${uid}-window`}>
              <rect x={10} y={10} width={size - 20} height={mediaSize} rx={4} />
            </clipPath>
            <g clipPath={`url(#${uid}-window)`}>
              <rect x={10} y={10} width={size - 20} height={mediaSize} fill={c.accentSoft} />
              <rect x={10} y={10} width={size - 20} height={mediaSize * 0.34} fill={c.surfaceAlt} />
              <circle cx={size * 0.26} cy={mediaSize * 0.3} r={mediaSize * 0.28} fill={c.highlight} opacity={0.7} />
              {Array.from({ length: 9 }, (_, i) => (
                <line key={i} x1={10 + i * (size - 20) / 9} y1={10} x2={10 + i * (size - 20) / 9} y2={10 + mediaSize}
                  stroke={c.bg} strokeWidth={1} opacity={0.22} />
              ))}
              <circle cx={size * 0.52} cy={mediaSize * 0.46} r={mediaSize * 0.19} fill={c.inkSecondary} />
              <path d={`M${size * 0.52 - mediaSize * 0.42} ${10 + mediaSize} q0 ${-mediaSize * 0.5} ${mediaSize * 0.42} ${-mediaSize * 0.5} q${mediaSize * 0.42} 0 ${mediaSize * 0.42} ${mediaSize * 0.5}Z`}
                fill={c.inkSecondary} />
              <path d={`M${size * 0.52} ${mediaSize * 0.3} l${mediaSize * 0.1} ${mediaSize * 0.14} h${-mediaSize * 0.2}Z`} fill={c.accent} opacity={0.85} />
              <rect x={size * 0.36} y={mediaSize * 0.66} width={mediaSize * 0.32} height={mediaSize * 0.08} rx={4} fill={c.accent} />
              <circle cx={size - 44} cy={40} r={15} fill={c.danger} opacity={0.82} />
              <text x={26} y={46} fontSize={20} fontWeight={800} fill={c.inkPrimary} opacity={0.82}>01</text>
              {Array.from({ length: 5 }, (_, row) => Array.from({ length: 7 }, (_, col) => (
                <circle key={`${row}-${col}`} cx={size - 36 - col * 11} cy={10 + mediaSize - 24 - row * 11} r={2.1} fill={c.bg} opacity={0.42} />
              )))}
            </g>
            <rect x={10} y={size - 66} width={size - 20} height={56} rx={4} fill={c.accent} />
            <rect x={10} y={size - 74} width={size - 20} height={8} fill={c.accent} />
            <text x={24} y={size - 28} fontSize={capSize} fontWeight={800} fill={c.bg}>{caption}</text>
            <rect x={0} y={0} width={size} height={size} rx={8} fill="none" stroke={c.inkPrimary} strokeWidth={3} />
          </g>
        )}
      </g>
    </svg>
  );
}

export default Preview;
