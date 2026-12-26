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
  const enter = easeOutCubic(phase.enterProgress);
  const exit = easeInCubic(phase.exitProgress);
  const opacity = enter * (1 - exit);
  const input = paramsSchema.safeParse(params);
  const { messages } = input.success ? input.data : defaultParams;
  const hold = phase.holdProgress;
  const n = messages.length;
  const rowH = Math.min(210, (H * 0.78) / n);
  const startY = H / 2 - ((n - 1) * rowH) / 2;
  const gap = Math.min(220, W * 0.08);
  const bw = Math.min(W * 0.56, 560);
  const bh = Math.min(rowH - 44, 150);
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} className={className} fontFamily="Arial, sans-serif">
      <rect width={W} height={H} fill={c.bg} />
      <g transform={`scale(${scale})`}>
        <g opacity={opacity}>
          {messages.map((msg, i) => {
            const left = i % 2 === 0;
            const pop = easeOutBack(clamp((hold - i * 0.16) / 0.3));
            const fade = clamp((hold - i * 0.16) / 0.1);
            const bx = left ? gap : W - gap;
            const by = startY + i * rowH;
            const tail = left ? -16 : 16;
            return (
              <g key={i} transform={`translate(${bx} ${by}) scale(${pop})`} opacity={fade}>
                <g transform={`translate(${left ? 0 : -bw} 0)`}>
                  <rect x={0} y={0} width={bw} height={bh} rx={30}
                    fill={left ? c.surface : c.accentSoft} stroke={left ? c.stroke : c.accent} strokeWidth={3} />
                  <path d={`M${left ? 28 : bw - 28} ${bh - 2} l${tail} 0 l${-tail / 2} 22 Z`}
                    fill={left ? c.surface : c.accentSoft} stroke={left ? c.stroke : c.accent} strokeWidth={3} />
                  <text x={bw / 2} y={bh / 2} textAnchor="middle" dominantBaseline="central"
                    fontSize={fit(msg, bw - 56, 40)} fontWeight={600} fill={c.inkPrimary}>{msg}</text>
                </g>
              </g>
            );
          })}
        </g>
      </g>
    </svg>
  );
}

export default Preview;
