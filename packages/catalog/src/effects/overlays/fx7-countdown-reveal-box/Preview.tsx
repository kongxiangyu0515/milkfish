import React from "react";
import { clamp, easeInCubic, easeOutBack, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { fit } from "../../../core/type-layout";
import type { Params } from "./schema";

export function Preview({ timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const { width: w, height: h, viewBox } = getViewport(aspectRatio);
  const c = palette.tokens;
  const { enterProgress, holdProgress, exitProgress } = resolvePhaseProgress(timeMs, durationMs, timing);
  const enter = easeOutCubic(enterProgress);
  const exit = easeInCubic(exitProgress);
  const { title, from, result } = params;

  const steps = from + 1;
  const idx = Math.min(Math.floor(clamp(holdProgress) * steps), steps - 1);
  const revealed = idx === from;
  const number = from - idx;
  const local = clamp(holdProgress * steps - idx);
  const pop = easeOutBack(clamp(local / 0.6));

  const boxW = Math.min(w * 0.56, 640);
  const boxH = h * 0.34;
  const bx = (w - boxW) / 2;
  const by = h * 0.34;

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%"
      className={className} fontFamily="Arial, sans-serif" fill={c.inkPrimary} fontWeight={700}>
      <rect width={w} height={h} fill={c.bg} />
      <g opacity={enter * (1 - exit)}>
        <text x={w / 2} y={h * 0.16} textAnchor="middle" fontSize={fit(title, w * 0.7, 44)}>{title}</text>

        <rect x={bx} y={by} width={boxW} height={boxH} rx={26} fill={c.surface} stroke={c.stroke} strokeWidth={2} />

        {revealed ? (
          <g transform={`translate(${w / 2} ${by + boxH / 2}) scale(${0.7 + 0.3 * pop})`} textAnchor="middle">
            <rect x={-boxW / 2 + 20} y={-52} width={boxW - 40} height={104} rx={20} fill={c.accentSoft} />
            <text fontSize={fit(result, boxW - 80, 56)} fill={c.inkPrimary}>{result}</text>
          </g>
        ) : (
          <g transform={`translate(${w / 2} ${by + boxH / 2}) scale(${0.6 + 0.4 * pop})`} textAnchor="middle">
            <circle r={70} fill={c.accentSoft} opacity={pop} />
            <text fontSize={120} fill={c.accent} opacity={pop}>{number}</text>
          </g>
        )}
      </g>
    </svg>
  );
}

export default Preview;
