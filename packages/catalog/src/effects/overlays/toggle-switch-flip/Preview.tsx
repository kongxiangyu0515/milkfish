import React from "react";
import { clamp, easeInCubic, easeOutBack, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { fit } from "../../talking-head/type-layout";
import { paramsSchema, defaultParams, type Params } from "./schema";

export function Preview({ locale, timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const { width, height, viewBox } = getViewport(aspectRatio);
  const scale = Math.min(width, height) / 1000;
  const W = width / scale, H = height / scale;
  const c = palette.tokens;
  const phase = resolvePhaseProgress(timeMs, durationMs, timing);
  const enter = easeOutCubic(phase.enterProgress);
  const exit = easeInCubic(phase.exitProgress);
  const opacity = enter * (1 - exit);
  const input = paramsSchema.safeParse(params);
  const { label } = input.success ? input.data : defaultParams;
  const hold = phase.holdProgress;
  const flip = easeOutBack(clamp((hold - 0.15) / 0.55));
  const on = flip >= 0.5;
  const trackW = 220, trackH = 116;
  const knob = 92;
  const x = W / 2 - trackW - 30;
  const y = H / 2 - trackH / 2;
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} className={className} fontFamily="Arial, sans-serif">
      <rect width={W} height={H} fill={c.bg} />
      <g transform={`scale(${scale})`}>
        <g opacity={opacity}>
          <rect x={x} y={y} width={trackW} height={trackH} rx={trackH / 2}
            fill={on ? c.success : c.surfaceAlt} stroke={c.stroke} strokeWidth={3} />
          <circle cx={x + 12 + knob / 2 + flip * (trackW - knob - 24)} cy={y + trackH / 2} r={knob / 2}
            fill={c.surface} stroke={c.accent} strokeWidth={4} />
          <text x={x + trackW + 40} y={y + trackH / 2} dominantBaseline="central"
            fontSize={fit(label, W - x - trackW - 60, 44)} fontWeight={700} fill={c.inkPrimary}>{label}</text>
          <text x={x + trackW + 40} y={y + trackH / 2 + 56} fontSize={30} fill={c.inkSecondary}>
            {on ? (locale === "en" ? "On" : "已开启") : (locale === "en" ? "Off" : "已关闭")}
          </text>
        </g>
      </g>
    </svg>
  );
}

export default Preview;
