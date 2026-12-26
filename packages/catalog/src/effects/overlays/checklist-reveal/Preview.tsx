import React from "react";
import { clamp, easeInCubic, easeOutCubic, resolvePhaseProgress, easeInOutCubic } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { fit } from "../../talking-head/type-layout";
import type { Params } from "./schema";

export function Preview({ timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const viewport = getViewport(aspectRatio);
  const scale = Math.min(viewport.width, viewport.height) / 720;
  const w = viewport.width / scale;
  const h = viewport.height / scale;
  const c = palette.tokens;
  const phase = resolvePhaseProgress(timeMs, durationMs, timing);
  const enter = phase.enterProgress;
  const exit = easeInCubic(phase.exitProgress);
  const { items, title, checkedCount } = params;
  const count = Math.min(checkedCount, items.length);
  const width = Math.min(860, w * 0.86);
  const height = 136 + items.length * 94;
  const progress = phase.holdProgress * count;
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewport.viewBox} width="100%" height="100%"
      className={className} fontFamily="Arial, sans-serif" fill={c.inkPrimary}>
      <rect width="100%" height="100%" fill={c.bg} />
      <g transform={`scale(${scale})`}>
        <g transform={`translate(${(w - width) / 2} ${(h - height) / 2 + 32 * exit})`}
          opacity={easeOutCubic(enter) * (1 - exit)}>
          <rect width={width} height={height} rx={28} fill={c.surface} stroke={c.stroke} strokeWidth={2} />
          <rect x={32} y={36} width={7} height={44} rx={3} fill={c.accent} />
          <text x={58} y={73} fontSize={fit(title, width - 200, 44)} fontWeight={800}>{title}</text>
          <text x={width - 36} y={68} textAnchor="end" fontFamily="monospace" fontSize={26}
            fill={c.inkSecondary}>{Math.min(count, Math.floor(progress + 0.35))} / {items.length}</text>
          {items.map((item, i) => {
            const rise = easeOutCubic(clamp(enter * 2 - i / (items.length - 1)));
            const check = i < count ? easeInOutCubic(clamp((progress - i) / 0.65)) : 0;
            return (
              <g key={i} transform={`translate(30 ${108 + i * 94 + 26 * (1 - rise)})`} opacity={rise}>
                <rect width={width - 60} height={80} rx={16} fill={c.surfaceAlt} />
                <rect x={22} y={20} width={40} height={40} rx={10} fill={c.success} fillOpacity={check * 0.15}
                  stroke={check ? c.success : c.inkMuted} strokeWidth={3} />
                <path d="M30 40l9 9 15 -19" stroke={c.success} strokeWidth={5} strokeLinecap="round"
                  strokeLinejoin="round" fill="none" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - check} opacity={check} />
                <text x={86} y={51} fontSize={fit(item, width - 170, 32)} fontWeight={600}>{item}</text>
              </g>
            );
          })}
        </g>
      </g>
    </svg>
  );
}

export default Preview;
