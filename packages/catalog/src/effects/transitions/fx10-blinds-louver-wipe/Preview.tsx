import React, { useId } from "react";
import { clamp, easeInOutCubic, resolvePhaseProgress, staggerProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { Scene } from "../Scene";
import { paramsSchema, defaultParams, type Params } from "./schema";

export function Preview({ locale, timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const rawId = useId();
  const uid = "fx10blw" + rawId.replace(/[^a-zA-Z0-9]/g, "");
  const { width, height, viewBox } = getViewport(aspectRatio);
  const scale = Math.min(width, height) / 1000;
  const w = width / scale, h = height / scale;
  const c = palette.tokens;
  const { enterProgress, exitProgress, rawProgress } = resolvePhaseProgress(timeMs, durationMs, timing);
  const parsed = paramsSchema.safeParse(params);
  if (!parsed.success) return <svg viewBox={viewBox} className={className}>
    <rect width={width} height={height} fill={c.bg} />
    <text x={width / 2} y={height / 2} textAnchor="middle" fontSize={32} fill={c.inkPrimary}>No data</text>
  </svg>;
  const { slats, hintLabel } = parsed.data;

  const n = slats;
  const slatH = h / n;
  const incoming = rawProgress >= 0.5;
  const closing = clamp((enterProgress - 0.1) / 0.9);
  const opening = clamp((exitProgress - 0.1) / 0.9);
  const seam = Math.sin(Math.PI * clamp(rawProgress));
  const hint = clamp((enterProgress - 0.35) * 3) * (1 - clamp((rawProgress - 0.4) / 0.3));
  const chipW = Math.max(150, 44 + Array.from(hintLabel).length * 18);
  const covers = Array.from({ length: n }, (_, i) => {
    const closeP = easeInOutCubic(clamp(staggerProgress(closing, i, n, 0.5)));
    const openP = easeInOutCubic(clamp(staggerProgress(opening, n - 1 - i, n, 0.5)));
    return clamp(closeP - openP);
  });

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} fill={c.inkPrimary}>
      <defs>
        <g id={`${uid}-scene`}>
          <g transform={`translate(${w * 0.03} ${h * 0.04})`}>
            <Scene w={w * 0.94} h={h * 0.92} tokens={c} incoming={incoming} label={incoming ? "SCENE B" : "SCENE A"} />
          </g>
        </g>
        {Array.from({ length: n }, (_, i) => (
          <clipPath key={i} id={`${uid}-s${i}`}>
            <rect x={0} y={i * slatH} width={w} height={slatH + 0.5} />
          </clipPath>
        ))}
      </defs>
      <rect width={width} height={height} fill={c.bg} />
      <g transform={`scale(${scale})`}>
        <rect width={w} height={h} fill={c.surfaceAlt} />
        {Array.from({ length: n }, (_, i) => {
          const y0 = i * slatH;
          const center = y0 + slatH / 2;
          const cover = covers[i] ?? 0;
          const sy = clamp(1 - cover);
          return (
            <g key={i}>
              <g clipPath={`url(#${uid}-s${i})`}>
                <use href={`#${uid}-scene`} />
              </g>
              <line x1={0} y1={y0} x2={w} y2={y0} stroke={c.stroke} strokeWidth={1.8} opacity={0.32} />
              {sy > 0.004 && (
                <g clipPath={`url(#${uid}-s${i})`}>
                  <g transform={`translate(0 ${center}) scale(1 ${sy}) translate(0 ${-center})`}>
                    <rect x={0} y={y0} width={w} height={slatH} fill={c.surfaceAlt} stroke={c.stroke} strokeWidth={1.4} />
                    <rect x={0} y={center - slatH * 0.07} width={w} height={slatH * 0.14} fill={c.accent} opacity={0.14 + 0.12 * seam} />
                    <circle cx={26} cy={center} r={5} fill={c.stroke} />
                    <circle cx={w - 26} cy={center} r={5} fill={c.stroke} />
                    <line x1={0} y1={y0 + slatH - 1} x2={w} y2={y0 + slatH - 1} stroke={c.stroke} strokeWidth={2.4} opacity={0.75} />
                    <line x1={0} y1={y0 + 0.5} x2={w} y2={y0 + 0.5} stroke={c.highlight} strokeWidth={1.6} opacity={0.5} />
                  </g>
                </g>
              )}
              {cover > 0.3 && cover < 0.94 && (
                <rect x={0} y={center - 2} width={w} height={4} fill={c.highlight} opacity={0.4 + 0.4 * seam} />
              )}
            </g>
          );
        })}
        <g opacity={clamp((Math.min(...covers) - 0.9) * 10) * clamp(1 - Math.abs(rawProgress - 0.5) / 0.05)}>
          <rect x={w * 0.5 - chipW / 2} y={h * 0.5 - 26} width={chipW} height={52} rx={26} fill={c.accent} />
          <text x={w * 0.5} y={h * 0.5 + 10} fontSize={24} fontWeight={800} fill={c.bg} textAnchor="middle">{hintLabel}</text>
        </g>
        <g opacity={hint}>
          <rect x={w * 0.06} y={h * 0.08} width={chipW} height={38} rx={19} fill={c.surface} stroke={c.accent} strokeWidth={1.8} />
          <text x={w * 0.06 + chipW / 2} y={h * 0.08 + 25} fontSize={19} fontWeight={800} fill={c.accent} textAnchor="middle">{`${locale === "en" ? "Shifting slats" : "光栅错落"} ${hintLabel}`}</text>
        </g>
        <text x={w - w * 0.06} y={h * 0.083} fontSize={19} fill={c.inkMuted} textAnchor="end" opacity={clamp((enterProgress - 0.2) * 2) * 0.7}>{`${n} ${locale === "en" ? " slats" : "片光栅"}`}</text>
      </g>
    </svg>
  );
}

export default Preview;