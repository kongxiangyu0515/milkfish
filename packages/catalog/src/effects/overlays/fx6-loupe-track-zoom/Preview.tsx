import React, { useId } from "react";
import { clamp, easeOutBack, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { paramsSchema, defaultParams, type Params } from "./schema";

export function Preview({ timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const rawId = useId();
  const uid = "fx6ltz" + rawId.replace(/[^a-zA-Z0-9]/g, "");
  const { width, height, viewBox } = getViewport(aspectRatio);
  const scale = Math.min(width, height) / 1000;
  const w = width / scale;
  const h = height / scale;
  const c = palette.tokens;
  const phase = resolvePhaseProgress(timeMs, durationMs, timing);
  const enter = phase.enterProgress;
  const hold = phase.holdProgress;
  const exit = phase.exitProgress;
  const parsed = paramsSchema.safeParse(params);
  const { zoom, row, travel } = parsed.success ? parsed.data : defaultParams;

  const margin = 44;
  const docW = w - margin * 2;
  const docH = h - margin * 2;
  const rowsY = margin + 96;
  const rowH = (docH - 120) / 6;
  const targetRow = clamp(row, 1, 6) - 1;
  const R = Math.min(122, w * 0.115);
  const span = (w * travel) / 100;
  const startX = clamp(w / 2 - span / 2, R + 30, w - R - 30);
  const endX = clamp(w / 2 + span / 2, R + 30, w - R - 30);
  const rowCenterY = rowsY + (targetRow + 0.5) * rowH;
  const lx = startX + (endX - startX) * hold;
  const ly = rowCenterY + Math.sin(hold * Math.PI * 4) * 5;
  const docK = clamp(enter * 3.4);
  const lensEnter = easeOutCubic(clamp(enter / 0.84));
  const outK = exit * exit;
  const lensOp = clamp(enter * 3) * (1 - clamp(exit * 1.5));
  const lensScale = Math.max(0, 0.55 + 0.45 * easeOutBack(clamp((enter - 0.08) / 0.92), 1.25)) * (1 - outK);
  const riseY = (1 - lensEnter) * 96 - outK * 120;
  const zoomLabel = `${zoom.toFixed(1)}×`;
  const lensX = lx;
  const lensY = ly + riseY;
  const active = (i: number) => i === targetRow;

  function documentBody() {
    return (
      <g>
        <rect x={margin} y={margin} width={docW} height={docH} rx={20} fill={c.surface} stroke={c.stroke} strokeWidth={1.6} />
        <rect x={margin + 18} y={margin + 18} width={docW - 36} height={56} rx={14} fill={c.surfaceAlt} />
        {[0, 1, 2].map(i => <circle key={i} cx={margin + 40 + i * 20} cy={margin + 46} r={5.5} fill={i === 0 ? c.accent : c.stroke} />)}
        <rect x={margin + 110} y={margin + 39} width={210} height={14} rx={7} fill={c.inkPrimary} opacity={0.82} />
        <rect x={margin + docW - 128} y={margin + 34} width={92} height={24} rx={12} fill={c.accentSoft} />
        <rect x={margin + docW - 114} y={margin + 43} width={64} height={6} rx={3} fill={c.accent} />
        <line x1={margin + 18} y1={margin + 90} x2={margin + docW - 18} y2={margin + 90} stroke={c.stroke} strokeWidth={1.2} opacity={0.55} />
        {Array.from({ length: 6 }, (_, i) => {
          const ry = rowsY + i * rowH;
          const cy = ry + rowH / 2;
          const on = active(i);
          const wid = docW - 200;
          const labelW = wid * [0.36, 0.28, 0.44, 0.31, 0.38, 0.3][i]!;
          const subW = wid * [0.22, 0.18, 0.3, 0.2, 0.24, 0.19][i]!;
          return (
            <g key={i}>
              {i > 0 && <line x1={margin + 22} y1={ry} x2={margin + docW - 22} y2={ry} stroke={c.stroke} strokeWidth={1} opacity={0.3} />}
              {on && <rect x={margin + 16} y={ry + 8} width={docW - 32} height={rowH - 16} rx={12} fill={c.accentSoft} opacity={0.76} />}
              {on && <rect x={margin + 16} y={ry + 8} width={8} height={rowH - 16} rx={4} fill={c.accent} />}
              <rect x={margin + 38} y={cy - 15} width={40} height={30} rx={8} fill={on ? c.accent : c.bg} stroke={c.stroke} strokeWidth={1} />
              <text x={margin + 58} y={cy + 6} textAnchor="middle" fontSize={16} fontWeight={700} fill={on ? c.bg : c.inkMuted}>0{i + 1}</text>
              <rect x={margin + 96} y={cy - 13} width={labelW} height={14} rx={6} fill={on ? c.inkPrimary : c.inkSecondary} opacity={on ? 0.9 : 0.6} />
              <rect x={margin + 96} y={cy + 8} width={subW} height={9} rx={4.5} fill={c.inkMuted} opacity={0.45} />
              {[0, 1, 2].map(k => (
                <rect key={k} x={margin + docW * 0.57 + k * 52} y={cy - 5} width={36} height={10} rx={5}
                  fill={on ? c.accent : c.surfaceAlt} stroke={c.stroke} strokeWidth={0.8} opacity={on ? 0.85 : 0.9} />
              ))}
              <rect x={w - margin - 132} y={cy - 10} width={84} height={20} rx={10} fill={on ? c.accent : c.accentSoft} opacity={0.9} />
              <circle cx={w - margin - 110} cy={cy} r={5} fill={on ? c.bg : c.accent} />
              <rect x={w - margin - 96} y={cy - 3.5} width={36} height={7} rx={3.5} fill={on ? c.bg : c.accent} opacity={0.8} />
            </g>
          );
        })}
      </g>
    );
  }

  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" viewBox={viewBox} className={className}
      fontFamily="Arial, sans-serif" fill={c.inkPrimary}>
      <rect width="100%" height="100%" fill={c.bg} />
      <defs>
        <clipPath id={`${uid}-lens`}>
          <circle cx={lensX} cy={lensY} r={Math.max(0, R * lensScale)} />
        </clipPath>
      </defs>
      <g transform={`scale(${scale})`}>
        <g opacity={docK}>{documentBody()}</g>
        {lensOp > 0.001 && lensScale > 0.001 && (
          <g opacity={lensOp}>
            <g transform={`translate(${lensX} ${lensY}) scale(${lensScale}) translate(${-lensX} ${-lensY})`}>
              <line x1={lensX + R * 0.72} y1={lensY + R * 0.72} x2={lensX + R * 1.65} y2={lensY + R * 1.65}
                stroke={c.inkPrimary} strokeWidth={30} strokeLinecap="round" />
              <line x1={lensX + R * 0.86} y1={lensY + R * 0.86} x2={lensX + R * 1.56} y2={lensY + R * 1.56}
                stroke={c.surfaceAlt} strokeWidth={10} strokeLinecap="round" />
              <circle cx={lensX + R * 1.66} cy={lensY + R * 1.66} r={19} fill={c.inkPrimary} />
              <circle cx={lensX + R * 1.66} cy={lensY + R * 1.66} r={8} fill={c.accent} />
              <circle cx={lensX + 8} cy={lensY + 11} r={R + 2} fill={c.surfaceAlt} opacity={0.9} />
              <circle cx={lensX} cy={lensY} r={R + 3} fill={c.bg} />
              <g clipPath={`url(#${uid}-lens)`}>
                <g transform={`translate(${lensX} ${lensY}) scale(${zoom}) translate(${-lensX} ${-lensY})`}>
                  {documentBody()}
                </g>
                <circle cx={lensX} cy={lensY} r={R * lensScale} fill={c.highlight} opacity={0.12} />
                <line x1={lensX - 18} y1={lensY} x2={lensX + 18} y2={lensY} stroke={c.accent} strokeWidth={2.5} opacity={0.85} />
                <line x1={lensX} y1={lensY - 18} x2={lensX} y2={lensY + 18} stroke={c.accent} strokeWidth={2.5} opacity={0.85} />
                <circle cx={lensX} cy={lensY} r={5} fill={c.accent} />
              </g>
              <circle cx={lensX} cy={lensY} r={R} fill="none" stroke={c.inkPrimary} strokeWidth={8} />
              <circle cx={lensX} cy={lensY} r={R - 6} fill="none" stroke={c.accent} strokeWidth={4} />
              <path d={`M${lensX - R * 0.7} ${lensY - R * 0.3} A${R * 0.8} ${R * 0.8} 0 0 1 ${lensX - R * 0.2} ${lensY - R * 0.74}`}
                fill="none" stroke={c.bg} strokeWidth={8} strokeLinecap="round" opacity={0.82} />
            </g>
            <g transform={`translate(${clamp(lensX + R * 0.55, 60, w - 100)} ${clamp(lensY - R * 0.92, 60, h - 60)})`} opacity={lensOp}>
              <rect x={-46} y={-19} width={92} height={38} rx={19} fill={c.inkPrimary} />
              <text x={0} y={7} textAnchor="middle" fontSize={19} fontWeight={800} fill={c.bg}>{zoomLabel}</text>
            </g>
          </g>
        )}
      </g>
    </svg>
  );
}

export default Preview;
