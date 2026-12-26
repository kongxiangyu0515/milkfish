import React from "react";
import { clamp, easeInCubic, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { paramsSchema, defaultParams, type Params } from "./schema";

export function Preview({ locale, timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const { width, height, viewBox, isPortrait: tall } = getViewport(aspectRatio);
  const scale = Math.min(width, height) / 1000;
  const w = width / scale, h = height / scale;
  const c = palette.tokens;
  const { enterProgress: enter, holdProgress: hold, exitProgress: exit } = resolvePhaseProgress(timeMs, durationMs, timing);
  const parsed = paramsSchema.safeParse(params);
  if (!parsed.success) return <svg viewBox={viewBox} className={className}>
    <rect width={width} height={height} fill={c.bg} />
    <text x={width / 2} y={height / 2} textAnchor="middle" fontSize={32} fill={c.inkPrimary}>No data</text>
  </svg>;
  const { messages } = parsed.data;

  const fade = easeOutCubic(clamp(enter * 1.5)) * (1 - clamp(exit) ** 2);
  const lanes = messages.length;
  const laneH = (h * 0.78) / lanes;
  const top = h * 0.11;
  const fontSize = tall ? 28 : 27;
  const elapsed = hold * 1.0 + enter * 1.0;
  const pillH = Math.min(laneH * 0.56, tall ? 74 : 66);

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={700} fill={c.inkPrimary}>
      <rect width={width} height={height} fill={c.bg} />
      <g transform={`scale(${scale})`} opacity={fade}>
        <g opacity={clamp(enter * 2)}>
          {messages.map((_, i) => (
            <rect key={i} x={w * 0.04} y={top + laneH * (i + 0.5)} width={w * 0.92} height={2} fill={c.stroke} opacity={0.22} />
          ))}
        </g>
        {messages.map((message, i) => {
          const chars = Array.from(message).length;
          const pillW = Math.min(w * 0.66, chars * fontSize * 0.98 + pillH * 1.5);
          const speed = w * (0.52 + (i % 3) * 0.11);
          const phase = (elapsed * (1 + (i % 4) * 0.16) + i * 0.37) % 1;
          const px = w * 0.96 - phase * (w * 0.96 + pillW);
          const laneY = top + laneH * (i + 0.5) - pillH / 2;
          const depth = 0.62 + ((i * 37) % 30) / 100;
          const topTier = i % 3 === 0;
          return (
            <g key={message} opacity={(0.6 + depth * 0.4) * (1 - clamp(exit) * 0.8)}>
              <g transform={`translate(${px} ${laneY + Math.sin(elapsed * 8 + i) * 3})`}>
                <rect width={pillW} height={pillH} rx={pillH / 2} fill={topTier ? c.accent : c.surface}
                  stroke={topTier ? c.accent : c.stroke} strokeWidth={1.6} opacity={topTier ? 0.92 : 0.88} />
                <circle cx={pillH * 0.46} cy={pillH / 2} r={pillH * 0.15} fill={topTier ? c.bg : c.accentSoft} />
                <text x={pillH * 0.86} y={pillH * 0.62} fontSize={fontSize} fill={topTier ? c.bg : c.inkPrimary} textAnchor="start">{message}</text>
              </g>
            </g>
          );
        })}
        <g opacity={clamp(enter * 1.4) * (1 - clamp(exit) * 1.2)}>
          <rect x={w * 0.04} y={h * 0.05} width={w * 0.22} height={h * 0.05} rx={h * 0.025} fill={c.accentSoft} stroke={c.accent} strokeWidth={2} />
          <text x={w * 0.15} y={h * 0.082} fontSize={tall ? 24 : 21} fontWeight={800} fill={c.accent} textAnchor="middle">{locale === "en" ? "Live chat" : "实时弹幕"}</text>
        </g>
        </g>
    </svg>
  );
}

export default Preview;