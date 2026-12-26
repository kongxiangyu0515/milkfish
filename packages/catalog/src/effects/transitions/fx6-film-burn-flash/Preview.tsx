import React, { useId } from "react";
import { clamp, easeInOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { Scene } from "../Scene";
import { paramsSchema, defaultParams, type Params } from "./schema";

export function Preview({ timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const rawId = useId();
  const uid = "fx6fbf" + rawId.replace(/[^a-zA-Z0-9]/g, "");
  const { width, height, viewBox } = getViewport(aspectRatio);
  const scale = Math.min(width, height) / 1000;
  const w = width / scale;
  const h = height / scale;
  const c = palette.tokens;
  const phase = resolvePhaseProgress(timeMs, durationMs, timing);
  const enterK = easeInOutCubic(phase.enterProgress);
  const exitK = easeInOutCubic(phase.exitProgress);
  const holdPulse = Math.sin(Math.PI * clamp(phase.holdProgress));
  const parsed = paramsSchema.safeParse(params);
  const { intensity } = parsed.success ? parsed.data : defaultParams;
  const rnd = (n: number) => {
    const v = Math.sin(n * 61.7 + 11.3) * 43758.5453;
    return v - Math.floor(v);
  };

  const incoming = phase.rawProgress >= 0.5;
  const burn = clamp(enterK * (1 - exitK) * intensity);
  const flash = clamp(burn * (0.5 + 0.5 * holdPulse) * (0.7 + 0.45 * intensity), 0, 1);
  const bx = w * (0.24 + 0.52 * phase.rawProgress);
  const by = h * (0.74 - 0.48 * phase.rawProgress);
  const radius = Math.max(w, h) * (0.2 + 0.72 * burn);
  const punch = 1 + 0.045 * burn * holdPulse;
  const cx = w / 2;
  const cy = h / 2;

  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" viewBox={viewBox} className={className}
      fontFamily="Arial, sans-serif" fontWeight={700} fill={c.inkPrimary}>
      <defs>
        <radialGradient id={`${uid}-burn`} cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor={c.highlight} stopOpacity="0.92" />
          <stop offset="0.36" stopColor={c.accent} stopOpacity="0.66" />
          <stop offset="0.72" stopColor={c.danger} stopOpacity="0.3" />
          <stop offset="1" stopColor={c.accent} stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`${uid}-ember`} cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor={c.highlight} stopOpacity="0.95" />
          <stop offset="0.45" stopColor={c.accentAlt} stopOpacity="0.5" />
          <stop offset="1" stopColor={c.accentAlt} stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="100%" height="100%" fill={c.bg} />
      <g transform={`scale(${scale})`}>
        <g transform={`translate(${cx} ${cy}) scale(${punch}) translate(${-cx} ${-cy})`}>
          <Scene w={w} h={h} tokens={c} incoming={incoming} label={incoming ? "SCENE B" : "SCENE A"} />
        </g>
        {burn > 0.001 && (
          <g>
            <ellipse cx={bx} cy={by} rx={radius * 1.3} ry={radius * 0.86} fill={`url(#${uid}-burn)`} opacity={0.9 * burn}
              transform={`rotate(-18 ${bx} ${by})`} />
            <ellipse cx={bx + w * 0.06} cy={by - h * 0.08} rx={radius * 0.78} ry={radius * 0.5} fill={`url(#${uid}-ember)`} opacity={0.86 * burn}
              transform={`rotate(14 ${bx + w * 0.06} ${by - h * 0.08})`} />
            <ellipse cx={bx - w * 0.1} cy={by + h * 0.1} rx={radius * 0.42} ry={radius * 0.22} fill={c.highlight} opacity={0.4 * burn * burn}
              transform={`rotate(-32 ${bx - w * 0.1} ${by + h * 0.1})`} />
            <ellipse cx={cx} cy={cy} rx={radius * 1.42} ry={radius * 0.075} fill={c.highlight} opacity={0.42 * burn * holdPulse}
              transform={`rotate(-16 ${cx} ${cy})`} />
            <ellipse cx={cx} cy={cy} rx={radius * 1.16} ry={radius * 0.04} fill={c.accent} opacity={0.48 * burn * (0.4 + 0.6 * holdPulse)}
              transform={`rotate(-16 ${cx} ${cy})`} />
            <circle cx={cx} cy={cy} r={radius * (0.72 + 0.12 * holdPulse)} fill="none" stroke={c.accent} strokeWidth={10} opacity={0.34 * burn} />
            <circle cx={cx} cy={cy} r={radius * (0.5 + 0.18 * holdPulse)} fill="none" stroke={c.highlight} strokeWidth={5} opacity={0.5 * burn} />
          </g>
        )}
        {flash > 0.001 && <rect width={w} height={h} fill={c.highlight} opacity={0.9 * flash} />}
        {burn > 0.001 && (
          <g>
            <rect x={26} y={26} width={w - 52} height={h - 52} rx={14} fill="none" stroke={c.inkPrimary} strokeWidth={3} opacity={0.45 * burn * (1 - flash)} />
            <g stroke={c.inkPrimary} strokeWidth={3} opacity={0.55 * burn * (1 - flash)} fill="none">
              <path d={`M26 66 V26 H66 M${w - 66} 26 H${w - 26} V66 M26 ${h - 66} V${h - 26} H66 M${w - 66} ${h - 26} H${w - 26} V${h - 66}`} />
            </g>
            {Array.from({ length: 26 }, (_, i) => {
              const gx = w * rnd(i * 3 + 1);
              const gy = h * (0.06 + 0.88 * rnd(i * 3 + 2));
              const gr = 1.4 + 2.8 * rnd(i * 3 + 3);
              return <circle key={i} cx={gx + Math.sin(i * 3.1 + phase.rawProgress * 20) * 6} cy={gy + Math.cos(i * 2.3 + phase.rawProgress * 16) * 5} r={gr} fill={c.bg} opacity={0.42 * burn * (1 - flash)} />;
            })}
            {Array.from({ length: 5 }, (_, i) => {
              const sx = w * (0.1 + 0.8 * rnd(i + 21));
              const sy = h * (0.08 + 0.3 * rnd(i + 31));
              return <line key={i} x1={sx} y1={sy} x2={sx + Math.sin(i + phase.rawProgress * 9) * 8} y2={sy + h * (0.24 + 0.34 * rnd(i + 41))}
                stroke={i % 2 ? c.bg : c.highlight} strokeWidth={1.8} opacity={0.5 * burn * (1 - flash)} />;
            })}
            <g opacity={0.8 * burn * (1 - flash)}>
              {[0, 1, 2].map(i => (
                <rect key={i} x={34} y={h - 42 - i * 10} width={[62, 38, 48][i]} height={5} rx={2.5} fill={c.highlight} opacity={0.7} />
              ))}
            </g>
          </g>
        )}
      </g>
    </svg>
  );
}

export default Preview;
