import React, { useId } from "react";
import { clamp, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { Scene } from "../Scene";
import { paramsSchema, defaultParams, type Params } from "./schema";

export function Preview({ timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const rawId = useId();
  const uid = "fx6sgc" + rawId.replace(/[^a-zA-Z0-9]/g, "");
  const { width, height, viewBox } = getViewport(aspectRatio);
  const scale = Math.min(width, height) / 1000;
  const w = width / scale;
  const h = height / scale;
  const c = palette.tokens;
  const phase = resolvePhaseProgress(timeMs, durationMs, timing);
  const parsed = paramsSchema.safeParse(params);
  const p = parsed.success ? parsed.data : defaultParams;
  const rnd = (n: number) => {
    const v = Math.sin(n * 67.3 + 19.7) * 43758.5453;
    return v - Math.floor(v);
  };

  const incoming = phase.rawProgress >= 0.5;
  const g = clamp(easeOutCubic(clamp(phase.enterProgress)) * (1 - easeOutCubic(clamp(phase.exitProgress))));
  const n = p.slices;
  const sh = h / n;
  const raw = phase.rawProgress;
  const tick = Math.floor(raw * 26);
  const flicker = 0.1 + 0.2 * Math.abs(Math.sin(raw * Math.PI * 19));
  const bandY = ((raw * 2.6) % 1) * h;
  const noiseColors = [c.accent, c.accentAlt, c.highlight, c.inkPrimary, c.danger, c.surface];

  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" viewBox={viewBox} className={className}
      fontFamily="Arial, sans-serif" fontWeight={700} fill={c.inkPrimary}>
      <defs>
        <g id={`${uid}-scene`}>
          <Scene w={w} h={h} tokens={c} incoming={incoming} label={incoming ? "SCENE B" : "SCENE A"} />
        </g>
        {Array.from({ length: n }, (_, i) => (
          <clipPath key={i} id={`${uid}-slice${i}`}>
            <rect x={0} y={i * sh} width={w} height={sh + 0.8} />
          </clipPath>
        ))}
      </defs>
      <rect width="100%" height="100%" fill={c.bg} />
      <g transform={`scale(${scale})`}>
        <rect width={w} height={h} fill={c.bg} />
        {Array.from({ length: n }, (_, i) => {
          const lead = i % 2 ? 1 : -1;
          const dx = g * p.intensity * (Math.sin(i * 2.7 + tick * 1.9) * 82 + lead * 22);
          const dy = g > 0.001 && i % 4 === 1 ? g * 10 * Math.sin(tick * 1.3 + i) : 0;
          return (
            <g key={i} clipPath={`url(#${uid}-slice${i})`}>
              <g transform={`translate(${dx.toFixed(2)} ${dy.toFixed(2)})`}>
                <use href={`#${uid}-scene`} />
              </g>
            </g>
          );
        })}
        {g > 0.001 && (
          <g opacity={g}>
            {Array.from({ length: n }, (_, i) => i % 3 === 0 ? (
              <rect key={`edge${i}`} x={0} y={i * sh} width={w} height={3.2} fill={i % 2 ? c.highlight : c.accent} opacity={0.85} />
            ) : i % 3 === 1 ? (
              <rect key={`edge${i}`} x={0} y={(i + 1) * sh - 3.2} width={w} height={3.2} fill={c.accentAlt} opacity={0.7} />
            ) : null)}
            {Array.from({ length: 16 }, (_, i) => {
              const seed = tick * 17 + i * 5 + 1;
              const by = h * rnd(seed);
              const bw = w * (0.035 + 0.2 * rnd(seed + 1));
              const bh = 4 + 16 * rnd(seed + 2);
              const bx = w * rnd(seed + 3) - bw * 0.3;
              return (
                <rect key={`bar${i}`} x={bx.toFixed(1)} y={by.toFixed(1)} width={bw.toFixed(1)} height={bh.toFixed(1)}
                  fill={noiseColors[Math.floor(rnd(seed + 4) * noiseColors.length) % noiseColors.length]} opacity={0.55} />
              );
            })}
            {Array.from({ length: 6 }, (_, i) => {
              const seed = tick * 11 + i * 3 + 71;
              const bh = sh * (0.4 + 0.9 * rnd(seed));
              const by = Math.floor(rnd(seed + 1) * n) * sh;
              const bw = w * (0.08 + 0.2 * rnd(seed + 2));
              const bx = w * rnd(seed + 3) - bw * 0.2;
              return (
                <rect key={`block${i}`} x={bx.toFixed(1)} y={by.toFixed(1)} width={bw.toFixed(1)} height={bh.toFixed(1)}
                  fill={noiseColors[(i + tick) % noiseColors.length]} opacity={0.42} />
              );
            })}
            {Array.from({ length: 28 }, (_, i) => (
              <line key={`scan${i}`} x1={0} y1={(i * h) / 28} x2={w} y2={(i * h) / 28} stroke={c.inkPrimary} strokeWidth={1.4}
                opacity={0.1 + 0.08 * rnd(i + tick * 3)} />
            ))}
            <rect x={0} y={bandY} width={w} height={20} fill={c.highlight} opacity={0.34 * p.intensity} />
            <rect x={0} y={bandY + 24} width={w} height={5} fill={c.accent} opacity={0.5 * p.intensity} />
            <rect width={w} height={h} fill={c.highlight} opacity={flicker * p.intensity} />
            <rect width={w} height={h} fill={c.inkPrimary} opacity={0.06 * p.intensity} />
            {[0, 1, 2].map(i => (
              <rect key={`corner${i}`} x={16 + i * 14} y={16} width={8} height={22} fill={i === 0 ? c.danger : c.bg} opacity={0.8} />
            ))}
            <rect x={w - 128} y={18} width={96} height={8} rx={4} fill={c.bg} opacity={0.5} />
            <rect x={w - 96} y={32} width={64} height={8} rx={4} fill={c.accent} opacity={0.75} />
          </g>
        )}
      </g>
    </svg>
  );
}

export default Preview;
