import React, { useId } from "react";
import { clamp, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { paramsSchema, defaultParams, type Params } from "./schema";

export function Preview({ timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const rawId = useId();
  const uid = "fx6wpg" + rawId.replace(/[^a-zA-Z0-9]/g, "");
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
  const { cell, markers } = parsed.success ? parsed.data : defaultParams;
  const rnd = (n: number) => {
    const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return v - Math.floor(v);
  };

  const margin = 40;
  const sheetW = w - margin * 2;
  const sheetH = h - margin * 2;
  const gx0 = margin + 34;
  const gy0 = margin + 34;
  const gw = sheetW - 68;
  const gh = sheetH - 68;
  const cols = Math.max(4, Math.floor(gw / cell));
  const rows = Math.max(4, Math.floor(gh / cell));
  const gridX = gx0 + (gw - cols * cell) / 2;
  const gridY = gy0 + (gh - rows * cell) / 2;
  const sheetK = easeOutCubic(clamp(enter / 0.84));
  const outK = exit * exit;
  const revealK = easeOutCubic(clamp(enter / 0.92));
  const labelK = clamp((revealK - 0.25) * 1.6);
  const sheetOp = clamp(enter * 3) * (1 - outK);
  const sheetShift = (1 - sheetK) * 42 + outK * 34;
  const markerK = easeOutCubic(clamp((enter - 0.3) / 0.7)) * (1 - outK);
  const travelT = 0.5 - 0.5 * Math.cos(hold * Math.PI * 2);
  const mx = gx0 + gw * (0.22 + 0.56 * travelT);
  const my = gy0 + gh * (0.7 - 0.42 * travelT);
  const clockX = Math.round((mx - gridX) / cell);
  const clockY = Math.round((my - gridY) / cell);
  const chipW = 104;
  const chipH = 28;
  const chipX = clamp(mx + 18, margin + 16, w - margin - chipW - 16);
  const chipY = clamp(my - 46, margin + 16, h - margin - chipH - 16);

  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" viewBox={viewBox} className={className}
      fontFamily="Arial, sans-serif" fill={c.inkPrimary}>
      <rect width="100%" height="100%" fill={c.bg} />
      <g transform={`scale(${scale})`}>
        <g opacity={sheetOp} transform={`translate(0 ${sheetShift})`}>
          <rect x={margin + 8} y={margin + 11} width={sheetW} height={sheetH} rx={12} fill={c.surfaceAlt} />
          <rect x={margin} y={margin} width={sheetW} height={sheetH} rx={12} fill={c.surface} stroke={c.stroke} strokeWidth={1.6} />
          <clipPath id={`${uid}-sheet`}>
            <rect x={margin} y={margin} width={sheetW} height={sheetH} rx={12} />
          </clipPath>
          <g clipPath={`url(#${uid}-sheet)`}>
            <rect x={margin} y={margin} width={sheetW} height={sheetH} fill={c.accentSoft} opacity={0.18} />
            {Array.from({ length: 110 }, (_, i) => (
              <circle key={i} cx={margin + 8 + rnd(i * 3 + 1) * (sheetW - 16)} cy={margin + 8 + rnd(i * 3 + 2) * (sheetH - 16)}
                r={0.8 + rnd(i * 3 + 3) * 1.2} fill={c.inkMuted} opacity={0.1} />
            ))}
            <clipPath id={`${uid}-reveal`}>
              <rect x={w / 2 - (gw / 2 + 30) * revealK} y={h / 2 - (gh / 2 + 30) * revealK}
                width={(gw + 60) * revealK} height={(gh + 60) * revealK} />
            </clipPath>
            <g clipPath={`url(#${uid}-reveal)`}>
              {Array.from({ length: cols + 1 }, (_, i) => (
                <line key={`v${i}`} x1={gridX + i * cell} y1={gridY} x2={gridX + i * cell} y2={gridY + rows * cell}
                  stroke={i % 4 === 0 ? c.accent : c.stroke} strokeWidth={i % 4 === 0 ? 1.2 : 0.7}
                  opacity={i % 4 === 0 ? 0.42 : 0.2} />
              ))}
              {Array.from({ length: rows + 1 }, (_, i) => (
                <line key={`h${i}`} x1={gridX} y1={gridY + i * cell} x2={gridX + cols * cell} y2={gridY + i * cell}
                  stroke={i % 4 === 0 ? c.accent : c.stroke} strokeWidth={i % 4 === 0 ? 1.2 : 0.7}
                  opacity={i % 4 === 0 ? 0.42 : 0.2} />
              ))}
              <line x1={w / 2} y1={gridY} x2={w / 2} y2={gridY + rows * cell} stroke={c.accent} strokeWidth={2} opacity={0.76} />
              <line x1={gridX} y1={h / 2} x2={gridX + cols * cell} y2={h / 2} stroke={c.accent} strokeWidth={2} opacity={0.76} />
              {Array.from({ length: cols + 1 }, (_, i) => i % 4 === 0 ? (
                <text key={`tv${i}`} x={gridX + i * cell} y={gy0 - 12} textAnchor="middle" fontSize={12} fontWeight={700}
                  fill={c.inkMuted} opacity={0.78 * labelK}>{String(i).padStart(2, "0")}</text>
              ) : null)}
              {Array.from({ length: rows + 1 }, (_, i) => i % 4 === 0 ? (
                <text key={`lh${i}`} x={gx0 - 12} y={gridY + i * cell + 4} textAnchor="end" fontSize={12} fontWeight={700}
                  fill={c.inkMuted} opacity={0.78 * labelK}>{String(i).padStart(2, "0")}</text>
              ) : null)}
            </g>
            <path d={`M${margin + sheetW - 34} ${margin} h34 v34Z`} fill={c.accentSoft} stroke={c.stroke} strokeWidth={1.2} opacity={0.9} />
            <path d={`M${margin + 16} ${margin + 16} h22 M${margin + 16} ${margin + 16} v22 M${margin + sheetW - 16} ${margin + sheetH - 16} h-22 M${margin + sheetW - 16} ${margin + sheetH - 16} v-22`}
              stroke={c.accent} strokeWidth={2} fill="none" opacity={0.7} />
            {markers && markerK > 0.001 && (
              <g opacity={markerK}>
                <line x1={margin + 24} y1={my} x2={margin + sheetW - 24} y2={my} stroke={c.accent} strokeWidth={1.2} strokeDasharray="6 8" opacity={0.55} />
                <line x1={mx} y1={margin + 24} x2={mx} y2={margin + sheetH - 24} stroke={c.accent} strokeWidth={1.2} strokeDasharray="6 8" opacity={0.55} />
                <circle cx={mx} cy={my} r={20 + 12 * (0.5 + 0.5 * Math.sin(hold * Math.PI * 8))} fill="none" stroke={c.accent} strokeWidth={2} opacity={0.36} />
                <circle cx={mx} cy={my} r={19} fill={c.bg} stroke={c.accent} strokeWidth={3} />
                <circle cx={mx} cy={my} r={5.5} fill={c.accent} />
                <rect x={chipX} y={chipY} width={chipW} height={chipH} rx={14} fill={c.inkPrimary} opacity={0.92} />
                <text x={chipX + chipW / 2} y={chipY + 19} textAnchor="middle" fontSize={13} fontWeight={700} fill={c.bg}>
                  {`X ${String(clockX).padStart(2, "0")}  Y ${String(clockY).padStart(2, "0")}`}
                </text>
              </g>
            )}
          </g>
        </g>
      </g>
    </svg>
  );
}

export default Preview;
