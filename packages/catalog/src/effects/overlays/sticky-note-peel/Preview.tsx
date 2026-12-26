import React from "react";
import { easeInCubic, easeOutBack, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { em, fit, wrap } from "../../talking-head/type-layout";
import { paramsSchema, defaultParams, type Params } from "./schema";

export function Preview({ timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const { width, height, viewBox } = getViewport(aspectRatio);
  const scale = Math.min(width, height) / 1000;
  const W = width / scale, H = height / scale;
  const c = palette.tokens;
  const phase = resolvePhaseProgress(timeMs, durationMs, timing);
  const enter = easeOutBack(phase.enterProgress);
  const exit = easeInCubic(phase.exitProgress);
  const opacity = phase.enterProgress * (1 - exit);
  const input = paramsSchema.safeParse(params);
  const { note, tag } = input.success ? input.data : defaultParams;
  const cardW = Math.min(W * 0.62, 620);
  const cardH = Math.min(H * 0.5, 380);
  const drop = (1 - enter) * -96;
  const tilt = (1 - enter) * -16 + exit * 18;
  const s = 0.8 + 0.2 * enter;
  const fold = 44 + 58 * exit;
  const inner = cardW - 104;
  let fontSize = Math.min(42, inner / Math.max(1, em(note) * 1.04));
  let lines = wrap(note, inner / fontSize);
  if (fontSize < 30) {
    fontSize = 34;
    lines = wrap(note, inner / fontSize);
    while (lines.length > 4 && fontSize > 22) {
      fontSize -= 2;
      lines = wrap(note, inner / fontSize);
    }
    if (lines.length > 4) lines = lines.slice(0, 4);
  }
  const lineH = Math.round(fontSize * 1.26);
  const maxTagW = Math.min(cardW - 60, 420);
  const tagSize = fit(tag, maxTagW - 56, 34);
  const tagW = em(tag) * tagSize + 56;
  const tagH = tagSize + 16;
  const tagX = -cardW / 2 + 30;
  const tagY = -cardH / 2 + 28;
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} className={className} fontFamily="Arial, sans-serif">
      <rect width={W} height={H} fill={c.bg} />
      <g transform={`scale(${scale})`}>
        <g transform={`translate(${W / 2 + exit * 60} ${H / 2 - exit * 80}) rotate(${tilt}) scale(${s})`} opacity={opacity}>
          <g transform={`translate(0 ${drop})`}>
            <rect x={-cardW / 2 + 12} y={-cardH / 2 + 14} width={cardW} height={cardH} rx={18} fill={c.inkMuted} opacity={0.25} />
            <rect x={-cardW / 2} y={-cardH / 2} width={cardW} height={cardH} rx={18} fill={c.highlight} stroke={c.accent} strokeWidth={4} />
            <rect x={-46} y={-cardH / 2 - 14} width={92} height={40} rx={8} fill={c.accentSoft} stroke={c.stroke} strokeWidth={2} />
            <path d={`M${cardW / 2 - fold} ${-cardH / 2} L${cardW / 2} ${-cardH / 2 + fold} L${cardW / 2} ${-cardH / 2} Z`}
              fill={c.surface} stroke={c.accent} strokeWidth={3} />
            <rect x={tagX} y={tagY} width={tagW} height={tagH} rx={tagH / 2} fill={c.accent} />
            <text x={tagX + tagW / 2} y={tagY + tagH / 2} textAnchor="middle" dominantBaseline="central"
              fontSize={tagSize} fontWeight={700} fill={c.surface}>{tag}</text>
            <text x={0} y={-cardH / 2 + 158} textAnchor="middle" fontSize={fontSize} fontWeight={700} fill={c.inkPrimary}>
              {lines.map((line, i) => (
                <tspan key={i} x={0} dy={i === 0 ? 0 : lineH}>{line}</tspan>
              ))}
            </text>
          </g>
        </g>
      </g>
    </svg>
  );
}

export default Preview;
