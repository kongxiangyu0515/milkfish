import React, { useId } from "react";
import { clamp, easeInOutCubic, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { Scene } from "../Scene";
import { paramsSchema, defaultParams, type Params } from "./schema";

export function Preview({ locale, timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  // useId stays above the early return so the hook order never changes.
  const uid = "fx11fb" + useId().replace(/[^a-zA-Z0-9]/g, "");
  const { width, height, viewBox } = getViewport(aspectRatio);
  const c = palette.tokens;
  const scale = Math.min(width, height) / 1000;
  const w = width / scale;
  const h = height / scale;
  const phase = resolvePhaseProgress(timeMs, durationMs, timing);
  const parsed = paramsSchema.safeParse(params);
  const { intensity } = parsed.success ? parsed.data : defaultParams;
  const burn = easeInOutCubic(phase.rawProgress);
  const covering = clamp(phase.rawProgress * 1.9 - 0.45);
  const bx = w * (0.2 + 0.6 * phase.rawProgress);
  const by = h * (0.78 - 0.56 * phase.rawProgress);
  const reach = Math.max(Math.hypot(bx, by), Math.hypot(w - bx, by), Math.hypot(bx, h - by), Math.hypot(w - bx, h - by));
  const holeR = 2 + reach * burn;
  const spark = clamp(Math.sin(Math.PI * phase.rawProgress) * 1.4);
  const fadeAtEnd = 1 - clamp((phase.rawProgress - 0.78) / 0.22);
  const glow = spark * fadeAtEnd * intensity;
  const clipId = uid + "-hole";

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={700} fill={c.inkPrimary}>
      <defs>
        <clipPath id={clipId}>
          <circle cx={bx} cy={by} r={holeR} />
        </clipPath>
        <radialGradient id={uid + "-burn"} cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor={c.highlight} stopOpacity="0.95" />
          <stop offset="0.35" stopColor={c.accent} stopOpacity="0.6" />
          <stop offset="0.72" stopColor={c.danger} stopOpacity="0.3" />
          <stop offset="1" stopColor={c.accent} stopOpacity="0" />
        </radialGradient>
        <radialGradient id={uid + "-ash"} cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor={c.highlight} stopOpacity="0.8" />
          <stop offset="1" stopColor={c.inkPrimary} stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width={width} height={height} fill={c.bg} />
      <g transform={`scale(${scale})`}>
        <Scene w={w} h={h} tokens={c} incoming={false} label={locale === "en" ? "Previous shot" : "上一镜"} />
        <g clipPath={`url(#${clipId})`}>
          <Scene w={w} h={h} tokens={c} incoming label={locale === "en" ? "Next shot" : "下一镜"} />
        </g>
        <g opacity={glow}>
          <circle cx={bx} cy={by} r={Math.max(1, holeR * 0.92)} fill="none" stroke={c.highlight} strokeWidth={10} />
          <circle cx={bx} cy={by} r={Math.max(1, holeR * 0.7)} fill="none" stroke={c.accent} strokeWidth={5} opacity={0.8} />
          <ellipse cx={bx} cy={by} rx={holeR * 0.55} ry={holeR * 0.4} fill={`url(#${uid}-ash)`} opacity={0.65} />
        </g>
        <g opacity={intensity * glow}>
          {Array.from({ length: 18 }, (_, i) => {
            const a = (i / 18) * Math.PI * 2;
            const r = holeR * (0.55 + 0.35 * ((i * 7) % 5) / 5);
            return <circle key={i} cx={bx + Math.cos(a) * r} cy={by + Math.sin(a) * r}
              r={1.6 + ((i * 3) % 4)} fill={i % 3 ? c.danger : c.highlight} opacity={0.7 * glow} />;
          })}
        </g>
        <rect width={w} height={h} fill={`url(#${uid}-burn)`} opacity={0.5 * glow} />
        {[0, 1, 2, 3, 4, 5, 6].map(i => (
          <rect key={i} x={i % 2 ? w - 26 : 8} y={26 + Math.floor(i / 2) * 148} width={18} height={74} rx={5}
            fill={c.bg} opacity={0.55 * (0.4 + 0.6 * covering)} />
        ))}
        <rect x={0} y={0} width={w} height={10} fill={c.bg} opacity={0.35} />
        <rect x={0} y={h - 10} width={w} height={10} fill={c.bg} opacity={0.35} />
      </g>
    </svg>
  );
}

export default Preview;