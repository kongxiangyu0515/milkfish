import React from "react";
import { easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { paramsSchema, type Params } from "./schema";
import { fit } from "../../talking-head/type-layout";

export function Preview({ locale, timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const { width, height, viewBox, isLandscape: wide } = getViewport(aspectRatio);
  const scale = Math.min(width, height) / 1000;
  const W = width / scale, H = height / scale;
  const c = palette.tokens;
  const phase = resolvePhaseProgress(timeMs, durationMs, timing);
  const visible = easeOutCubic(phase.enterProgress) * (1 - phase.exitProgress ** 2);
  const input = paramsSchema.safeParse(params);
  if (!input.success) {
    return <svg viewBox={viewBox} className={className}>
      <text x="50%" y="50%" textAnchor="middle" fill={c.inkSecondary} fontSize={32}>{locale === "en" ? "Invalid input" : "参数无效"}</text>
    </svg>;
  }
  const { speaker, barCount } = input.data;
  const panel = wide ? 1420 : 860;
  const track = panel - 112;
  const pitch = track / barCount;
  // The resolver returns 1 during exit. Preserve the actual final cycle position instead.
  const period = Math.max(400, timing.holdMs);
  const cycle = phase.phase === "exit"
    ? (phase.effectiveHoldMs % period) / period
    : phase.holdProgress;
  const angle = cycle * 2 * Math.PI;
  const playhead = track * phase.rawProgress;

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} className={className}>
      <g transform={`scale(${scale})`} fill={c.inkPrimary} fontFamily="sans-serif">
        <rect width={W} height={H} fill={c.bg} />
        <g transform={`translate(${(W - panel) / 2} ${H * 0.92 - 386 + 48 * (1 - visible)})`} opacity={visible}>
          <rect width={panel} height={386} rx={42} fill={c.surface} stroke={c.stroke} strokeWidth={4} />
          <rect x={44} y={32} width={444} height={78} rx={39} fill={c.accentSoft} />
          <path d="M84 65 v12 M96 52 v38 M108 60 v22" stroke={c.accent} strokeWidth={7} strokeLinecap="round" />
          <text x={138} y={71} dominantBaseline="central" fontWeight={700} fontSize={fit(speaker, 316, 38)}>{speaker}</text>
          <circle cx={panel - 180} cy={71} r={21 + 4 * Math.sin(4 * angle)} fill={c.danger} opacity={0.18} />
          <circle cx={panel - 180} cy={71} r={11} fill={c.danger} />
          <text x={panel - 52} y={71} textAnchor="end" dominantBaseline="central" fontWeight={700} fontSize={34}>LIVE</text>
          <g transform="translate(56 218)">
            {Array.from({ length: barCount }, (_, i) => {
              const amplitude = 0.5 + 0.3 * Math.sin(3 * angle + 0.71 * i) + 0.2 * Math.cos(7 * angle - 1.37 * i);
              const h = 16 + 128 * amplitude;
              const x = (i + 0.5) * pitch;
              return <rect key={i} x={x - pitch * 0.3} y={-h / 2} width={pitch * 0.6} height={h}
                rx={pitch * 0.3} fill={x <= playhead ? c.accent : c.inkMuted} />;
            })}
          </g>
          <g transform="translate(56 336)">
            <rect y={-5} width={track} height={10} rx={5} fill={c.stroke} />
            <rect y={-5} width={playhead} height={10} rx={5} fill={c.accent} />
            <circle cx={playhead} r={14} fill={c.accent} />
          </g>
        </g>
      </g>
    </svg>
  );
}

export default Preview;
