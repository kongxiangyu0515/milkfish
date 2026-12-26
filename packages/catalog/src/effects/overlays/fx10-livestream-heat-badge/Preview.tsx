import React from "react";
import { clamp, easeInCubic, easeOutBack, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { fit } from "../../talking-head/type-layout";
import { paramsSchema, defaultParams, type Params } from "./schema";

const thousands = (value: number) => String(Math.round(value)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");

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
  const { room, heat, trend } = parsed.data;

  const badgeW = tall ? w * 0.86 : w * 0.6;
  const badgeH = tall ? h * 0.3 : h * 0.42;
  const x = (w - badgeW) / 2, y = (h - badgeH) / 2;
  const centerX = w / 2;
  const pop = easeOutBack(clamp(enter * 1.1));
  const fade = easeOutCubic(enter) * (1 - clamp(exit) ** 2);
  const settle = 1 - clamp(exit);
  const clock = clamp(timeMs, 0, durationMs) / 1000;
  const climb = easeOutCubic(clamp((hold - 0.02) / 0.62));
  const shownHeat = Math.round(heat * climb);
  const trendLabel = trend === "hot" ? (locale === "en" ? "Peak" : "爆棚") : trend === "rising" ? (locale === "en" ? "Rising" : "升温") : (locale === "en" ? "Steady" : "平稳");
  const trendLift = trend === "hot" ? 1 : trend === "steady" ? 0.15 : 0.55;
  const roomSize = fit(room, badgeW * 0.62, tall ? 36 : 32);
  const ringR = tall ? 104 : 92;
  const micX = x + badgeW * 0.2, micY = y + badgeH * 0.36;

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} fill={c.inkPrimary}>
      <rect width={width} height={height} fill={c.bg} />
      <g transform={`scale(${scale})`} opacity={fade}>
        <g transform={`translate(${centerX} ${micY})`} opacity={settle}>
          {[0, 1, 2].map(i => {
            const phase = ((clock * 0.9 + i / 3) % 1 + 1) % 1;
            return <circle key={i} r={ringR * (0.35 + phase * 1.1)} fill="none" stroke={c.accent} strokeWidth={4 - phase * 2}
              opacity={(1 - phase) * 0.5 * settle} />;
          })}
        </g>
        <g transform={`translate(${w / 2} ${h / 2}) scale(${0.7 + 0.3 * pop}) translate(${-w / 2} ${-h / 2})`}>
          <rect x={x} y={y} width={badgeW} height={badgeH} rx={tall ? 40 : 34} fill={c.surface} stroke={c.stroke} strokeWidth={2.4} />
          <g transform={`translate(${micX} ${micY})`}>
            <rect x={-(tall ? 64 : 56)} y={-(tall ? 26 : 22)} width={tall ? 128 : 112} height={tall ? 52 : 44} rx={tall ? 26 : 22} fill={c.accent} />
            <rect x={-(tall ? 64 : 56)} y={-(tall ? 26 : 22)} width={tall ? 128 : 112} height={tall ? 52 : 44} rx={tall ? 26 : 22} fill={c.bg} opacity={0.16 + 0.36 * clamp(0.5 + 0.5 * Math.sin(clock * 5))} />
            <circle cx={-(tall ? 34 : 30)} cy={0} r={tall ? 9 : 8} fill={c.bg} />
            <text x={tall ? 8 : 6} y={tall ? 9 : 8} fontSize={tall ? 24 : 21} fontWeight={900} fill={c.bg} textAnchor="middle">{locale === "en" ? "Live" : "直播中"}</text>
          </g>
          <text x={x + badgeW * 0.36} y={y + badgeH * 0.3} fontSize={roomSize} fontWeight={800} fill={c.inkPrimary} textAnchor="start">{room}</text>
          <g transform={`translate(${x + badgeW * 0.36} ${y + badgeH * 0.66})`}>
            <text y={0} fontSize={tall ? 92 : 84} fontWeight={900} fill={c.accent} textAnchor="start">{thousands(shownHeat)}</text>
            <text x={0} y={tall ? 46 : 42} fontSize={tall ? 24 : 21} fill={c.inkMuted} textAnchor="start">{locale === "en" ? "Live activity" : "实时热度"}</text>
          </g>
          <g transform={`translate(${x + badgeW - (tall ? 118 : 106)} ${y + badgeH * 0.66})`} opacity={clamp((hold - 0.2) / 0.25)}>
            <rect x={-40} y={-56} width={110} height={72} rx={20} fill={c.accentSoft} />
            {[0, 1, 2, 3].map(i => {
              const flame = clamp(0.35 + 0.65 * Math.abs(Math.sin(clock * 4.2 + i * 1.1)));
              const fh = 18 + i * 8 + 16 * flame * trendLift;
              return <rect key={i} x={-30 + i * 20} y={4 - fh} width={12} height={fh} rx={6} fill={i > 1 ? c.accent : c.accentAlt} opacity={0.9} />;
            })}
            <g transform={`translate(${-18} ${-72 - Math.abs(Math.sin(clock * 3.2)) * 6 * trendLift})`}>
              <path d="M0 14 L14 -6 L4 -6 L4 -20 L-14 -2 L-4 0 Z" fill={c.accent} opacity={trend === "steady" ? 0.45 : 1} />
              <text x={26} y={6} fontSize={tall ? 22 : 19} fontWeight={800} fill={c.accent} textAnchor="start">{trendLabel}</text>
            </g>
          </g>
          <g opacity={clamp((hold - 0.45) / 0.25)}>
            <rect x={x + 36} y={y + badgeH - 34} width={badgeW - 72} height={6} rx={3} fill={c.stroke} opacity={0.24} />
            <rect x={x + 36} y={y + badgeH - 34} width={(badgeW - 72) * clamp(climb)} height={6} rx={3} fill={c.accent} />
          </g>
        </g>
      </g>
    </svg>
  );
}

export default Preview;