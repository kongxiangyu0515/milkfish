import React, { useId } from "react";
import { clamp, easeOutCubic, resolvePhaseProgress, staggerProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { paramsSchema, defaultParams, type Params } from "./schema";

export function Preview({ timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const rawId = useId();
  const uid = "fx6npb" + rawId.replace(/[^a-zA-Z0-9]/g, "");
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
  const { masthead, columns } = parsed.success ? parsed.data : defaultParams;
  const rnd = (n: number) => {
    const v = Math.sin(n * 53.7 + 17.9) * 43758.5453;
    return v - Math.floor(v);
  };

  const margin = 36;
  const sheetW = w - margin * 2;
  const sheetH = h - margin * 2;
  const innerX = margin + 34;
  const innerW = sheetW - 68;
  const innerBottom = margin + sheetH - 44;
  const sheetK = easeOutCubic(clamp(enter / 0.84));
  const outK = exit * exit;
  const sheetOp = clamp(enter * 3.2) * (1 - outK);
  const sheetShift = (1 - sheetK) * 34 + outK * 28;
  const mastK = easeOutCubic(clamp(enter / 0.76));
  const ruleK = easeOutCubic(clamp(enter / 0.92));
  const mastY = margin + 108;
  const mastSize = Math.min(isPortrait ? 66 : 72, (innerW - 40) / Math.max(1, masthead.length * 0.58));
  const detailK = clamp((enter - 0.2) / 0.7) * (1 - outK);
  const bodyY = mastY + 78;
  const gridY = bodyY + 112;
  const gridH = innerBottom - gridY;
  const gutter = 22;
  const colW = (innerW - (columns - 1) * gutter) / columns;
  const photoH = Math.min(colW * (isPortrait ? 0.82 : 0.62), gridH * 0.46);
  const photoW = colW;
  const readK = clamp((enter - 0.28) / 0.72) * (1 - outK);
  const readY = gridY + 12 + ((hold * Math.max(gridH - 40, 1)) % Math.max(gridH - 40, 1));

  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" viewBox={viewBox} className={className}
      fontFamily="Georgia, serif" fill={c.inkPrimary}>
      <rect width="100%" height="100%" fill={c.bg} />
      <g transform={`scale(${scale})`}>
        <g opacity={sheetOp} transform={`translate(0 ${sheetShift})`}>
          <rect x={margin + 9} y={margin + 12} width={sheetW} height={sheetH} rx={5} fill={c.surfaceAlt} />
          <rect x={margin} y={margin} width={sheetW} height={sheetH} rx={5} fill={c.surface} stroke={c.stroke} strokeWidth={1.6} />
          <clipPath id={`${uid}-sheet`}>
            <rect x={margin} y={margin} width={sheetW} height={sheetH} rx={5} />
          </clipPath>
          <g clipPath={`url(#${uid}-sheet)`}>
            <rect x={margin} y={margin} width={sheetW} height={sheetH} fill={c.accentSoft} opacity={0.14} />
            {Array.from({ length: 120 }, (_, i) => (
              <circle key={i} cx={margin + 6 + rnd(i * 3 + 1) * (sheetW - 12)} cy={margin + 6 + rnd(i * 3 + 2) * (sheetH - 12)}
                r={0.7 + rnd(i * 3 + 3) * 1.1} fill={c.inkMuted} opacity={0.1} />
            ))}
            <rect x={margin + 14} y={margin + 14} width={sheetW - 28} height={sheetH - 28} fill="none" stroke={c.inkPrimary} strokeWidth={1.4} opacity={0.72} />
            <rect x={margin + 21} y={margin + 21} width={sheetW - 42} height={sheetH - 42} fill="none" stroke={c.inkPrimary} strokeWidth={0.8} opacity={0.45} />
            <text x={innerX} y={margin + 50} fontSize={15} letterSpacing={1.6} fill={c.inkMuted} opacity={0.85 * detailK}>VOL. XII · NO. 06</text>
            <text x={w - innerX} y={margin + 50} textAnchor="end" fontSize={15} letterSpacing={1.6} fill={c.inkMuted} opacity={0.85 * detailK}>MORNING EDITION</text>
            <line x1={innerX} y1={margin + 62} x2={innerX + innerW * mastK} y2={margin + 62} stroke={c.inkPrimary} strokeWidth={1} opacity={0.5} />
            <text x={w / 2} y={mastY} textAnchor="middle" fontSize={mastSize} fontWeight={700} letterSpacing={3 - 2 * mastK} fill={c.inkPrimary} opacity={clamp(mastK * 1.6)}>{masthead}</text>
            <line x1={innerX} y1={mastY + 20} x2={innerX + innerW * ruleK} y2={mastY + 20} stroke={c.inkPrimary} strokeWidth={2.6} />
            <line x1={innerX} y1={mastY + 27} x2={innerX + innerW * ruleK} y2={mastY + 27} stroke={c.inkPrimary} strokeWidth={1} opacity={0.8} />
            <g opacity={detailK}>
              <line x1={innerX} y1={mastY + 52} x2={w / 2 - 118} y2={mastY + 52} stroke={c.stroke} strokeWidth={1} opacity={0.6} />
              <text x={w / 2} y={mastY + 57} textAnchor="middle" fontSize={14} letterSpacing={2.4} fill={c.accent} fontWeight={700}>THE EDITORIAL DESK</text>
              <line x1={w / 2 + 118} y1={mastY + 52} x2={innerX + innerW} y2={mastY + 52} stroke={c.stroke} strokeWidth={1} opacity={0.6} />
            </g>
            <g opacity={clamp((enter - 0.12) / 0.55)}>
              <text x={innerX} y={bodyY + 50} fontSize={Math.min(48, (innerW * 0.88) / (15 * 0.58))} fontWeight={700} letterSpacing={1.2} fill={c.inkPrimary}>THE WEEK IN MOTION</text>
              <rect x={innerX} y={bodyY + 68} width={innerW * 0.64 * mastK} height={12} rx={3} fill={c.inkSecondary} opacity={0.55} />
              <rect x={innerX} y={bodyY + 88} width={innerW * 0.4 * mastK} height={12} rx={3} fill={c.inkMuted} opacity={0.38} />
              <line x1={innerX} y1={bodyY + 102} x2={innerX + innerW * ruleK} y2={bodyY + 102} stroke={c.inkPrimary} strokeWidth={1.4} opacity={0.7} />
            </g>
            {Array.from({ length: columns - 1 }, (_, i) => (
              <line key={i} x1={innerX + (i + 1) * (colW + gutter) - gutter / 2} y1={gridY + 6}
                x2={innerX + (i + 1) * (colW + gutter) - gutter / 2} y2={gridY + 6 + (gridH - 12) * ruleK}
                stroke={c.stroke} strokeWidth={1.1} opacity={0.5} />
            ))}
            {Array.from({ length: columns }, (_, col) => {
              const cx = innerX + col * (colW + gutter);
              const ck = easeOutCubic(clamp(staggerProgress(enter, col, columns, 0.45) / 0.82));
              if (ck <= 0.001) return null;
              const quoteH = 136;
              const quoteY = gridY + gridH - quoteH;
              const hasQuote = col === columns - 1;
              const isLead = col === 0;
              const linesBottom = hasQuote ? quoteY - 18 : gridY + gridH;
              const startY = isLead ? gridY + photoH + 48 : gridY + 6;
              const lineCount = Math.max(3, Math.min(28, Math.floor((linesBottom - startY) / 20)));
              return (
                <g key={col} opacity={clamp(ck * 1.7)} transform={`translate(0 ${(1 - ck) * 26})`}>
                  {isLead && (
                    <g>
                      <clipPath id={`${uid}-photo`}>
                        <rect x={cx} y={gridY} width={photoW} height={photoH} rx={3} />
                      </clipPath>
                      <g clipPath={`url(#${uid}-photo)`}>
                        <rect x={cx} y={gridY} width={photoW} height={photoH} fill={c.inkPrimary} />
                        <rect x={cx} y={gridY + photoH * 0.58} width={photoW} height={photoH * 0.42} fill={c.inkSecondary} />
                        <circle cx={cx + photoW * 0.7} cy={gridY + photoH * 0.28} r={photoH * 0.16} fill={c.highlight} opacity={0.85} />
                        <path d={`M${cx} ${gridY + photoH * 0.88} L${cx + photoW * 0.28} ${gridY + photoH * 0.56} L${cx + photoW * 0.5} ${gridY + photoH * 0.76} L${cx + photoW * 0.72} ${gridY + photoH * 0.48} L${cx + photoW} ${gridY + photoH * 0.84} V${gridY + photoH} H${cx}Z`} fill={c.accent} opacity={0.85} />
                        <circle cx={cx + photoW * 0.4} cy={gridY + photoH * 0.36} r={photoH * 0.11} fill={c.surface} opacity={0.9} />
                        <path d={`M${cx + photoW * 0.4 - photoH * 0.24} ${gridY + photoH * 0.64} q0 ${-photoH * 0.19} ${photoH * 0.24} ${-photoH * 0.19} q${photoH * 0.24} 0 ${photoH * 0.24} ${photoH * 0.19}Z`} fill={c.surface} opacity={0.9} />
                        {Array.from({ length: 9 }, (_, row) => Array.from({ length: 12 }, (_, dot) => (
                          <circle key={`${row}-${dot}`} cx={cx + 8 + (dot * (photoW - 16)) / 11} cy={gridY + 8 + (row * (photoH - 16)) / 8}
                            r={1.1 + 0.6 * rnd(row * 12 + dot)} fill={c.bg} opacity={0.2} />
                        )))}
                      </g>
                      <rect x={cx} y={gridY} width={photoW} height={photoH} rx={3} fill="none" stroke={c.inkPrimary} strokeWidth={1.2} />
                      <rect x={cx} y={gridY + photoH + 12} width={colW * 0.78} height={8} rx={2} fill={c.inkSecondary} opacity={0.62} />
                      <rect x={cx} y={gridY + photoH + 26} width={colW * 0.52} height={6} rx={2} fill={c.inkMuted} opacity={0.45} />
                    </g>
                  )}
                  {col === 1 && !isLead && (
                    <g>
                      <rect x={cx} y={gridY} width={54} height={54} rx={3} fill={c.accent} />
                      <text x={cx + 27} y={gridY + 40} textAnchor="middle" fontSize={38} fontWeight={700} fill={c.bg}>T</text>
                    </g>
                  )}
                  {Array.from({ length: lineCount }, (_, row) => {
                    const shifted = col === 1 && row < 3;
                    const wBar = colW * (0.62 + 0.34 * rnd(col * 29 + row * 7 + 3));
                    return (
                      <rect key={row} x={cx + (shifted ? 68 : 0)} y={startY + row * 20}
                        width={shifted ? Math.min(wBar, colW - 68) : wBar} height={8} rx={2}
                        fill={row === 0 && col > 1 ? c.inkSecondary : c.inkMuted} opacity={row === 0 && col > 1 ? 0.6 : 0.34} />
                    );
                  })}
                  {hasQuote && (
                    <g transform={`translate(${cx} ${quoteY})`}>
                      <rect width={colW} height={quoteH} rx={4} fill={c.surfaceAlt} stroke={c.stroke} strokeWidth={1.2} />
                      <rect x={0} y={0} width={7} height={quoteH} fill={c.accent} />
                      <text x={20} y={50} fontSize={58} fontWeight={700} fill={c.accent}>“</text>
                      <rect x={54} y={24} width={colW - 78} height={10} rx={3} fill={c.inkPrimary} opacity={0.82} />
                      <rect x={54} y={44} width={colW - 108} height={10} rx={3} fill={c.inkPrimary} opacity={0.82} />
                      <rect x={54} y={64} width={colW - 86} height={10} rx={3} fill={c.inkPrimary} opacity={0.6} />
                      <rect x={54} y={96} width={82} height={8} rx={2} fill={c.accent} opacity={0.8} />
                    </g>
                  )}
                </g>
              );
            })}
            {readK > 0.001 && columns > 1 && (
              <rect x={innerX + colW + gutter} y={readY} width={colW * 0.72} height={6} rx={3} fill={c.accent} opacity={0.8 * readK} />
            )}
          </g>
        </g>
      </g>
    </svg>
  );
}

export default Preview;
