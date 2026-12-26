import React, { useId } from "react";
import { clamp, easeInOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { Scene } from "../Scene";
import { paramsSchema, defaultParams, type Params } from "./schema";

export function Preview({ locale, timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  // useId stays above the early return so the hook order never changes.
  const uid = "fx11iw" + useId().replace(/[^a-zA-Z0-9]/g, "");
  const { width, height, viewBox } = getViewport(aspectRatio);
  const c = palette.tokens;
  const scale = Math.min(width, height) / 1000;
  const w = width / scale;
  const h = height / scale;
  const phase = resolvePhaseProgress(timeMs, durationMs, timing);
  const parsed = paramsSchema.safeParse(params);
  const { wetness, bleed } = parsed.success ? parsed.data : defaultParams;
  const cover = clamp(easeInOutCubic(clamp(phase.rawProgress * 1.7)));
  const fadeOut = easeInOutCubic(clamp((phase.rawProgress - 0.6) / 0.4));
  const inkAlpha = clamp(cover * 1.15) * (1 - fadeOut);
  const soft = bleed === "soft";
  const blobs = [
    { x: 0.5, y: 0.5, r: 0.62 },
    { x: 0.26, y: 0.34, r: 0.4 },
    { x: 0.76, y: 0.38, r: 0.44 },
    { x: 0.34, y: 0.74, r: 0.42 },
    { x: 0.72, y: 0.72, r: 0.46 },
    { x: 0.12, y: 0.6, r: 0.26 },
  ];
  const paperLines = Array.from({ length: 14 }, (_, i) => 0.06 + i * 0.062);

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Georgia, serif" fontWeight={700} fill={c.inkPrimary}>
      <defs>
        <radialGradient id={uid + "-ink"} cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor={c.inkPrimary} stopOpacity={soft ? "0.98" : "1"} />
          <stop offset={soft ? "0.55" : "0.92"} stopColor={c.inkSecondary} stopOpacity={soft ? "0.9" : "1"} />
          <stop offset="1" stopColor={c.inkPrimary} stopOpacity={soft ? "0" : "0.55"} />
        </radialGradient>
        <radialGradient id={uid + "-wash"} cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor={c.accent} stopOpacity="0.5" />
          <stop offset="0.6" stopColor={c.accentAlt} stopOpacity="0.22" />
          <stop offset="1" stopColor={c.accentAlt} stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width={width} height={height} fill={c.bg} />
      <g transform={`scale(${scale})`}>
        <Scene w={w} h={h} tokens={c} incoming label={locale === "en" ? "Next shot" : "下一镜"} />
        <g opacity={1 - easeInOutCubic(clamp((phase.rawProgress - 0.5) / 0.28))}>
          <Scene w={w} h={h} tokens={c} incoming={false} label={locale === "en" ? "Previous shot" : "上一镜"} />
        </g>
        <g opacity={inkAlpha}>
          <rect width={w} height={h} fill={c.surface} opacity={0.94} />
          <g opacity={0.55}>
            {paperLines.map(y => (
              <line key={y} x1={0} y1={h * y} x2={w} y2={h * y + Math.sin(y * 41) * 3} stroke={c.stroke}
                strokeWidth={1} opacity={0.5} />
            ))}
            {Array.from({ length: 9 }, (_, i) => (
              <line key={"f" + i} x1={w * (0.08 + i * 0.105)} y1={0} x2={w * (0.08 + i * 0.105)} y2={h}
                stroke={c.stroke} strokeWidth={1} opacity={0.25} />
            ))}
          </g>
          {blobs.map((blob, i) => {
            const grow = clamp(cover * 1.5 - i * 0.1);
            return <ellipse key={i} cx={w * blob.x} cy={h * blob.y} rx={w * blob.r * grow}
              ry={h * blob.r * grow * (0.82 + 0.1 * wetness)} fill={`url(#${uid}-ink)`}
              transform={`rotate(${i * 24} ${w * blob.x} ${h * blob.y})`} />;
          })}
          {blobs.slice(0, 4).map((blob, i) => (
            <ellipse key={"w" + i} cx={w * (blob.x + 0.04)} cy={h * (blob.y - 0.03)}
              rx={w * blob.r * 0.7 * wetness} ry={h * blob.r * 0.34 * wetness} fill={`url(#${uid}-wash)`} opacity={0.7} />
          ))}
          <g opacity={0.5}>
            {[0, 1, 2, 3, 4, 5, 6, 7].map(i => (
              <circle key={i} cx={w * (0.14 + 0.11 * i)} cy={h * (0.22 + 0.09 * ((i * 3) % 6))}
                r={2 + ((i * 5) % 4)} fill={c.inkPrimary} opacity={0.5} />
            ))}
          </g>
        </g>
        <g opacity={clamp(1 - inkAlpha) * 0.9}>
          <rect x={w * 0.06} y={h * 0.06} width={w * 0.88} height={h * 0.88} fill="none" stroke={c.accent}
            strokeWidth={3} rx={6} opacity={0.5} />
        </g>
      </g>
    </svg>
  );
}

export default Preview;