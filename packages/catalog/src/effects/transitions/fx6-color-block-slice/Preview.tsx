import React from "react";
import { clamp, easeInOutCubic, resolvePhaseProgress, staggerProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { Scene } from "../Scene";
import { paramsSchema, defaultParams, type Params } from "./schema";

export function Preview({ timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const { width, height, viewBox } = getViewport(aspectRatio);
  const scale = Math.min(width, height) / 1000;
  const w = width / scale;
  const h = height / scale;
  const c = palette.tokens;
  const phase = resolvePhaseProgress(timeMs, durationMs, timing);
  const parsed = paramsSchema.safeParse(params);
  const { blockCount, angle } = parsed.success ? parsed.data : defaultParams;
  const n = blockCount;
  const incoming = phase.rawProgress >= 0.5;
  const slant = Math.tan((angle * Math.PI) / 180) * h;
  const step = w / n;
  const bw = step + slant * 2 + 24;
  const range = w + slant + bw + 70;
  const covering = easeInOutCubic(clamp(phase.enterProgress)) * (1 - easeInOutCubic(clamp(phase.exitProgress)));
  const sheenX = -slant + (w + 2 * slant + 90) * phase.holdProgress - 45;
  const push = 1 + 0.04 * Math.sin(Math.PI * phase.rawProgress);
  const colors = [c.accent, c.accentAlt, c.highlight, c.inkPrimary, c.accentSoft, c.stroke];
  const cx = w / 2;
  const cy = h / 2;

  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" viewBox={viewBox} className={className}
      fontFamily="Arial, sans-serif" fontWeight={700} fill={c.inkPrimary}>
      <rect width="100%" height="100%" fill={c.bg} />
      <g transform={`scale(${scale})`}>
        <g transform={`translate(${cx} ${cy}) scale(${push}) translate(${-cx} ${-cy})`}>
          <Scene w={w} h={h} tokens={c} incoming={incoming} label={incoming ? "SCENE B" : "SCENE A"} />
        </g>
        {Array.from({ length: n }, (_, i) => {
          const e = easeInOutCubic(clamp(staggerProgress(clamp(phase.enterProgress), i, n, 0.45)));
          const x = easeInOutCubic(clamp(staggerProgress(clamp(phase.exitProgress), i, n, 0.45)));
          const shift = -range * (1 - e) + range * x;
          const topL = i * step - slant + shift;
          const pts = [
            `${topL.toFixed(2)},-2`,
            `${(topL + bw).toFixed(2)},-2`,
            `${(topL + bw + slant).toFixed(2)},${(h + 2).toFixed(2)}`,
            `${(topL + slant).toFixed(2)},${(h + 2).toFixed(2)}`,
          ].join(" ");
          const offscreen = shift < -range + 1 || shift > range - 1;
          if (offscreen) return null;
          const edgePts = `${topL.toFixed(2)},0 ${(topL + 14).toFixed(2)},0 ${(topL + 14 + slant).toFixed(2)},${h.toFixed(2)} ${(topL + slant).toFixed(2)},${h.toFixed(2)}`;
          return (
            <g key={i}>
              <polygon points={pts} fill={colors[i % colors.length]} />
              <polygon points={pts} fill="none" stroke={c.surface} strokeWidth={2} opacity={0.22} />
              <polygon points={edgePts} fill={c.bg} opacity={0.28} />
              <line x1={topL + 30} y1={26} x2={topL + 30 + slant} y2={h - 26} stroke={c.bg} strokeWidth={2} opacity={0.24} />
              <circle cx={topL + 58} cy={54} r={7} fill={c.bg} opacity={0.5} />
              <rect x={topL + 42} y={h - 62} width={54} height={7} rx={3.5} fill={c.bg} opacity={0.42} />
            </g>
          );
        })}
        {covering > 0.02 && (
          <g opacity={covering}>
            <polygon points={`${sheenX.toFixed(1)},-2 ${(sheenX + 42).toFixed(1)},-2 ${(sheenX + 42 + slant).toFixed(1)},${(h + 2).toFixed(1)} ${(sheenX + slant).toFixed(1)},${(h + 2).toFixed(1)}`}
              fill={c.highlight} opacity={0.32} />
            <polygon points={`${(sheenX + 58).toFixed(1)},-2 ${(sheenX + 76).toFixed(1)},-2 ${(sheenX + 76 + slant).toFixed(1)},${(h + 2).toFixed(1)} ${(sheenX + 58 + slant).toFixed(1)},${(h + 2).toFixed(1)}`}
              fill={c.bg} opacity={0.24} />
          </g>
        )}
      </g>
    </svg>
  );
}

export default Preview;
