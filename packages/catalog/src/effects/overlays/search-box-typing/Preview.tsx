import React from "react";
import { clamp, easeInCubic, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { em, fit } from "../../talking-head/type-layout";
import { paramsSchema, defaultParams, type Params } from "./schema";

export function Preview({ timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const { width, height, viewBox } = getViewport(aspectRatio);
  const scale = Math.min(width, height) / 1000;
  const W = width / scale, H = height / scale;
  const c = palette.tokens;
  const phase = resolvePhaseProgress(timeMs, durationMs, timing);
  const enter = easeOutCubic(phase.enterProgress);
  const exit = easeInCubic(phase.exitProgress);
  const opacity = enter * (1 - exit);
  const input = paramsSchema.safeParse(params);
  const { query } = input.success ? input.data : defaultParams;
  const chars = Array.from(query);
  const hold = phase.holdProgress;
  const typePace = 1 / (chars.length + 1);
  const doneAt = 1 - typePace * 0.5;
  const typed = clamp((hold - typePace * 0.5) / (chars.length * typePace));
  const typedCount = Math.floor(typed * chars.length);
  const done = typed >= 1;
  const pulse = done ? 1 - easeOutCubic(clamp((hold - doneAt) / (typePace * 0.5))) : 0;
  const boxW = Math.min(W * 0.9, 660);
  const boxH = 104;
  const fontSize = fit(query, boxW - 196, 40);
  const shown = chars.slice(0, typedCount).join("");
  const cursorX = 104 + em(shown) * fontSize + 4;
  const pop = 0.95 + 0.05 * enter;
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} className={className} fontFamily="Arial, sans-serif">
      <rect width={W} height={H} fill={c.bg} />
      <g transform={`scale(${scale})`}>
        <g transform={`translate(${W / 2} ${H * 0.5}) scale(${pop}) translate(${-W / 2} ${-H * 0.5})`} opacity={opacity}>
          <g transform={`translate(${(W - boxW) / 2} ${H * 0.5 - boxH / 2})`}>
            <rect x={-4 - 2 * pulse} y={-4 - 2 * pulse} width={boxW + 8 + 4 * pulse} height={boxH + 8 + 4 * pulse}
              rx={30 + 3 * pulse} fill={c.surface} stroke={done ? c.accent : c.stroke} strokeWidth={3 + 2 * pulse} />
            <g fill="none" stroke={c.inkSecondary} strokeWidth={6} strokeLinecap="round">
              <circle cx={48} cy={50} r={21} />
              <line x1={63} y1={64} x2={86} y2={86} />
            </g>
            <text x={104} y={52} dominantBaseline="central" fontSize={fontSize} fontWeight={600} fill={c.inkPrimary}>
              {shown}
            </text>
            {!done && <line x1={cursorX} y1={32} x2={cursorX} y2={72} stroke={c.accent} strokeWidth={4} opacity={0.9} />}
            {done && (
              <g transform={`translate(${boxW - 55} ${boxH / 2})`}>
                <circle r={24 + 3 * pulse} fill={c.accent} opacity={0.22 + 0.2 * pulse} />
                <circle r={20} fill={c.accent} />
                <text y={1} textAnchor="middle" dominantBaseline="central" fontSize={27} fill={c.surface}>↵</text>
              </g>
            )}
          </g>
        </g>
      </g>
    </svg>
  );
}

export default Preview;
