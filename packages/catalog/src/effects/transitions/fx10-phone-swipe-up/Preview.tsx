import React, { useId } from "react";
import { clamp, easeInOutCubic, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { paramsSchema, defaultParams, type Params } from "./schema";

export function Preview({ locale, timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const rawId = useId();
  const uid = "fx10psu" + rawId.replace(/[^a-zA-Z0-9]/g, "");
  const { width, height, viewBox, isPortrait: tall } = getViewport(aspectRatio);
  const scale = Math.min(width, height) / 1000;
  const w = width / scale, h = height / scale;
  const c = palette.tokens;
  const { rawProgress, enterProgress, exitProgress } = resolvePhaseProgress(timeMs, durationMs, timing);
  const parsed = paramsSchema.safeParse(params);
  if (!parsed.success) return <svg viewBox={viewBox} className={className}>
    <rect width={width} height={height} fill={c.bg} />
    <text x={width / 2} y={height / 2} textAnchor="middle" fontSize={32} fill={c.inkPrimary}>No data</text>
  </svg>;
  const { previousLabel, pageLabel } = parsed.data;

  const phoneW = tall ? w * 0.72 : w * 0.4;
  const phoneH = Math.min(h * 0.9, phoneW * 1.9);
  const px = (w - phoneW) / 2, py = (h - phoneH) / 2;
  const bezel = phoneW * 0.035;
  const screenX = px + bezel, screenY = py + bezel;
  const screenW = phoneW - bezel * 2, screenH = phoneH - bezel * 2;
  const swipe = easeInOutCubic(clamp((rawProgress - 0.12) / 0.8));
  const lift = screenH * swipe;
  const reveal = easeOutCubic(clamp((rawProgress - 0.45) / 0.4));
  const frameFade = easeOutCubic(clamp(enterProgress * 1.6)) * (1 - clamp(exitProgress) ** 2);
  const hint = clamp(enterProgress * 2) * (1 - clamp((rawProgress - 0.2) / 0.3));

  const screen = (offsetY: number, label: string, incoming: boolean) => (
    <g transform={`translate(0 ${offsetY})`}>
      <rect x={screenX} y={screenY} width={screenW} height={screenH} fill={incoming ? c.surfaceAlt : c.surface} />
      <text x={screenX + screenW / 2} y={screenY + screenH * 0.46} fontSize={tall ? 40 : 44} fontWeight={800}
        fill={incoming ? c.accent : c.inkSecondary} textAnchor="middle">{label}</text>
      <g opacity={0.9}>
        <rect x={screenX + screenW * 0.12} y={screenY + screenH * 0.56} width={screenW * 0.76} height={screenH * 0.1} rx={14}
          fill={incoming ? c.bg : c.surfaceAlt} opacity={0.7} />
        <rect x={screenX + screenW * 0.12} y={screenY + screenH * 0.7} width={screenW * 0.46} height={screenH * 0.08} rx={12}
          fill={incoming ? c.bg : c.surfaceAlt} opacity={0.5} />
        <rect x={screenX + screenW * 0.12} y={screenY + screenH * 0.81} width={screenW * 0.6} height={screenH * 0.08} rx={12}
          fill={incoming ? c.bg : c.surfaceAlt} opacity={0.4} />
      </g>
      <circle cx={screenX + screenW * 0.78} cy={screenY + screenH * 0.2} r={screenH * 0.07} fill={c.accent} opacity={incoming ? 0.7 : 0.25} />
    </g>
  );

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} fill={c.inkPrimary}>
      <defs>
        <clipPath id={`${uid}-screen`}>
          <rect x={screenX} y={screenY} width={screenW} height={screenH} rx={phoneW * 0.08} />
        </clipPath>
      </defs>
      <rect width={width} height={height} fill={c.bg} />
      <g transform={`scale(${scale})`} opacity={frameFade}>
        <rect x={px} y={py} width={phoneW} height={phoneH} rx={phoneW * 0.11} fill={c.surface} stroke={c.stroke} strokeWidth={3.4} />
        <rect x={px + bezel} y={py + bezel} width={screenW} height={screenH} rx={phoneW * 0.08} fill={c.bg} />
        <g clipPath={`url(#${uid}-screen)`}>
          {screen(-lift, previousLabel, false)}
          {screen(screenH - lift, pageLabel, true)}
          {reveal > 0 && <rect x={screenX} y={screenY} width={screenW} height={screenH} fill={c.accent} opacity={0.05 * reveal} />}
        </g>
        <rect x={px + phoneW * 0.32} y={py + phoneH * 0.028} width={phoneW * 0.36} height={phoneH * 0.022} rx={phoneH * 0.011} fill={c.inkPrimary} opacity={0.6} />
        <g opacity={hint}>
          <path d={`M${px + phoneW / 2} ${py + phoneH * 0.86} L${px + phoneW / 2} ${py + phoneH * 0.74}`}
            stroke={c.accent} strokeWidth={5} strokeLinecap="round" />
          <path d={`M${px + phoneW / 2 - 22} ${py + phoneH * 0.79} L${px + phoneW / 2} ${py + phoneH * 0.74} L${px + phoneW / 2 + 22} ${py + phoneH * 0.79}`}
            fill="none" stroke={c.accent} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />
        </g>
        <rect x={px + phoneW * 0.36} y={py + phoneH - 18} width={phoneW * 0.28} height={6} rx={3} fill={c.inkPrimary} opacity={0.45 * (1 - reveal)} />
        <g opacity={clamp((rawProgress - 0.6) / 0.3)}>
          <rect x={px + phoneW * 0.08} y={py + phoneH * 0.08} width={phoneW * 0.84} height={phoneH * 0.84} rx={phoneW * 0.08}
            fill="none" stroke={c.accent} strokeWidth={2} opacity={0.4} />
        </g>
      </g>
      <g opacity={clamp((enterProgress - 0.4) * 2) * (1 - clamp(exitProgress) * 1.4)}>
        <text x={w * 0.06} y={h * 0.06} fontSize={tall ? 24 : 24} fontWeight={800} fill={c.accent} textAnchor="start">{locale === "en" ? "Swipe up" : "上滑切屏"}</text>
      </g>
    </svg>
  );
}

export default Preview;