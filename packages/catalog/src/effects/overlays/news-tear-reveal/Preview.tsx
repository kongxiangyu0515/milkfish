import React from "react";
import { resolvePhaseProgress, easeOutBack, easeInCubic, clamp } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { paramsSchema, type Params } from "./schema";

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
  const { headline, caption, source } = parsed.data;
  const cardX = w * 0.1;
  const cardY = h * 0.18;
  const cardW = w * 0.8;
  const cardH = h * 0.5;
  const pop = easeOutBack(clamp(enter));
  const drop = (1 - pop) * h * 0.14;
  const teeth = 10;
  const step = cardW / teeth;
  const zig = Array.from({ length: teeth + 1 }, (_, i) => `${cardX + i * step},${cardY + (i % 2 ? 18 : 0)}`).join(" ");
  const body = `M${zig} L${cardX + cardW} ${cardY + cardH} L${cardX} ${cardY + cardH} Z`;
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fill={c.inkPrimary} fontWeight={600}>
      <rect width={w} height={h} fill={c.bg} />
      <g opacity={1 - easeInCubic(exit)}>
        <g transform={`translate(0 ${drop})`}>
          <rect x={cardX + 10} y={cardY + 10} width={cardW} height={cardH} rx={12} fill={c.inkMuted} fillOpacity={0.25} />
          <path d={body} fill={c.surface} stroke={c.stroke} strokeWidth={2} />
          <rect x={cardX + cardW * 0.05} y={cardY + cardH * 0.2} width={cardW * 0.2} height={16} rx={8} fill={c.danger} />
          <text x={cardX + cardW * 0.05} y={cardY + cardH * 0.2 - 8} fontSize={18} fill={c.danger} fontWeight={700}>{source}</text>
          <text x={cardX + cardW * 0.06} y={cardY + cardH * 0.5} fontSize={Math.min(40, cardW * 0.88 / Math.max(1, headline.length))} fontWeight={800}>{headline}</text>
          <rect x={cardX + cardW * 0.06} y={cardY + cardH * 0.66} width={cardW * 0.6} height={10} rx={5} fill={c.surfaceAlt} />
          <rect x={cardX + cardW * 0.06} y={cardY + cardH * 0.78} width={cardW * 0.8} height={10} rx={5} fill={c.surfaceAlt} />
          <rect x={cardX + cardW * 0.06} y={cardY + cardH * 0.9} width={cardW * 0.42} height={10} rx={5} fill={c.surfaceAlt} />
        </g>
        <text x={w / 2} y={cardY + cardH + 52 + drop} textAnchor="middle" fontSize={Math.min(28, w * 0.7 / Math.max(1, caption.length))} fill={c.inkSecondary}>{caption}</text>
      </g>
    </svg>
  );
}

export default Preview;
