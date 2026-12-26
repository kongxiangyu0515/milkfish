import React from "react";
import { easeInCubic, easeOutBack, lerp, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { em, fit } from "../../talking-head/type-layout";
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
  const { againstLabel, forLabel } = input.success ? input.data : defaultParams;
  const pillH = 84;
  const maxPillW = Math.max(120, W * 0.53 - 132);
  const maxTextW = maxPillW - 64;
  const leftSize = fit(againstLabel, maxTextW, 40);
  const rightSize = fit(forLabel, maxTextW, 40);
  const lw = em(againstLabel) * leftSize + 64;
  const rw = em(forLabel) * rightSize + 64;
  const Lc = W * 0.235;
  const Rc = W * 0.765;
  const leftX = lerp(-lw, Lc, enter) - exit * 70;
  const rightX = lerp(W + rw, Rc, enter) + exit * 70;
  const vs = easeOutBack(Math.max(0, Math.min(1, (phase.holdProgress - 0.15) / 0.6)));
  const vsR = Math.min(54, W * 0.085);
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} className={className} fontFamily="Arial, sans-serif">
      <rect width={W} height={H} fill={c.bg} />
      <g transform={`scale(${scale})`}>
        <g transform={`translate(${leftX} ${H / 2})`} opacity={opacity}>
          <rect x={-lw / 2} y={-pillH / 2} width={lw} height={pillH} rx={pillH / 2} fill={c.danger} />
          <text x={0} y={0} textAnchor="middle" dominantBaseline="central" fontSize={leftSize} fontWeight={700}
            fill={c.surface}>{againstLabel}</text>
        </g>
        <g transform={`translate(${rightX} ${H / 2})`} opacity={opacity}>
          <rect x={-rw / 2} y={-pillH / 2} width={rw} height={pillH} rx={pillH / 2} fill={c.accent} />
          <text x={0} y={0} textAnchor="middle" dominantBaseline="central" fontSize={rightSize} fontWeight={700}
            fill={c.surface}>{forLabel}</text>
        </g>
        <g transform={`translate(${W / 2} ${H / 2}) scale(${vs})`} opacity={opacity}>
          <circle r={vsR + 6} fill={c.surfaceAlt} />
          <circle r={vsR} fill={c.surface} stroke={c.inkMuted} strokeWidth={5} />
          <text x={0} y={1} textAnchor="middle" dominantBaseline="central" fontSize={vsR * 0.66}
            fontWeight={900} fill={c.inkPrimary}>VS</text>
        </g>
      </g>
    </svg>
  );
}

export default Preview;
