import React, { useId } from "react";
import { clamp, easeInOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { Scene } from "../Scene";
import { paramsSchema, defaultParams, type Params } from "./schema";

export function Preview({ locale, timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  // useId stays above the early return so the hook order never changes.
  const uid = "fx11gz" + useId().replace(/[^a-zA-Z0-9]/g, "");
  const { width, height, viewBox } = getViewport(aspectRatio);
  const c = palette.tokens;
  const scale = Math.min(width, height) / 1000;
  const w = width / scale;
  const h = height / scale;
  const phase = resolvePhaseProgress(timeMs, durationMs, timing);
  const parsed = paramsSchema.safeParse(params);
  const { focus, columns } = parsed.success ? parsed.data : defaultParams;
  const p = easeInOutCubic(phase.rawProgress);
  const cy = h * (focus === "upper" ? 0.34 : focus === "lower" ? 0.66 : 0.5);
  const cell = w / columns;
  const startX = w / 2 - cell / 2;
  const startY = cy - cell / 2;
  const rectX = startX + (0 - startX) * p;
  const rectY = startY + (0 - startY) * p;
  const rectW = cell + (w - cell) * p;
  const rectH = cell + (h - cell) * p;
  const clipId = uid + "-focus";
  const spacing = cell * (1 + 2.6 * p);
  const gridFade = clamp(0.42 * (1 - p * 0.85));
  const punch = clamp((phase.rawProgress - 0.86) / 0.14);

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={700} fill={c.inkPrimary}>
      <defs>
        <clipPath id={clipId}>
          <rect x={rectX} y={rectY} width={rectW} height={rectH} rx={8 + cell * 0.04 * (1 - p)} />
        </clipPath>
      </defs>
      <rect width={width} height={height} fill={c.bg} />
      <g transform={`scale(${scale})`}>
        <Scene w={w} h={h} tokens={c} incoming={false} label={locale === "en" ? "Previous shot" : "上一镜"} />
        <g clipPath={`url(#${clipId})`}>
          <Scene w={w} h={h} tokens={c} incoming label={locale === "en" ? "Next shot" : "下一镜"} />
        </g>
        <rect x={rectX} y={rectY} width={rectW} height={rectH} fill="none" stroke={c.accent}
          strokeWidth={Math.max(2, 7 * (1 - p))} rx={8 + cell * 0.04 * (1 - p)} opacity={clamp(1 - p * 1.2)} />
        <g opacity={gridFade}>
          {Array.from({ length: Math.ceil(w / spacing) + 1 }, (_, i) => (
            <line key={"v" + i} x1={i * spacing} y1={0} x2={i * spacing} y2={h} stroke={c.stroke} strokeWidth={2} />
          ))}
          {Array.from({ length: Math.ceil(h / spacing) + 1 }, (_, i) => (
            <line key={"h" + i} x1={0} y1={i * spacing} x2={w} y2={i * spacing} stroke={c.stroke} strokeWidth={2} />
          ))}
          <circle cx={w / 2} cy={cy} r={Math.max(2, 12 * (1 - p))} fill={c.accent} />
        </g>
        <g opacity={clamp((1 - p) * 1.6)}>
          {[0, 1, 2, 3].map(i => (
            <path key={i} d={`M${w / 2 - cell * 0.42} ${cy - cell * 0.42 + i * cell * 0.18}
              h${cell * 0.18} M${w / 2 + cell * (0.14 + i * 0.1)} ${cy - cell * 0.42}
              v${cell * 0.18}`} stroke={c.accentAlt} strokeWidth={4} opacity={0.6} fill="none" />
          ))}
        </g>
        <rect width={w} height={h} fill={c.highlight} opacity={0.28 * punch} />
      </g>
    </svg>
  );
}

export default Preview;