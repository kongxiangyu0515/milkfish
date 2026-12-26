import React from "react";
import { clamp, easeInCubic, easeOutCubic, easeInOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { fit } from "../../talking-head/type-layout";
import type { Params } from "./schema";

export function Preview({ timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const viewport = getViewport(aspectRatio);
  const scale = Math.min(viewport.width, viewport.height) / 720;
  const w = viewport.width / scale;
  const h = viewport.height / scale;
  const c = palette.tokens;
  const { enterProgress: enter, holdProgress: hold, exitProgress: exit } = resolvePhaseProgress(timeMs, durationMs, timing);
  const exitEase = easeInCubic(exit);
  const { sections, activeIndex } = params;
  const n = sections.length;
  const idx = Math.max(0, Math.min(activeIndex, n - 1));
  const width = Math.min(900, w * 0.9);
  const barH = 110;
  const x0 = (w - width) / 2;
  const y0 = (h - barH) / 2 + 30 * exitEase;
  const gap = width / Math.max(1, n);
  const slide = easeInOutCubic(clamp((hold - 0.1) / 0.5));
  const activeX = x0 + gap * (idx + 0.5);
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewport.viewBox} width="100%" height="100%"
      className={className} fontFamily="Arial, sans-serif" fill={c.inkPrimary}>
      <rect width="100%" height="100%" fill={c.bg} />
      <g transform={`scale(${scale})`} opacity={easeOutCubic(enter) * (1 - exitEase)}>
        <rect x={x0} y={y0} width={width} height={barH} rx={22} fill={c.surface} stroke={c.stroke} strokeWidth={2} />
        {sections.map((section, i) => {
          const rise = easeOutCubic(clamp(enter * 2 - i / Math.max(1, n - 1)));
          const cx = x0 + gap * (i + 0.5);
          const isActive = i === idx;
          return (
            <g key={i} opacity={rise}>
              <text x={cx} y={y0 + barH / 2 + 26 * (1 - rise)} textAnchor="middle" dominantBaseline="middle"
                fontSize={fit(section, gap - 28, 32)} fontWeight={isActive ? 800 : 500}
                fill={isActive ? c.inkPrimary : c.inkSecondary}>{section}</text>
            </g>
          );
        })}
        <rect x={activeX - gap * 0.32} y={y0 + barH - 18} width={gap * 0.64} height={6} rx={3} fill={c.accent}
          opacity={slide} />
      </g>
    </svg>
  );
}

export default Preview;
