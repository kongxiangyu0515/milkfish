import React from "react";
import { resolvePhaseProgress, easeOutCubic, easeInCubic, clamp } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { paramsSchema, type Params } from "./schema";

export function Preview({ timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const { width: w, height: h, viewBox, isPortrait: tall } = getViewport(aspectRatio);
  const c = palette.tokens;
  const { enterProgress: enter, holdProgress: hold, exitProgress: exit } = resolvePhaseProgress(timeMs, durationMs, timing);
  const parsed = paramsSchema.safeParse(params);
  if (!parsed.success) return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}>
      <rect width={w} height={h} fill={c.bg} />
      <text x={w / 2} y={h / 2} textAnchor="middle" fontSize={32} fill={c.inkPrimary}>No data</text>
    </svg>
  );
  const { title, nodes } = parsed.data;
  const n = nodes.length;
  const spine = easeOutCubic(enter);
  const lit = clamp(hold / 0.85);
  const active = Math.floor(lit * n);
  const x0 = w * 0.12;
  const x1 = w * 0.88;
  const y = h * (tall ? 0.34 : 0.46);
  const pos = (i: number) => x0 + (x1 - x0) * (n === 1 ? 0.5 : i / (n - 1));
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fill={c.inkPrimary} fontWeight={600}>
      <rect width={w} height={h} fill={c.bg} />
      <g opacity={1 - easeInCubic(exit)}>
        <text x={w / 2} y={h * 0.14} textAnchor="middle" fontSize={Math.min(44, w * 0.8 / Math.max(1, title.length))}>{title}</text>
        <line x1={x0} y1={y} x2={x1} y2={y} stroke={c.stroke} strokeWidth={8} strokeLinecap="round" />
        <line x1={x0} y1={y} x2={x0 + (x1 - x0) * spine} y2={y} stroke={c.accent} strokeWidth={8} strokeLinecap="round" />
        {nodes.map((node, i) => {
          const isLit = i < active || (i === active && lit > 0);
          const x = pos(i);
          const show = clamp(hold * n - i);
          return (
            <g key={i}>
              <circle cx={x} cy={y} r={isLit ? 26 : 18} fill={isLit ? c.accent : c.surface}
                stroke={isLit ? c.accent : c.stroke} strokeWidth={5} />
              {isLit && <text x={x} y={y + 9} textAnchor="middle" fontSize={24} fill={c.surface}>{i + 1}</text>}
              <text x={x} y={y + 70} textAnchor="middle" fontSize={Math.min(24, (x1 - x0) / n / Math.max(1, node.length))}
                fill={isLit ? c.inkPrimary : c.inkMuted} opacity={clamp(show)}>{node}</text>
            </g>
          );
        })}
      </g>
    </svg>
  );
}

export default Preview;
