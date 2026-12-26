import React, { useId } from "react";
import { clamp, easeInCubic, easeOutBack, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { wrap } from "../../talking-head/type-layout";
import { paramsSchema, defaultParams, type Params } from "./schema";

export function Preview({ locale, timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const rawId = useId();
  const uid = "fx10ptn" + rawId.replace(/[^a-zA-Z0-9]/g, "");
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
  const { app, sender, message } = parsed.data;

  const phoneW = tall ? w * 0.9 : w * 0.5;
  const phoneH = Math.min(h * 0.94, phoneW * 1.02);
  const px = (w - phoneW) / 2, py = (h - phoneH) / 2;
  const bannerW = phoneW * 0.9;
  const bannerX = px + phoneW * 0.05;
  const bannerH = tall ? 168 : 140;
  const bannerY = py + (tall ? 96 : 74);
  const drop = easeOutBack(clamp((enter - 0.18) / 0.62));
  const fade = easeOutCubic(clamp(enter * 2)) * (1 - clamp(exit) ** 2);
  const settle = 1 - clamp(exit);
  const bannerYNow = bannerY - (1 - drop) * (bannerH + (tall ? 96 : 74));
  const appSize = tall ? 30 : 27;
  const lines = wrap(message, (bannerW - (tall ? 176 : 156)) / (tall ? 22 : 20)).slice(0, 2);
  const clock = clamp(timeMs, 0, durationMs) / 1000;

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} fill={c.inkPrimary}>
      <defs>
        <clipPath id={`${uid}-phone`}>
          <rect x={px} y={py} width={phoneW} height={phoneH} rx={tall ? 56 : 44} />
        </clipPath>
      </defs>
      <rect width={width} height={height} fill={c.bg} />
      <g transform={`scale(${scale})`} opacity={fade}>
        <rect x={px} y={py} width={phoneW} height={phoneH} rx={tall ? 56 : 44} fill={c.surface} stroke={c.stroke} strokeWidth={3} />
        <g clipPath={`url(#${uid}-phone)`}>
          <rect x={px} y={py} width={phoneW} height={phoneH * 0.62} fill={c.surfaceAlt} />
          <circle cx={px + phoneW * 0.78} cy={py + phoneH * 0.34} r={phoneH * 0.09} fill={c.accent} opacity={0.3} />
          <path d={`M${px} ${py + phoneH * 0.56} L${px + phoneW * 0.3} ${py + phoneH * 0.4} L${px + phoneW * 0.52} ${py + phoneH * 0.5} L${px + phoneW * 0.74} ${py + phoneH * 0.36} L${px + phoneW} ${py + phoneH * 0.56} Z`}
            fill={c.surfaceAlt} />
          <g opacity={clamp(enter * 1.6)}>
            <rect x={px + phoneW * 0.34} y={py + 18} width={phoneW * 0.32} height={26} rx={13} fill={c.bg} />
            <circle cx={px + phoneW * 0.4} cy={py + 31} r={5} fill={c.stroke} opacity={0.6} />
            <text x={px + phoneW * 0.52} y={py + 44} fontSize={tall ? 24 : 21} fontWeight={800} fill={c.inkPrimary} textAnchor="end">09:41</text>
            {[0, 1, 2].map(i => <rect key={i} x={px + phoneW * 0.78 + i * 11} y={py + 30 - i * 5} width={7} height={10 + i * 5} rx={2} fill={c.inkPrimary} />)}
            <rect x={px + phoneW * 0.9} y={py + 24} width={22} height={12} rx={3} fill="none" stroke={c.inkPrimary} strokeWidth={2} />
            <rect x={px + phoneW * 0.9 + 3} y={py + 27} width={13} height={6} rx={1.5} fill={c.inkPrimary} />
          </g>
          <g opacity={clamp((enter - 0.4) * 2)}>
            <text x={px + phoneW / 2} y={py + phoneH * 0.34} fontSize={tall ? 42 : 36} fontWeight={800} fill={c.inkPrimary} textAnchor="middle">{locale === "en" ? "Today" : "今日"}</text>
            <text x={px + phoneW / 2} y={py + phoneH * 0.4} fontSize={tall ? 24 : 21} fill={c.inkMuted} textAnchor="middle">{locale === "en" ? "Welcome back" : "下午好，欢迎回来"}</text>
          </g>
          <g opacity={clamp(settle * 1.2)}>
            <rect x={bannerX} y={bannerYNow} width={bannerW} height={bannerH} rx={tall ? 30 : 26} fill={c.bg} opacity={0.94} />
            <rect x={bannerX} y={bannerYNow} width={bannerW} height={bannerH} rx={tall ? 30 : 26} fill="none" stroke={c.stroke} strokeWidth={1.8} />
            <g transform={`translate(${bannerX + (tall ? 34 : 28)} ${bannerYNow + (tall ? 44 : 36)})`}>
              <rect x={-(tall ? 22 : 19)} y={-(tall ? 22 : 19)} width={tall ? 44 : 38} height={tall ? 44 : 38} rx={tall ? 13 : 11} fill={c.accent} />
              <path d={`M${tall ? -10 : -8} ${tall ? 6 : 5} L${tall ? -2 : -2} ${tall ? 12 : 10} L${tall ? 11 : 9} ${tall ? -6 : -5}`}
                fill="none" stroke={c.bg} strokeWidth={3.4} strokeLinecap="round" strokeLinejoin="round" />
            </g>
            <text x={bannerX + (tall ? 96 : 82)} y={bannerYNow + (tall ? 44 : 38)} fontSize={appSize * 0.74} fontWeight={800} fill={c.inkMuted} textAnchor="start">{app}</text>
            <text x={bannerX + bannerW - 28} y={bannerYNow + (tall ? 44 : 38)} fontSize={appSize * 0.66} fill={c.inkMuted} textAnchor="end">{locale === "en" ? "Now" : "现在"}</text>
            <text x={bannerX + (tall ? 28 : 24)} y={bannerYNow + (tall ? 84 : 70)} fontSize={appSize * 0.62} fontWeight={800} fill={c.inkSecondary} textAnchor="start">{sender}</text>
            {lines.map((line, i) => (
              <text key={i} x={bannerX + (tall ? 28 : 24)} y={bannerYNow + (tall ? 114 : 96) + i * (tall ? 30 : 27)}
                fontSize={tall ? 22 : 20} fill={c.inkPrimary} textAnchor="start">{line}</text>
            ))}
            <circle cx={bannerX + bannerW - 34} cy={bannerYNow + bannerH - 26} r={7} fill={c.accent} opacity={0.4 + 0.6 * clamp(0.5 + 0.5 * Math.sin(clock * 3.4))} />
          </g>
          <g opacity={clamp((hold - 0.3) / 0.3) * 0.5}>
            {[0, 1, 2].map(i => (
              <rect key={i} x={px + phoneW * 0.08} y={py + phoneH * (0.62 + i * 0.1)} width={phoneW * (0.84 - i * 0.06)} height={phoneH * 0.07}
                rx={12} fill={c.bg} opacity={0.6} />
            ))}
          </g>
        </g>
        <g opacity={clamp((enter - 0.5) * 2.4)}>
          <rect x={px + phoneW * 0.36} y={py + phoneH - 22} width={phoneW * 0.28} height={7} rx={3.5} fill={c.inkPrimary} opacity={0.5} />
        </g>
      </g>
    </svg>
  );
}

export default Preview;