import React from "react";
import { clamp, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { paramsSchema, type Params } from "./schema";
import { fit } from "../type-layout";
import { host } from "../diagram";

export function Preview({ locale, timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const { width, height, viewBox, isLandscape: wide } = getViewport(aspectRatio);
  const scale = Math.min(width, height) / 1000;
  const W = width / scale, H = height / scale;
  const c = palette.tokens;
  const phase = resolvePhaseProgress(timeMs, durationMs, timing);
  const visible = easeOutCubic(phase.enterProgress) * (1 - phase.exitProgress ** 2);
  const hold = phase.holdProgress;
  const input = paramsSchema.safeParse(params);
  if (!input.success) {
    return <svg viewBox={viewBox} className={className}>
      <text x="50%" y="50%" textAnchor="middle" fill={c.inkSecondary} fontSize={32}>{locale === "en" ? "Invalid input" : "参数无效"}</text>
    </svg>;
  }
  const { heading, badge, items } = input.data;
  const top = wide ? 192 : H * 0.07;
  const active = hold >= 0.6 ? 2 : hold >= 0.3 ? 1 : 0;
  const reveal = (i: number) => easeOutCubic(clamp((hold - i * 0.3) / 0.12));
  const rail = 210 + 146 * (reveal(1) + reveal(2));
  const hostWidth = wide ? 600 : Math.min(640, (H * 0.94 - top - 640) / 1.2);

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} className={className}>
      <g transform={`scale(${scale})`} fill={c.inkPrimary} fontFamily="sans-serif">
        <rect width={W} height={H} fill={c.bg} />
        {host(c, wide ? W * 0.76 : W / 2, H * 0.94, hostWidth)}
        <g opacity={visible} transform={`translate(${wide ? W * 0.07 : 70} ${top + 36 * (1 - visible)})`}>
          <rect width={860} height={616} rx={38} fill={c.surface} stroke={c.stroke} strokeWidth={3} />
          <rect x={38} y={36} width={166} height={60} rx={16} fill={c.accentSoft} />
          <text x={121} y={66} dominantBaseline="central" textAnchor="middle" fontWeight={700}
            fontSize={fit(badge, 140, 30)}>{badge}</text>
          <text x={230} y={66} dominantBaseline="central" fontSize={fit(heading, 400, 48)} fontWeight={700}>{heading}</text>
          <rect x={662} y={34} width={160} height={64} rx={32} fill={c.surfaceAlt} stroke={c.stroke} strokeWidth={2} />
          <text x={742} y={67} dominantBaseline="central" textAnchor="middle" fontSize={32}>{active + 1} / 3</text>
          <path d="M44 150 V562" stroke={c.stroke} strokeWidth={6} strokeLinecap="round" />
          <g transform={`translate(0 ${rail})`} opacity={reveal(0)}>
            <rect x={37} y={-60} width={14} height={120} rx={7} fill={c.accent} />
            <rect x={70} y={-60} width={752} height={120} rx={24} fill={c.accentSoft} />
          </g>
          {items.map((item, i) => {
            const progress = reveal(i);
            if (!progress) return null;
            return (
              <g key={i} transform={`translate(${24 * (1 - progress)} ${210 + i * 146})`}
                opacity={progress} dominantBaseline="central" fontWeight={i === active ? 700 : 500}>
                <text x={100} fontSize={48} fill={i === active ? c.accent : c.inkMuted}>0{i + 1}</text>
                <text x={198} fontSize={fit(item, 580, 42)} fill={i === active ? c.inkPrimary : c.inkSecondary}>{item}</text>
              </g>
            );
          })}
        </g>
      </g>
    </svg>
  );
}

export default Preview;
