import React, { useId } from "react";
import { clamp, easeInOutCubic, resolvePhaseProgress, staggerProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { Scene } from "../Scene";
import { paramsSchema, defaultParams, type Params } from "./schema";

export function Preview({ timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const rawId = useId();
  const uid = "fx6bfw" + rawId.replace(/[^a-zA-Z0-9]/g, "");
  const { width, height, viewBox } = getViewport(aspectRatio);
  const scale = Math.min(width, height) / 1000;
  const w = width / scale;
  const h = height / scale;
  const c = palette.tokens;
  const phase = resolvePhaseProgress(timeMs, durationMs, timing);
  const parsed = paramsSchema.safeParse(params);
  const { slatCount } = parsed.success ? parsed.data : defaultParams;
  const n = slatCount;
  const slatH = h / n;
  const incoming = phase.rawProgress >= 0.5;
  const sheenY = (phase.holdProgress * (h + 140) - 70) % (h + 140);
  const closedHold = phase.phase === "hold";

  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" viewBox={viewBox} className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} fill={c.inkPrimary}>
      <defs>
        <g id={`${uid}-scene`}>
          <Scene w={w} h={h} tokens={c} incoming={incoming} label={incoming ? "SCENE B" : "SCENE A"} />
        </g>
        <linearGradient id={`${uid}-slat`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={c.surfaceAlt} />
          <stop offset="0.5" stopColor={c.surface} />
          <stop offset="1" stopColor={c.surfaceAlt} />
        </linearGradient>
        {Array.from({ length: n }, (_, i) => (
          <clipPath key={i} id={`${uid}-s${i}`}>
            <rect x={0} y={i * slatH} width={w} height={slatH + 0.6} />
          </clipPath>
        ))}
      </defs>
      <rect width="100%" height="100%" fill={c.bg} />
      <g transform={`scale(${scale})`}>
        <rect width={w} height={h} fill={c.bg} />
        {Array.from({ length: n }, (_, i) => {
          const y0 = i * slatH;
          const center = y0 + slatH / 2;
          const e = easeInOutCubic(clamp(staggerProgress(phase.enterProgress, i, n, 0.55)));
          const x = easeInOutCubic(clamp(staggerProgress(phase.exitProgress, i, n, 0.55)));
          const sy = Number(clamp(1 - e + x, 0, 1).toFixed(4));
          const flipping = sy > 0.004 && sy < 0.996;
          return (
            <g key={i}>
              <rect x={0} y={y0} width={w} height={slatH} fill={`url(#${uid}-slat)`} stroke={c.stroke} strokeWidth={1.2} />
              <line x1={0} y1={y0 + 1} x2={w} y2={y0 + 1} stroke={c.bg} strokeWidth={1.6} opacity={0.55} />
              <circle cx={w - 24} cy={center} r={4} fill={c.stroke} opacity={0.5} />
              <circle cx={24} cy={center} r={4} fill={c.stroke} opacity={0.5} />
              {sy > 0.002 && (
                <g clipPath={`url(#${uid}-s${i})`}>
                  <g transform={`translate(0 ${center}) scale(1 ${sy}) translate(0 ${-center})`}>
                    <use href={`#${uid}-scene`} />
                  </g>
                </g>
              )}
              {flipping && (
                <g>
                  <rect x={0} y={center - (slatH * sy) / 2} width={w} height={slatH * sy} fill={c.inkPrimary} opacity={0.18} />
                  <rect x={0} y={center - (slatH * sy) / 2} width={w} height={slatH * sy} fill="none" stroke={c.accent} strokeWidth={2.4} opacity={0.85} />
                  <line x1={0} y1={center - (slatH * sy) / 2} x2={w} y2={center - (slatH * sy) / 2} stroke={c.highlight} strokeWidth={2.4} opacity={0.8} />
                  <line x1={0} y1={center + (slatH * sy) / 2} x2={w} y2={center + (slatH * sy) / 2} stroke={c.highlight} strokeWidth={2.4} opacity={0.55} />
                </g>
              )}
              {!flipping && sy <= 0.002 && (
                <g>
                  <rect x={0} y={center - 2} width={w} height={4} fill={c.accent} opacity={0.32} />
                  <rect x={0} y={center - 9} width={w} height={2} fill={c.stroke} opacity={0.4} />
                  <rect x={0} y={center + 7} width={w} height={2} fill={c.stroke} opacity={0.4} />
                </g>
              )}
            </g>
          );
        })}
        {closedHold && (
          <rect x={w * 0.1} y={sheenY} width={w * 0.8} height={16} rx={8} fill={c.highlight} opacity={0.16} />
        )}
      </g>
    </svg>
  );
}

export default Preview;
