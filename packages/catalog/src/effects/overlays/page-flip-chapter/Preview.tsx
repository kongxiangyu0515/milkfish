import React from "react";
import { clamp, easeInCubic, easeOutBack, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { fit, wrap } from "../../talking-head/type-layout";
import { paramsSchema, defaultParams, type Params } from "./schema";

export function Preview({ locale, timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const { width, height, viewBox } = getViewport(aspectRatio);
  const scale = Math.min(width, height) / 1000;
  const W = width / scale, H = height / scale;
  const c = palette.tokens;
  const phase = resolvePhaseProgress(timeMs, durationMs, timing);
  const enter = easeOutCubic(phase.enterProgress);
  const exit = easeInCubic(phase.exitProgress);
  const opacity = phase.enterProgress * (1 - exit);
  const input = paramsSchema.safeParse(params);
  const { chapterNumber, title } = input.success ? input.data : defaultParams;
  const cardW = Math.min(W * 0.62, 640);
  const cardH = Math.min(H * 0.62, 460);
  const rise = (1 - enter) * 70;
  const fold = Math.min(cardW, cardH) * 0.5 * easeOutBack(clamp((phase.holdProgress - 0.08) / 0.6));
  const inner = cardW - 96;
  const singleSize = fit(title, inner, 68);
  const single = singleSize >= 40;
  const titleSize = single ? singleSize : 30;
  let lines = single ? [title] : wrap(title, inner / titleSize);
  let size = titleSize;
  if (!single) {
    for (const candidate of [60, 52, 46, 40, 36, 32, 30, 28]) {
      const next = wrap(title, inner / candidate);
      if (next.length <= 2) {
        size = candidate;
        lines = next;
        break;
      }
    }
    if (lines.length > 2) lines = lines.slice(0, 2);
  }
  const lineH = Math.round(size * 1.18);
  const baseline = cardH / 2 - 40 - (lines.length - 1) * lineH;
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} className={className} fontFamily="Arial, sans-serif">
      <rect width={W} height={H} fill={c.bg} />
      <g transform={`scale(${scale})`}>
        <g transform={`translate(${W / 2} ${H / 2 + rise})`} opacity={opacity}>
          <rect x={-cardW / 2 + 10} y={-cardH / 2 + 12} width={cardW} height={cardH} rx={14} fill={c.inkMuted} opacity={0.22} />
          <rect x={-cardW / 2} y={-cardH / 2} width={cardW} height={cardH} rx={14} fill={c.surface} stroke={c.stroke} strokeWidth={3} />
          <rect x={-cardW / 2} y={-cardH / 2} width={20} height={cardH} rx={4} fill={c.accent} />
          <text x={cardW / 2 - 40} y={-cardH / 2 + 56} textAnchor="end" fontSize={40} fontWeight={900} fill={c.inkMuted}>
            {String(chapterNumber).padStart(2, "0")}
          </text>
          <text x={-cardW / 2 + 48} y={-cardH / 2 + 82} fontSize={40} fontWeight={700} fill={c.accent}>{locale === "en" ? "Ch. " : "第"} {chapterNumber} {locale === "en" ? " " : "章"}</text>
          {[0, 1, 2].map(i => (
            <rect key={i} x={-cardW / 2 + 48} y={-cardH / 2 + 118 + i * 34} width={(cardW - 150) * (i === 2 ? 0.62 : 1)}
              height={12} rx={6} fill={c.surfaceAlt} />
          ))}
          <line x1={-cardW / 2 + 48} y1={cardH / 2 - 112} x2={cardW / 2 - 56} y2={cardH / 2 - 112}
            stroke={c.stroke} strokeWidth={2} strokeDasharray="8 8" />
          <text x={-cardW / 2 + 48} y={baseline} fontSize={size} fontWeight={900} fill={c.inkPrimary}>
            {lines.map((line, i) => (
              <tspan key={i} x={-cardW / 2 + 48} dy={i === 0 ? 0 : lineH}>{line}</tspan>
            ))}
          </text>
          {fold > 0 && (
            <>
              <path d={`M${cardW / 2 - fold} ${-cardH / 2} L${cardW / 2} ${-cardH / 2 + fold} L${cardW / 2} ${-cardH / 2} Z`}
                fill={c.surfaceAlt} />
              <path d={`M${cardW / 2 - fold} ${-cardH / 2} L${cardW / 2} ${-cardH / 2 + fold} L${cardW / 2} ${-cardH / 2} Z`}
                fill={c.accentSoft} stroke={c.accent} strokeWidth={3} />
            </>
          )}
        </g>
      </g>
    </svg>
  );
}

export default Preview;
