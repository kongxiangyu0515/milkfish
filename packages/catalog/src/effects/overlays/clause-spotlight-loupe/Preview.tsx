import React from "react";
import { resolvePhaseProgress, easeOutCubic, easeInCubic, clamp } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { paramsSchema, type Params } from "./schema";

export function Preview({ timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const { width: w, height: h, viewBox } = getViewport(aspectRatio);
  const c = palette.tokens;
  const { enterProgress: enter, holdProgress: hold, exitProgress: exit } = resolvePhaseProgress(timeMs, durationMs, timing);
  const parsed = paramsSchema.safeParse(params);
  if (!parsed.success) return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}>
      <rect width={w} height={h} fill={c.bg} />
      <text x={w / 2} y={h / 2} textAnchor="middle" fontSize={32} fill={c.inkPrimary}>No data</text>
    </svg>
  );
  const { docTitle, clause, term, note } = parsed.data;
  const pageX = w * 0.06;
  const pageY = h * 0.06;
  const pageW = w * 0.88;
  const pageH = h * 0.88;
  const clauseX = pageX + pageW * 0.08;
  const clauseY = pageY + pageH * 0.34;
  const clauseW = pageW * 0.84;
  const clauseH = pageH * 0.16;
  const loupeR = Math.min(w, h) * 0.16;
  const loupeX = pageX + pageW * 0.7;
  const loupeY = clauseY + clauseH / 2;
  const swing = easeOutCubic(enter);
  const handleAngle = -45 + swing * 45;
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fill={c.inkPrimary} fontWeight={600}>
      <rect width={w} height={h} fill={c.bg} />
      <g opacity={1 - easeInCubic(exit)}>
        <rect x={pageX} y={pageY} width={pageW} height={pageH} rx={10} fill={c.surface} stroke={c.stroke} strokeWidth={2} />
        <text x={pageX + pageW / 2} y={pageY + pageH * 0.1} textAnchor="middle" fontSize={Math.min(30, pageW * 0.5 / Math.max(1, docTitle.length))}>{docTitle}</text>
        {[0, 1, 2].map(i => (
          <rect key={i} x={pageX + pageW * 0.08} y={pageY + pageH * (0.2 + i * 0.06)} width={pageW * 0.84 * (1 - i * 0.15)} height={7} rx={3.5} fill={c.surfaceAlt} />
        ))}
        <g opacity={clamp(enter * 2)}>
          <rect x={clauseX} y={clauseY} width={clauseW} height={clauseH} rx={8} fill="none" stroke={c.danger} strokeWidth={4} />
          <text x={clauseX} y={clauseY + clauseH * 0.4} fontSize={Math.min(26, clauseW / Math.max(1, clause.length))} fill={c.inkSecondary}>{clause}</text>
          <text x={clauseX} y={clauseY + clauseH * 0.78} fontSize={Math.min(24, clauseW / Math.max(1, note.length))} fill={c.danger} fontWeight={700}>{note}</text>
        </g>
        <g transform={`translate(${loupeX} ${loupeY}) rotate(${handleAngle})`} opacity={clamp(enter * 1.5)}>
          <line x1={0} y1={0} x2={loupeR * 1.2} y2={-loupeR * 1.2} stroke={c.inkPrimary} strokeWidth={12} strokeLinecap="round" />
          <circle r={loupeR} fill={c.surface} stroke={c.inkPrimary} strokeWidth={8} />
          <text textAnchor="middle" y={8} fontSize={Math.min(30, loupeR * 0.6 / Math.max(1, term.length))} fontWeight={800}>{term}</text>
        </g>
      </g>
    </svg>
  );
}

export default Preview;
