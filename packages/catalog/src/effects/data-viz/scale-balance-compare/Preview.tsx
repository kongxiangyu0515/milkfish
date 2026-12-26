import React from "react";
import { resolvePhaseProgress, easeOutCubic, easeInCubic, easeInOutCubic, clamp } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { paramsSchema, type Params } from "./schema";

export function Preview({ timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const { width: w, height: h, viewBox } = getViewport(aspectRatio);
  const c = palette.tokens;
  const { enterProgress: enter, holdProgress: hold, exitProgress: exit } = resolvePhaseProgress(timeMs, durationMs, timing);
  const parsed = paramsSchema.safeParse(params);
  if (!parsed.success) return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}>
      <rect width={w} height={h} fill={c.bg} />
      <text x={w / 2} y={h / 2} textAnchor="middle" fontSize={32} fill={c.inkPrimary}>No data</text>
    </svg>
  );
  const { title, leftLabel, rightLabel, leftValue, rightValue } = parsed.data;
  const cx = w / 2;
  const pivotY = h * 0.68;
  const beamHalf = w * 0.34;
  const fill = easeInOutCubic(clamp(hold / 0.5));
  const diff = rightValue - leftValue;
  const maxTilt = 14;
  const tilt = clamp(diff / 10) * maxTilt * fill;
  const rad = tilt * Math.PI / 180;
  const panBlock = (x: number, y: number, count: number) => {
    const blocks = [];
    for (let i = 0; i < count; i++) {
      blocks.push(<rect key={i} x={x - 34 + (i % 2) * 34} y={y - (Math.floor(i / 2) + 1) * 16} width={34} height={16} rx={3} fill={c.inkSecondary} />);
    }
    return blocks;
  };
  const leftPanX = cx - beamHalf;
  const rightPanX = cx + beamHalf;
  const leftY = pivotY - Math.sin(rad) * beamHalf;
  const rightY = pivotY + Math.sin(rad) * beamHalf;
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fill={c.inkPrimary} fontWeight={600}>
      <rect width={w} height={h} fill={c.bg} />
      <g opacity={easeOutCubic(enter) * (1 - easeInCubic(exit))}>
        <text x={cx} y={h * 0.13} textAnchor="middle" fontSize={Math.min(44, w * 0.8 / Math.max(1, title.length))}>{title}</text>
        <path d={`M${cx} ${pivotY}L${cx - 26} ${pivotY + 60}L${cx + 26} ${pivotY + 60}Z`} fill={c.inkMuted} />
        <rect x={cx - 8} y={pivotY - 30} width={16} height={40} rx={4} fill={c.inkPrimary} />
        <g transform={`rotate(${tilt} ${cx} ${pivotY})`}>
          <line x1={cx - beamHalf} y1={pivotY} x2={cx + beamHalf} y2={pivotY} stroke={c.inkPrimary} strokeWidth={10} strokeLinecap="round" />
        </g>
        <g transform={`translate(${leftPanX} ${leftY})`}>
          <line x1={-40} y1={0} x2={-40} y2={36} stroke={c.stroke} strokeWidth={3} />
          <line x1={40} y1={0} x2={40} y2={36} stroke={c.stroke} strokeWidth={3} />
          <path d={`M-46 36H46L30 66H-30Z`} fill={c.surface} stroke={c.stroke} strokeWidth={2} />
          <g transform="translate(0 60)">{panBlock(0, 0, Math.round(leftValue * fill))}</g>
        </g>
        <g transform={`translate(${rightPanX} ${rightY})`}>
          <line x1={-40} y1={0} x2={-40} y2={36} stroke={c.stroke} strokeWidth={3} />
          <line x1={40} y1={0} x2={40} y2={36} stroke={c.stroke} strokeWidth={3} />
          <path d={`M-46 36H46L30 66H-30Z`} fill={c.surface} stroke={c.stroke} strokeWidth={2} />
          <g transform="translate(0 60)">{panBlock(0, 0, Math.round(rightValue * fill))}</g>
        </g>
        <text x={leftPanX} y={h * 0.92} textAnchor="middle" fontSize={Math.min(26, w * 0.2 / Math.max(1, leftLabel.length))} fill={c.inkSecondary}>{leftLabel}</text>
        <text x={rightPanX} y={h * 0.92} textAnchor="middle" fontSize={Math.min(26, w * 0.2 / Math.max(1, rightLabel.length))} fill={c.inkSecondary}>{rightLabel}</text>
        <text x={leftPanX} y={leftY - 110} textAnchor="middle" fontSize={40} fontWeight={800} fill={diff < 0 ? c.accent : c.inkMuted}>{leftValue}</text>
        <text x={rightPanX} y={rightY - 110} textAnchor="middle" fontSize={40} fontWeight={800} fill={diff > 0 ? c.accent : c.inkMuted}>{rightValue}</text>
      </g>
    </svg>
  );
}

export default Preview;
