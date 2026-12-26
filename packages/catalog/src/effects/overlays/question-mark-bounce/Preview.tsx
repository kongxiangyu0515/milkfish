import React from "react";
import { easeInCubic, easeOutBack, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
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
  const { mark } = input.success ? input.data : defaultParams;
  const hold = phase.holdProgress;
  const wobble = Math.sin(hold * Math.PI * 6) * (1 - hold) * 8;
  const s = (0.4 + 0.6 * enter) * (1 - 0.12 * exit);
  const float = Math.sin(hold * Math.PI * 2) * 10;
  const size = Math.min(W * 0.6, 520);
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} className={className} fontFamily="Arial, sans-serif">
      <rect width={W} height={H} fill={c.bg} />
      <g transform={`scale(${scale})`}>
        <circle cx={W / 2} cy={H / 2} r={size * 0.55} fill={c.accentSoft} opacity={0.5 * opacity} />
        <g transform={`translate(${W / 2} ${H / 2 + float}) scale(${s}) rotate(${wobble})`} opacity={opacity}>
          <text x={0} y={0} textAnchor="middle" dominantBaseline="central" fontSize={size} fontWeight={900}
            fill={c.accent}>{mark}</text>
          {mark === "?" ? (
            <>
              <path d={`M${-size * 0.2} ${size * 0.34} q ${size * 0.1} ${size * 0.12} ${size * 0.4} 0`}
                fill="none" stroke={c.inkSecondary} strokeWidth={8} strokeLinecap="round" />
              <circle cx={-size * 0.42} cy={-size * 0.28} r={16} fill={c.highlight} />
              <circle cx={size * 0.38} cy={-size * 0.34} r={9} fill={c.accentSoft} stroke={c.accent} strokeWidth={3} />
            </>
          ) : (
            <>
              <g stroke={c.inkSecondary} strokeWidth={Math.max(6, size * 0.018)} strokeLinecap="round">
                <line x1={-size * 0.24} y1={size * 0.34} x2={-size * 0.36} y2={size * 0.42} />
                <line x1={0} y1={size * 0.38} x2={0} y2={size * 0.47} />
                <line x1={size * 0.24} y1={size * 0.34} x2={size * 0.36} y2={size * 0.42} />
              </g>
              <circle cx={-size * 0.4} cy={-size * 0.3} r={16} fill={c.highlight} />
              <circle cx={size * 0.36} cy={-size * 0.36} r={10} fill={c.accentSoft} stroke={c.accent} strokeWidth={3} />
            </>
          )}
        </g>
      </g>
    </svg>
  );
}

export default Preview;
