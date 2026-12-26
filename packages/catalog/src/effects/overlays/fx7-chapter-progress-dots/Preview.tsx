import React from "react";
import { clamp, easeInCubic, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { fit } from "../../../core/type-layout";
import type { Params } from "./schema";

export function Preview({ timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const { width: w, height: h, viewBox } = getViewport(aspectRatio);
  const c = palette.tokens;
  const phase = resolvePhaseProgress(timeMs, durationMs, timing);
  const enter = easeOutCubic(phase.enterProgress);
  const exit = easeInCubic(phase.exitProgress);
  const { chapters, placement } = params;

  const n = chapters.length;
  const top = placement === "top";
  const progress = phase.rawProgress;
  const cursor = clamp(progress * n);
  const active = Math.min(Math.floor(cursor), n - 1);

  const padX = w * 0.1;
  const spacing = Math.min((w - padX * 2) / n, 160);
  const total = spacing * (n - 1);
  const startX = (w - total) / 2;
  const y = top ? h * 0.1 : h * 0.9;
  const rise = (top ? -1 : 1) * 30 * (1 - enter) + (top ? -1 : 1) * 20 * exit;

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%"
      className={className} fontFamily="Arial, sans-serif" fill={c.inkPrimary} fontWeight={600}>
      <rect width={w} height={h} fill={c.bg} />
      <g transform={`translate(0 ${rise})`} opacity={enter * (1 - exit)}>
        {chapters.map((ch, i) => {
          const cx = startX + i * spacing;
          const done = i < active;
          const current = i === active;
          const r = current ? 22 : 16;
          return (
            <g key={i}>
              <line x1={startX + i * spacing + 26} y1={y} x2={startX + (i + 1) * spacing - 26} y2={y}
                stroke={c.stroke} strokeWidth={4} opacity={i < n - 1 ? 1 : 0} />
              <circle cx={cx} cy={y} r={r} fill={current ? c.accent : done ? c.accent : c.surfaceAlt}
                stroke={current ? c.accent : c.stroke} strokeWidth={3} />
              <circle cx={cx} cy={y} r={5} fill={current || done ? c.highlight : c.inkMuted} />
              <text x={cx} y={y + (top ? 56 : -40)} textAnchor="middle"
                fontSize={fit(ch, spacing, 22)} fill={current ? c.inkPrimary : c.inkSecondary}
                fontWeight={current ? 700 : 500}>{ch}</text>
            </g>
          );
        })}
      </g>
    </svg>
  );
}

export default Preview;
