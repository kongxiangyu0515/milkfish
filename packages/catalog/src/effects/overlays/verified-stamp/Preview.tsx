import React from "react";
import { clamp, easeInCubic, easeOutBack, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { fit } from "../../talking-head/type-layout";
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
  const { label } = input.success ? input.data : defaultParams;
  const hold = phase.holdProgress;
  const s = (1.7 - 0.7 * enter) * (1 - 0.08 * exit);
  const rot = (1 - enter) * 8;
  const check = easeOutCubic(clamp((hold - 0.18) / 0.42));
  const size = Math.min(W * 0.52, 500);
  const r = size / 2;
  const fontSize = fit(label, size - 150, 74);
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} className={className} fontFamily="Arial, sans-serif">
      <rect width={W} height={H} fill={c.bg} />
      <g transform={`scale(${scale})`}>
        <g transform={`translate(${W / 2} ${H / 2}) scale(${s}) rotate(${rot})`} opacity={opacity}>
          <circle r={r} fill={c.success} opacity={0.1} />
          <circle r={r - 16} fill="none" stroke={c.success} strokeWidth={14} />
          <circle r={r - 40} fill="none" stroke={c.success} strokeWidth={5} strokeDasharray="4 14" />
          <text y={-r * 0.2 + fontSize * 0.36} textAnchor="middle" fontSize={fontSize}
            fontWeight={900} fill={c.success} letterSpacing={4}>{label}</text>
          {check > 0 && (
            <g transform={`translate(${-r * 0.32} ${r * 0.34})`} fill="none" stroke={c.success}
              strokeWidth={Math.max(12, r * 0.075)} strokeLinecap="round" strokeLinejoin="round">
              <path d={`M0 0 l${r * 0.2} ${r * 0.14} l${r * 0.48} -${r * 0.3}`}
                strokeDasharray="240" strokeDashoffset={240 * (1 - check)} />
            </g>
          )}
        </g>
      </g>
    </svg>
  );
}

export default Preview;
