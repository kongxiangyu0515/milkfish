import React from "react";
import { clamp, easeInCubic, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { Scene } from "../Scene";
import { paramsSchema, defaultParams, type Params } from "./schema";

export function Preview({ timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const { width, height, viewBox } = getViewport(aspectRatio);
  const scale = Math.min(width, height) / 1000;
  const w = width / scale;
  const h = height / scale;
  const c = palette.tokens;
  const phase = resolvePhaseProgress(timeMs, durationMs, timing);
  const parsed = paramsSchema.safeParse(params);
  const { punch, lines, flash } = parsed.success ? parsed.data : defaultParams;

  const incoming = phase.rawProgress >= 0.5;
  const enterK = easeInCubic(clamp(phase.enterProgress));
  const exitK = easeOutCubic(clamp(phase.exitProgress));
  const sceneScale = incoming ? 1 + (punch - 1) * (1 - exitK) : 1 + (punch - 1) * enterK;
  const lineStrength = incoming ? 1 - exitK : enterK;
  const beat = Math.sin(Math.PI * clamp(phase.holdProgress));
  const flashOp = flash ? beat * 0.55 : 0;
  const cx = w / 2;
  const cy = h / 2;
  const short = Math.min(w, h);
  const ringR = short * (0.15 + 0.34 * clamp(phase.holdProgress));
  const ringOp = beat * (0.5 + 0.5 * (1 - clamp(phase.holdProgress)));
  const barH = 26 * lineStrength;
  const rnd = (n: number) => {
    const v = Math.sin(n * 37.7 + 5.1) * 43758.5453;
    return v - Math.floor(v);
  };

  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" viewBox={viewBox} className={className}
      fontFamily="Arial, sans-serif" fontWeight={700} fill={c.inkPrimary}>
      <rect width="100%" height="100%" fill={c.bg} />
      <g transform={`scale(${scale})`}>
        <g transform={`translate(${cx} ${cy}) scale(${sceneScale}) translate(${-cx} ${-cy})`}>
          <Scene w={w} h={h} tokens={c} incoming={incoming} label={incoming ? "SCENE B" : "SCENE A"} />
        </g>
        {lineStrength > 0.001 && (
          <g opacity={lineStrength}>
            {[0.72, 0.9].map((f, k) => (
              <circle key={k} cx={cx} cy={cy} r={short * (0.27 + k * 0.06 + 0.05 * phase.rawProgress)} fill="none"
                stroke={k ? c.highlight : c.accent} strokeWidth={3 - k} opacity={0.34} strokeDasharray={`${18 + k * 14} ${14 + k * 10}`} />
            ))}
            {Array.from({ length: lines }, (_, i) => {
              const ang = (i / lines) * Math.PI * 2 + (i % 2) * 0.06 + phase.rawProgress * 0.8;
              const r0 = short * (0.27 + 0.16 * rnd(i * 3 + 1) + 0.05 * phase.rawProgress);
              const r1 = r0 + short * (0.1 + 0.22 * rnd(i * 3 + 2));
              const x1 = cx + Math.cos(ang) * r0;
              const y1 = cy + Math.sin(ang) * r0;
              const x2 = cx + Math.cos(ang) * r1;
              const y2 = cy + Math.sin(ang) * r1;
              const col = [c.accent, c.highlight, c.accentAlt, c.inkSecondary][i % 4];
              return (
                <line key={i} x1={x1.toFixed(1)} y1={y1.toFixed(1)} x2={x2.toFixed(1)} y2={y2.toFixed(1)} stroke={col}
                  strokeWidth={1.8 + 3.4 * rnd(i * 5 + 3)} strokeLinecap="round" opacity={0.4 + 0.5 * rnd(i * 7 + 4)} />
              );
            })}
          </g>
        )}
        {flashOp > 0.001 && <rect width={w} height={h} fill={c.highlight} opacity={flashOp} />}
        {beat > 0.001 && (
          <g opacity={clamp(beat * 1.2)}>
            <circle cx={cx} cy={cy} r={ringR} fill="none" stroke={c.accent} strokeWidth={10 * (1 - 0.6 * clamp(phase.holdProgress))} opacity={ringOp} />
            <circle cx={cx} cy={cy} r={ringR * 1.2} fill="none" stroke={c.bg} strokeWidth={3} opacity={ringOp * 0.85} />
            <circle cx={cx} cy={cy} r={Math.max(6, ringR * 0.24)} fill={c.accent} opacity={0.85 * beat} />
          </g>
        )}
        {barH > 0.001 && (
          <g>
            <rect x={0} y={0} width={w} height={barH} fill={c.inkPrimary} opacity={0.92} />
            <rect x={0} y={0} width={w} height={Math.max(2, barH * 0.16)} fill={c.accent} />
            <rect x={0} y={h - barH} width={w} height={barH} fill={c.inkPrimary} opacity={0.92} />
            <rect x={0} y={h - Math.max(2, barH * 0.16)} width={w} height={Math.max(2, barH * 0.16)} fill={c.accent} />
            {Array.from({ length: 12 }, (_, i) => (
              <rect key={i} x={(w * (i + 0.5)) / 12 - 14} y={barH * 0.42} width={28} height={Math.max(2, barH * 0.2)} rx={2}
                fill={i % 3 === 0 ? c.highlight : c.bg} opacity={0.55} />
            ))}
          </g>
        )}
        {beat > 0.001 && (
          <g opacity={beat}>
            {[0, 1, 2, 3].map(i => (
              <g key={i} transform={`rotate(${i * 90} ${cx} ${cy})`}>
                <rect x={cx - 4} y={cy - short * 0.47} width={8} height={short * 0.07} rx={4} fill={c.accent} />
                <rect x={cx - 2} y={cy - short * 0.38} width={4} height={short * 0.04} rx={2} fill={c.bg} opacity={0.7} />
              </g>
            ))}
          </g>
        )}
      </g>
    </svg>
  );
}

export default Preview;
