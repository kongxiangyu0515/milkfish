import React from "react";
import { clamp, easeInCubic, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { fit } from "../../talking-head/type-layout";
import type { Params } from "./schema";

export function Preview({ timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const viewport = getViewport(aspectRatio);
  const scale = Math.min(viewport.width, viewport.height) / 720;
  const w = viewport.width / scale;
  const h = viewport.height / scale;
  const c = palette.tokens;
  const { enterProgress: enter, exitProgress: exit } = resolvePhaseProgress(timeMs, durationMs, timing);
  const exitEase = easeInCubic(exit);
  const { root, children } = params;
  const n = children.length;
  const nodeW = Math.min(180, (w - 80) / n - 20);
  const rootY = 150;
  const childY = 470;
  const centerX = w / 2;
  const rootIn = easeOutCubic(clamp(enter * 1.6));
  const positions = children.map((_, i) => {
    const span = Math.min(760, w * 0.84);
    const left = centerX - span / 2;
    const gap = span / Math.max(1, n);
    return left + gap * (i + 0.5);
  });
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewport.viewBox} width="100%" height="100%"
      className={className} fontFamily="Arial, sans-serif" fill={c.inkPrimary}>
      <rect width="100%" height="100%" fill={c.bg} />
      <g transform={`scale(${scale})`} opacity={1 - exitEase}>
        <g transform={`translate(${centerX} ${rootY + 30 * (1 - rootIn)})`}>
          <rect x={-110} y={-40} width={220} height={80} rx={20} fill={c.surface} stroke={c.accent} strokeWidth={3} />
          <text y={10} textAnchor="middle" fontSize={fit(root, 200, 34)} fontWeight={800}>{root}</text>
        </g>
        {children.map((child, i) => {
          const cx = positions[i]!;
          const pop = easeOutCubic(clamp(enter * 2.2 - 0.4 - i / Math.max(1, n - 1)));
          const collapse = 1 - exitEase;
          const x = centerX + (cx - centerX) * (0.4 + 0.6 * pop) * collapse;
          const y = rootY + 40 + (childY - rootY - 40) * pop;
          return (
            <g key={i}>
              <path d={`M${centerX} ${rootY + 40} L${x} ${y - 40}`} stroke={c.stroke} strokeWidth={3}
                opacity={pop * collapse} />
              <g transform={`translate(${x} ${y})`} opacity={pop * collapse}>
                <rect x={-nodeW / 2} y={-40} width={nodeW} height={80} rx={18} fill={c.surfaceAlt} stroke={c.stroke} strokeWidth={2} />
                <text y={10} textAnchor="middle" fontSize={fit(child, nodeW - 20, 28)} fontWeight={600}>{child}</text>
              </g>
            </g>
          );
        })}
      </g>
    </svg>
  );
}

export default Preview;
