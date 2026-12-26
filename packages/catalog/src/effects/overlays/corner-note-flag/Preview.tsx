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
  const { tag, note } = parsed.data;
  const pageX = w * 0.06;
  const pageY = h * 0.1;
  const pageW = w * 0.88;
  const pageH = h * 0.8;
  const fold = 80 * easeOutCubic(enter);
  const cornerX = pageX + pageW;
  const cornerY = pageY;
  const noteX = pageX + pageW * 0.12;
  const noteY = pageY + pageH * 0.62;
  const noteW = pageW * 0.72;
  const line = clamp(hold / 0.5);
  const leaderEnd = { x: noteX + noteW * 0.3, y: noteY - 18 };
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fill={c.inkPrimary} fontWeight={600}>
      <rect width={w} height={h} fill={c.bg} />
      <g opacity={1 - easeInCubic(exit)}>
        <rect x={pageX} y={pageY} width={pageW} height={pageH} rx={10} fill={c.surface} stroke={c.stroke} strokeWidth={2} />
        {[0, 1, 2, 3, 4, 5, 6].map(i => (
          <rect key={i} x={pageX + pageW * 0.08} y={pageY + pageH * (0.14 + i * 0.11)} width={pageW * 0.84 * (i % 3 === 0 ? 1 : 0.72)} height={9} rx={4.5} fill={c.surfaceAlt} />
        ))}
        <path d={`M${cornerX - fold} ${cornerY}h${fold}l${-fold} ${fold}Z`} fill={c.surfaceAlt} stroke={c.stroke} strokeWidth={2} />
        <path d={`M${cornerX - fold} ${cornerY}h${fold}l${-fold} ${fold}Z`} fill={c.accentSoft} fillOpacity={0.6} />
        <text x={cornerX - fold / 2} y={cornerY + fold / 2 + 6} textAnchor="middle" fontSize={Math.min(18, fold / Math.max(1, tag.length))} fill={c.inkSecondary}>{tag}</text>
        <path d={`M${cornerX - fold / 2} ${cornerY + fold / 2} Q${cornerX - fold} ${pageY + pageH * 0.4} ${leaderEnd.x} ${leaderEnd.y}`}
          fill="none" stroke={c.accent} strokeWidth={3} strokeDasharray="8 6" opacity={line} />
        <g opacity={clamp(enter * 2)}>
          <rect x={noteX} y={noteY} width={noteW} height={h * 0.16} rx={12} fill={c.accentSoft} stroke={c.accent} strokeWidth={2} />
          <text x={noteX + 20} y={noteY + 20} fontSize={20} fill={c.accent} fontWeight={700}>{tag}</text>
          <text x={noteX + 20} y={noteY + h * 0.1} fontSize={Math.min(26, noteW * 0.9 / Math.max(1, note.length))}>{note}</text>
        </g>
      </g>
    </svg>
  );
}

export default Preview;
