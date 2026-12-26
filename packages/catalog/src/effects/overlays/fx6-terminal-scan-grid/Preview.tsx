import React, { useId } from "react";
import { clamp, easeOutCubic, resolvePhaseProgress, staggerProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { paramsSchema, defaultParams, type Params } from "./schema";

export function Preview({ timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const rawId = useId();
  const uid = "fx6tsg" + rawId.replace(/[^a-zA-Z0-9]/g, "");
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
  const input = parsed.success ? parsed.data : defaultParams;
  const cols = isPortrait ? Math.max(4, Math.min(10, Math.round(input.columns * 0.62))) : input.columns;
  const rows = isPortrait ? Math.min(10, input.rows + 2) : input.rows;
  const rnd = (n: number) => {
    const v = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
    return v - Math.floor(v);
  };

  const margin = 40;
  const winW = w - margin * 2;
  const winH = h - margin * 2;
  const headerH = 58;
  const footerH = 42;
  const padX = 26;
  const tilesX = margin + padX;
  const tilesY = margin + headerH + 22;
  const tilesW = winW - padX * 2;
  const tilesH = winH - headerH - footerH - 40;
  const gap = 13;
  const tileW = (tilesW - gap * (cols - 1)) / cols;
  const tileH = (tilesH - gap * (rows - 1)) / rows;
  const enterK = easeOutCubic(clamp(enter / 0.86));
  const outK = easeOutCubic(exit);
  const boot = clamp(enter * 3.2) * (1 - outK);
  const headerK = easeOutCubic(clamp(enter / 0.6));
  const beamOp = clamp(enter * 2.4) * (1 - outK);
  const beamPhase = (hold * 2) % 1;
  const beamX = tilesX - 46 + (tilesW + 92) * beamPhase;
  const centerX = w / 2;
  const centerY = h / 2;
  const winScale = 1 - 0.055 * outK;
  const livePulse = 0.5 + 0.5 * Math.sin(hold * Math.PI * 8);
  const tickerShift = -((hold * 260) % 420);

  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" viewBox={viewBox} className={className}
      fontFamily="Arial, sans-serif" fill={c.inkPrimary}>
      <rect width="100%" height="100%" fill={c.bg} />
      <defs>
        <linearGradient id={`${uid}-beam`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={c.accent} stopOpacity="0" />
          <stop offset="0.5" stopColor={c.highlight} stopOpacity="0.55" />
          <stop offset="1" stopColor={c.accent} stopOpacity="0" />
        </linearGradient>
        <clipPath id={`${uid}-win`}>
          <rect x={margin} y={margin} width={winW} height={winH} rx={18} />
        </clipPath>
      </defs>
      <g transform={`scale(${scale})`}>
        <g opacity={boot} transform={`translate(${centerX} ${centerY + (1 - enterK) * 28}) scale(${winScale}) translate(${-centerX} ${-centerY})`}>
          <rect x={margin + 10} y={margin + 14} width={winW} height={winH} rx={18} fill={c.surfaceAlt} opacity={0.85} />
          <rect x={margin} y={margin} width={winW} height={winH} rx={18} fill={c.inkPrimary} />
          <g clipPath={`url(#${uid}-win)`}>
            <rect x={margin} y={margin} width={winW} height={headerH} fill={c.accent} />
            {[0, 1, 2].map(i => (
              <circle key={i} cx={margin + 26 + i * 22} cy={margin + 29} r={6.5} fill={c.bg} opacity={0.82 - i * 0.16} />
            ))}
            <text x={margin + 104} y={margin + 36} fontSize={23} fontWeight={800} letterSpacing={1.2} fill={c.bg}>MARKET SCAN</text>
            <rect x={margin + 104} y={margin + 44} width={92 * headerK} height={4} rx={2} fill={c.bg} opacity={0.65} />
            <circle cx={margin + winW - 128} cy={margin + 29} r={7} fill={c.bg} opacity={0.45 + 0.55 * livePulse} />
            <text x={margin + winW - 112} y={margin + 35} fontSize={16} fontWeight={700} fill={c.bg} opacity={0.92}>LIVE FEED</text>
            {Array.from({ length: cols * rows }, (_, idx) => {
              const i = idx % cols;
              const j = Math.floor(idx / cols);
              const tx = tilesX + i * (tileW + gap);
              const ty = tilesY + j * (tileH + gap);
              const tK = clamp(staggerProgress(enter, i + j * 0.5, cols + rows, 0.55) / 0.6);
              const tEase = easeOutCubic(tK);
              const lit = clamp(1 - Math.abs(tx + tileW / 2 - beamX) / (tileW * 0.92));
              const change = (rnd(idx + 1) - 0.42) * 9.4;
              const points = Array.from({ length: 6 }, (_, k) => {
                const px = tx + 10 + (tileW - 20) * (k / 5);
                const py = ty + tileH * 0.72 - (rnd(idx * 7 + k) - 0.5) * tileH * 0.28 + (k / 5 - 0.5) * change * 1.4;
                return `${px.toFixed(1)},${py.toFixed(1)}`;
              }).join(" ");
              return (
                <g key={idx} opacity={tEase * (1 - 0.42 * (1 - tEase))} transform={`translate(0 ${(1 - tEase) * 18})`}>
                  <rect x={tx} y={ty} width={tileW} height={tileH} rx={9} fill={c.inkSecondary} fillOpacity={0.2} />
                  <rect x={tx} y={ty} width={tileW} height={tileH} rx={9} fill="none" stroke={c.stroke} strokeWidth={1.2} opacity={0.55} />
                  <rect x={tx} y={ty} width={tileW} height={tileH} rx={9} fill={c.accent} opacity={0.56 * lit * beamOp} />
                  <rect x={tx} y={ty} width={tileW} height={tileH} rx={9} fill="none" stroke={c.highlight} strokeWidth={2} opacity={clamp(lit * 1.4) * beamOp * 0.9} />
                  <text x={tx + 11} y={ty + 22} fontSize={Math.max(10, Math.min(14, tileW * 0.11))} fontWeight={700} fill={c.bg} opacity={0.82}>
                    {`SYM ${String(idx + 1).padStart(2, "0")}`}
                  </text>
                  <text x={tx + tileW - 11} y={ty + 23} textAnchor="end" fontSize={Math.max(10, Math.min(15, tileW * 0.12))} fontWeight={800}
                    fill={change >= 0 ? c.success : c.danger}>{`${change >= 0 ? "+" : ""}${change.toFixed(1)}%`}</text>
                  <polyline points={points} fill="none" stroke={c.highlight} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" opacity={0.9} />
                  <rect x={tx + 11} y={ty + tileH - 15} width={Math.max(12, (tileW - 22) * rnd(idx + 17))} height={4} rx={2} fill={c.accent} opacity={0.8} />
                </g>
              );
            })}
            {beamOp > 0.001 && (
              <g opacity={beamOp}>
                <rect x={beamX - 52} y={tilesY - 8} width={104} height={tilesH + 16} fill={`url(#${uid}-beam)`} opacity={0.8} />
                <line x1={beamX} y1={tilesY - 8} x2={beamX} y2={tilesY + tilesH + 8} stroke={c.highlight} strokeWidth={2.4} opacity={0.9} />
                <circle cx={beamX} cy={tilesY - 16} r={4.5} fill={c.highlight} />
                <circle cx={beamX} cy={tilesY + tilesH + 16} r={4.5} fill={c.highlight} />
              </g>
            )}
            <line x1={margin + padX} y1={margin + winH - footerH - 10} x2={margin + winW - padX} y2={margin + winH - footerH - 10}
              stroke={c.stroke} strokeWidth={1} opacity={0.45} />
            <g transform={`translate(${margin + padX + tickerShift} ${margin + winH - footerH + 4})`}>
              {Array.from({ length: 22 }, (_, k) => (
                <g key={k} transform={`translate(${k * 62} 0)`}>
                  <rect x={0} y={8} width={30} height={9} rx={4.5} fill={k % 3 === 0 ? c.accent : c.bg} opacity={k % 3 === 0 ? 0.95 : 0.5} />
                  <rect x={36} y={9} width={16} height={7} rx={3.5} fill={c.highlight} opacity={0.75} />
                </g>
              ))}
            </g>
          </g>
          <rect x={margin} y={margin} width={winW} height={winH} rx={18} fill="none" stroke={c.stroke} strokeWidth={2} opacity={0.7} />
        </g>
      </g>
    </svg>
  );
}

export default Preview;
