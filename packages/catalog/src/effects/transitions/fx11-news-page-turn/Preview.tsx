import React, { useId } from "react";
import { clamp, easeInOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { Scene } from "../Scene";
import { paramsSchema, defaultParams, type Params } from "./schema";

export function Preview({ locale, timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  // useId stays above the early return so the hook order never changes.
  const uid = "fx11np" + useId().replace(/[^a-zA-Z0-9]/g, "");
  const { width, height, viewBox } = getViewport(aspectRatio);
  const c = palette.tokens;
  const scale = Math.min(width, height) / 1000;
  const w = width / scale;
  const h = height / scale;
  const phase = resolvePhaseProgress(timeMs, durationMs, timing);
  const parsed = paramsSchema.safeParse(params);
  const { direction } = parsed.success ? parsed.data : defaultParams;
  const right = direction === "right";
  const turn = easeInOutCubic(phase.rawProgress);
  const sx = Math.max(0.02, Math.cos((turn * Math.PI) / 2));
  const pivotX = right ? w : 0;
  const creaseX = right ? pivotX - w * sx : pivotX + w * sx;
  const backFace = turn > 0.5;
  const edgeAlpha = clamp(Math.sin(Math.PI * turn) * 1.3);

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Georgia, serif" fontWeight={700} fill={c.inkPrimary}>
      <defs>
        <linearGradient id={uid + "-shade"} x1={right ? "1" : "0"} y1="0" x2={right ? "0" : "1"} y2="0">
          <stop offset="0" stopColor={c.inkPrimary} stopOpacity="0.42" />
          <stop offset="0.32" stopColor={c.inkPrimary} stopOpacity="0.08" />
          <stop offset="1" stopColor={c.inkPrimary} stopOpacity="0" />
        </linearGradient>
        <linearGradient id={uid + "-back"} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={c.surfaceAlt} stopOpacity="1" />
          <stop offset="1" stopColor={c.bg} stopOpacity="1" />
        </linearGradient>
      </defs>
      <rect width={width} height={height} fill={c.bg} />
      <g transform={`scale(${scale})`}>
        <Scene w={w} h={h} tokens={c} incoming label={locale === "en" ? "Next shot" : "下一镜"} />
        <g transform={`translate(${pivotX} ${h / 2}) skewY(${(right ? 1 : -1) * (1 - sx) * 7}) scale(${sx} 1) translate(${-pivotX} ${-h / 2})`}>
          <rect x={0} y={0} width={w} height={h} fill={backFace ? `url(#${uid}-back)` : c.surfaceAlt} />
          {!backFace && <>
            <text x={w * 0.5} y={h * 0.1} textAnchor="middle" fontSize={92} fill={c.inkPrimary}>{locale === "en" ? "Archive" : "旧报"}</text>
            <line x1={w * 0.06} y1={h * 0.115} x2={w * 0.94} y2={h * 0.115} stroke={c.inkPrimary} strokeWidth={5} />
            <line x1={w * 0.06} y1={h * 0.128} x2={w * 0.94} y2={h * 0.128} stroke={c.inkPrimary} strokeWidth={2} />
            <text x={w * 0.06} y={h * 0.165} textAnchor="start" fontSize={26} fill={c.inkSecondary}>{locale === "en" ? "Front page" : "第一版 · 要闻"}</text>
            <text x={w * 0.94} y={h * 0.165} textAnchor="end" fontSize={26} fill={c.inkSecondary}>{locale === "en" ? "Yesterday's paper" : "一份旧报纸"}</text>
            {[0, 1, 2].map(col => (
              <g key={col}>
                <text x={w * (0.08 + col * 0.31)} y={h * 0.26} textAnchor="start" fontSize={34}
                  fill={c.inkPrimary}>{[(locale === "en" ? "Headlines" : "头条要闻"), (locale === "en" ? "Field notes" : "观察手记"), (locale === "en" ? "Letters" : "读者来信")][col]}</text>
                <line x1={w * (0.06 + col * 0.31)} y1={h * 0.28} x2={w * (0.36 + col * 0.31)} y2={h * 0.28}
                  stroke={c.stroke} strokeWidth={2} />
                {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(row => (
                  <rect key={row} x={w * (0.06 + col * 0.31)} y={h * (0.33 + row * 0.052)}
                    width={w * (0.3 - ((row + col) % 3) * 0.035)} height={13} rx={5} fill={c.stroke} opacity={0.42} />
                ))}
              </g>
            ))}
            <rect x={w * 0.06} y={h * 0.915} width={w * 0.88} height={8} fill={c.stroke} opacity={0.4} />
          </>}
          {backFace && [0, 1, 2, 3, 4, 5, 6].map(i => (
            <rect key={i} x={w * 0.1} y={h * (0.18 + i * 0.09)} width={w * (0.72 - (i % 3) * 0.1)} height={16} rx={7}
              fill={c.stroke} opacity={0.22} />
          ))}
          <rect width={w} height={h} fill={`url(#${uid}-shade)`} opacity={0.9} />
        </g>
        <g opacity={edgeAlpha}>
          <rect x={creaseX - 5} y={0} width={10} height={h} fill={c.surface} opacity={0.9} />
          <rect x={right ? creaseX : creaseX - 26} y={0} width={26} height={h} fill={c.inkPrimary} opacity={0.16} />
          <ellipse cx={creaseX} cy={h * 0.5} rx={16} ry={h * 0.5} fill={c.highlight} opacity={0.3} />
        </g>
      </g>
    </svg>
  );
}

export default Preview;