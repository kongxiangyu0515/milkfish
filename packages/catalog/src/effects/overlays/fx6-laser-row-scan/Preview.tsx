import React, { useId } from "react";
import { clamp, easeOutCubic, resolvePhaseProgress, staggerProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { paramsSchema, defaultParams, type Params } from "./schema";

export function Preview({ timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const rawId = useId();
  const uid = "fx6lrs" + rawId.replace(/[^a-zA-Z0-9]/g, "");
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
  const { rows, columns } = parsed.success ? parsed.data : defaultParams;
  const rnd = (n: number) => {
    const v = Math.sin(n * 43.3 + 13.7) * 43758.5453;
    return v - Math.floor(v);
  };

  const margin = 44;
  const cardW = w - margin * 2;
  const cardH = h - margin * 2;
  const innerX = margin + 24;
  const innerW = cardW - 48;
  const headerY = margin + 18;
  const headerH = 54;
  const rowsY = margin + 92;
  const rowsH = cardH - 92 - 24;
  const rowH = rowsH / rows;
  const dataX = innerX + 66;
  const dataW = innerW - 66;
  const colW = dataW / columns;
  const enterK = easeOutCubic(clamp(enter / 0.82));
  const outK = exit * exit;
  const cardOp = clamp(enter * 3.4) * (1 - outK);
  const scanOn = clamp(enter * 2.6) * (1 - clamp(exit * 1.3));
  const scan = clamp(enter * 0.18 + hold * 0.82);
  const pos = scan * (rows - 1);
  const activeIdx = Math.min(rows - 1, Math.max(0, Math.round(pos)));
  const laserY = rowsY + (pos + 0.5) * rowH;
  const activeY = rowsY + activeIdx * rowH;
  const pulse = 0.5 + 0.5 * Math.sin(hold * Math.PI * 10);

  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" viewBox={viewBox} className={className}
      fontFamily="Arial, sans-serif" fill={c.inkPrimary}>
      <rect width="100%" height="100%" fill={c.bg} />
      <defs>
        <linearGradient id={`${uid}-laser`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={c.highlight} stopOpacity="0" />
          <stop offset="0.18" stopColor={c.highlight} stopOpacity="0.55" />
          <stop offset="0.5" stopColor={c.accent} stopOpacity="0.8" />
          <stop offset="0.82" stopColor={c.highlight} stopOpacity="0.55" />
          <stop offset="1" stopColor={c.highlight} stopOpacity="0" />
        </linearGradient>
      </defs>
      <g transform={`scale(${scale})`}>
        <g opacity={cardOp} transform={`translate(0 ${(1 - enterK) * 26 + outK * 22})`}>
          <rect x={margin + 8} y={margin + 10} width={cardW} height={cardH} rx={20} fill={c.surfaceAlt} opacity={0.9} />
          <rect x={margin} y={margin} width={cardW} height={cardH} rx={20} fill={c.surface} stroke={c.stroke} strokeWidth={1.6} />
          <rect x={innerX} y={headerY} width={innerW} height={headerH} rx={12} fill={c.inkPrimary} />
          <rect x={innerX + 18} y={headerY + 21} width={30} height={12} rx={4} fill={c.bg} opacity={0.45} />
          {Array.from({ length: columns }, (_, k) => (
            <text key={k} x={dataX + (k + 0.5) * colW} y={headerY + 33} textAnchor="middle" fontSize={16} fontWeight={800}
              letterSpacing={1.4} fill={c.bg} opacity={k === 0 ? 0.6 : 0.92}>{k === 0 ? "ITEM" : `FIELD ${k}`}</text>
          ))}
          {Array.from({ length: rows }, (_, i) => {
            const ry = rowsY + i * rowH;
            const cy = ry + rowH / 2;
            const rowK = easeOutCubic(clamp(staggerProgress(enter, i, rows, 0.55) / 0.72));
            const isActive = i === activeIdx;
            const visited = i < activeIdx;
            return (
              <g key={i} opacity={rowK} transform={`translate(${(1 - rowK) * 22} 0)`}>
                {visited && <rect x={margin + 16} y={ry + 5} width={cardW - 32} height={rowH - 10} rx={10} fill={c.accentSoft} opacity={0.3 * scanOn} />}
                {isActive && <rect x={margin + 16} y={ry + 5} width={cardW - 32} height={rowH - 10} rx={10} fill={c.accentSoft} opacity={0.92 * scanOn} />}
                {isActive && <rect x={margin + 16} y={ry + 5} width={8} height={rowH - 10} rx={4} fill={c.accent} opacity={scanOn} />}
                {i > 0 && <line x1={margin + 26} y1={ry} x2={margin + cardW - 26} y2={ry} stroke={c.stroke} strokeWidth={1} opacity={0.35} />}
                <text x={innerX + 22} y={cy + 6} textAnchor="middle" fontSize={16} fontWeight={700} fill={isActive ? c.accent : c.inkMuted}>
                  {String(i + 1).padStart(2, "0")}
                </text>
                <rect x={dataX + 16} y={cy - 12} width={colW * 0.52} height={13} rx={6} fill={isActive ? c.inkPrimary : c.inkSecondary} opacity={isActive ? 0.92 : 0.62} />
                <rect x={dataX + 16} y={cy + 8} width={colW * 0.32} height={8} rx={4} fill={c.inkMuted} opacity={0.45} />
                {Array.from({ length: columns - 1 }, (_, k) => {
                  const col = k + 1;
                  const cx = dataX + (col + 0.5) * colW;
                  const value = (120 + rnd(i * 19 + col * 7 + 2) * 8600) / 10;
                  const up = rnd(i * 5 + col * 13 + 9) > 0.42;
                  const pillW = Math.min(colW * 0.78, 160);
                  const pillH = Math.min(38, rowH * 0.46);
                  return (
                    <g key={k}>
                      <rect x={cx - pillW / 2} y={cy - pillH / 2} width={pillW} height={pillH} rx={pillH / 2}
                        fill={isActive ? c.bg : c.surfaceAlt} stroke={isActive ? c.accent : c.stroke} strokeWidth={isActive ? 1.8 : 1} />
                      <circle cx={cx - pillW / 2 + pillH * 0.5} cy={cy} r={pillH * 0.18} fill={up ? c.success : c.danger} />
                      <text x={cx + pillH * 0.22} y={cy + pillH * 0.17} textAnchor="middle" fontSize={Math.min(19, pillH * 0.56)} fontWeight={700}
                        fill={isActive ? c.inkPrimary : c.inkSecondary}>{value.toFixed(1)}</text>
                    </g>
                  );
                })}
              </g>
            );
          })}
          {scanOn > 0.001 && (
            <g opacity={scanOn}>
              <rect x={margin + 14} y={activeY + 4} width={cardW - 28} height={rowH - 8} rx={11} fill="none" stroke={c.accent} strokeWidth={2.4} />
              <path d={`M${margin + 14} ${activeY + 26} V${activeY + 4} H${margin + 38} M${margin + cardW - 38} ${activeY + 4} H${margin + cardW - 14} V${activeY + 26}
                M${margin + 14} ${activeY + rowH - 26} V${activeY + rowH - 4} H${margin + 38} M${margin + cardW - 38} ${activeY + rowH - 4} H${margin + cardW - 14} V${activeY + rowH - 26}`}
                fill="none" stroke={c.accent} strokeWidth={3.4} strokeLinecap="round" />
              <rect x={innerX - 8} y={laserY - 11} width={innerW + 16} height={22} rx={11} fill={`url(#${uid}-laser)`} opacity={0.72 + 0.28 * pulse} />
              <line x1={innerX + 4} y1={laserY} x2={innerX + innerW - 4} y2={laserY} stroke={c.accent} strokeWidth={4} />
              <line x1={innerX + 4} y1={laserY} x2={innerX + innerW - 4} y2={laserY} stroke={c.bg} strokeWidth={1.4} opacity={0.9} />
              <circle cx={innerX + 4} cy={laserY} r={6} fill={c.highlight} />
              <circle cx={innerX + innerW - 4} cy={laserY} r={6} fill={c.highlight} />
              <circle cx={innerX + 12} cy={laserY} r={14 + 9 * pulse} fill="none" stroke={c.highlight} strokeWidth={2} opacity={0.5} />
            </g>
          )}
        </g>
      </g>
    </svg>
  );
}

export default Preview;
