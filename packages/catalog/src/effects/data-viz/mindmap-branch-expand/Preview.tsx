import React from "react";
import { resolvePhaseProgress, easeOutCubic, easeInCubic, staggerProgress, clamp } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { paramsSchema, type Params } from "./schema";

const RAD = Math.PI / 180;

export function Preview({ timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const { width: w, height: h, viewBox } = getViewport(aspectRatio);
  const c = palette.tokens;
  const { enterProgress: enter, exitProgress: exit } = resolvePhaseProgress(timeMs, durationMs, timing);
  const parsed = paramsSchema.safeParse(params);
  if (!parsed.success) return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}>
      <rect width={w} height={h} fill={c.bg} />
      <text x={w / 2} y={h / 2} textAnchor="middle" fontSize={32} fill={c.inkPrimary}>No data</text>
    </svg>
  );
  const { title, branches } = parsed.data;
  const n = branches.length;
  const cx = w / 2;
  const cy = h / 2;
  const hubR = Math.min(w, h) * 0.09;
  const radius = Math.min(w, h) * 0.34;
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fill={c.inkPrimary} fontWeight={600}>
      <rect width={w} height={h} fill={c.bg} />
      <g opacity={1 - easeInCubic(exit)}>
        {branches.map((branch, i) => {
          const p = easeOutCubic(staggerProgress(enter, i, n, 0.5));
          const angle = -90 + i * 360 / n;
          const ex = cx + radius * Math.cos(angle * RAD);
          const ey = cy + radius * Math.sin(angle * RAD);
          const bubbleW = Math.min(w * 0.26, Math.max(90, branch.length * 18));
          return (
            <g key={i}>
              <line x1={cx + hubR * Math.cos(angle * RAD)} y1={cy + hubR * Math.sin(angle * RAD)} x2={ex} y2={ey}
                stroke={c.accent} strokeWidth={4} strokeLinecap="round" opacity={p} />
              <g transform={`translate(${ex} ${ey})`} opacity={clamp(p)}>
                <rect x={-bubbleW / 2} y={-22} width={bubbleW} height={44} rx={22} fill={c.surface} stroke={c.accent} strokeWidth={2} />
                <text textAnchor="middle" y={7} fontSize={Math.min(22, bubbleW * 0.9 / Math.max(1, branch.length))}>{branch}</text>
              </g>
            </g>
          );
        })}
        <circle cx={cx} cy={cy} r={hubR} fill={c.accent} opacity={easeOutCubic(enter)} />
        <text x={cx} y={cy + 8} textAnchor="middle" fontSize={Math.min(26, hubR * 1.4 / Math.max(1, title.length))} fill={c.surface} fontWeight={800}>{title}</text>
      </g>
    </svg>
  );
}

export default Preview;
