import React from "react";
import { easeInCubic, easeOutBack, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { fit, wrap } from "../../talking-head/type-layout";
import { paramsSchema, defaultParams, type Params } from "./schema";

export function Preview({ timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const { width, height, viewBox } = getViewport(aspectRatio);
  const scale = Math.min(width, height) / 1000;
  const W = width / scale, H = height / scale;
  const c = palette.tokens;
  const phase = resolvePhaseProgress(timeMs, durationMs, timing);
  const pop = easeOutBack(phase.enterProgress);
  const exit = easeInCubic(phase.exitProgress);
  const opacity = phase.enterProgress * (1 - exit);
  const input = paramsSchema.safeParse(params);
  const { title, body } = input.success ? input.data : defaultParams;
  const cardW = Math.min(W * 0.72, 640);
  const cardH = Math.min(H * 0.46, 290);
  const s = (0.6 + 0.4 * pop) * (1 - 0.3 * exit);
  const lift = (1 - pop) * 26;
  const inner = cardW - 92;
  let bodySize = 28;
  let bodyLines = wrap(body, inner / bodySize);
  while (bodyLines.length > 3 && bodySize > 20) {
    bodySize -= 2;
    bodyLines = wrap(body, inner / bodySize);
  }
  if (bodyLines.length > 3) bodyLines = bodyLines.slice(0, 3);
  const bodyLineH = Math.round(bodySize * 1.35);
  const bodyTop = -cardH / 2 + 150;
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} className={className} fontFamily="Arial, sans-serif">
      <rect width={W} height={H} fill={c.bg} />
      <g transform={`scale(${scale})`}>
        <circle cx={W * 0.4} cy={H * 0.36} r={Math.min(W, H) * 0.3} fill={c.accentSoft} opacity={0.34 * opacity} />
        <circle cx={W * 0.64} cy={H * 0.62} r={Math.min(W, H) * 0.26} fill={c.highlight} opacity={0.3 * opacity} />
        <g transform={`translate(${W / 2} ${H * 0.46 + lift}) scale(${s})`} opacity={opacity}>
          <rect x={-cardW / 2 + 8} y={-cardH / 2 + 14} width={cardW} height={cardH} rx={34} fill={c.inkMuted} opacity={0.18} />
          <rect x={-cardW / 2} y={-cardH / 2} width={cardW} height={cardH} rx={34}
            fill={c.surface} fillOpacity={0.82} stroke={c.stroke} strokeWidth={3} />
          <rect x={-cardW / 2} y={-cardH / 2} width={cardW} height={cardH} rx={34}
            fill={c.highlight} opacity={0.18} />
          <rect x={-cardW / 2} y={-cardH / 2} width={cardW} height={8} rx={4} fill={c.accent} />
          <path d={`M0 ${cardH / 2 - 1} l-34 0 l42 44 l42 -44 l-34 0 Z`} fill={c.surface} stroke={c.stroke} strokeWidth={3} />
          <circle cx={-cardW / 2 + 56} cy={-cardH / 2 + 64} r={20} fill={c.accentSoft} stroke={c.accent} strokeWidth={3} />
          <circle cx={-cardW / 2 + 56} cy={-cardH / 2 + 64} r={7} fill={c.accent} />
          <text x={-cardW / 2 + 90} y={-cardH / 2 + 80} fontSize={fit(title, cardW - 132, 48)} fontWeight={700}
            fill={c.inkPrimary}>{title}</text>
          <text x={-cardW / 2 + 46} y={bodyTop} fontSize={bodySize} fill={c.inkSecondary}>
            {bodyLines.map((line, i) => (
              <tspan key={i} x={-cardW / 2 + 46} dy={i === 0 ? 0 : bodyLineH}>{line}</tspan>
            ))}
          </text>
        </g>
      </g>
    </svg>
  );
}

export default Preview;
