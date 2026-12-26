import React from "react";
import { clamp, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { paramsSchema, type Params } from "./schema";
import { fit } from "../type-layout";

export function Preview({ timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const viewport = getViewport(aspectRatio);
  const scale = Math.min(viewport.width, viewport.height) / 100;
  const w = viewport.width / scale;
  const h = viewport.height / scale;
  const c = palette.tokens;
  const phase = resolvePhaseProgress(timeMs, durationMs, timing);
  const enter = phase.enterProgress;
  const exit = phase.exitProgress ** 2;
  const input = paramsSchema.safeParse(params);
  const { title, faceBox } = input.success ? input.data : { title: "", faceBox: [0.5, 0.48, 0.28, 0.28] as const };
  const [cx, cy, fw, fh] = faceBox;
  const radius = clamp(Math.min(fw, fh) * 50, 6, 18);
  const x = clamp(cx * w, radius * 2.3, w - radius * 2.3);
  const y = clamp(cy * h, radius + 24, h - radius * 2.4);
  const crown = y - radius;
  const panel = Math.min(86, h * 0.69) * easeOutCubic(enter) * (1 - clamp(2 * exit - 1));
  const panelX = clamp(x, panel / 2 + 4, w - panel / 2 - 4);
  const lift = easeOutCubic(clamp((enter - 0.35) / 0.65)) * (1 - clamp(exit * 2));
  const size = fit(title, w * 0.88, 24);
  const floor = Math.min(h * 0.95, y + radius * 3.1);
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" viewBox={viewport.viewBox}
      className={className} fontFamily="Arial, sans-serif" fill={c.inkPrimary}>
      <rect width="100%" height="100%" fill={c.bg} />
      <g transform={`scale(${scale})`}>
        {panel > 0 && (
          <g transform={`translate(${panelX - panel / 2} ${h * 0.05})`}>
            <rect width={panel} height={h * 0.9} rx={5} fill={c.surface} stroke={c.stroke} strokeWidth={0.35} />
            {[0.25, 0.5, 0.75].map(t => (
              <path key={t} d={`M${panel * t} 0v${h * 0.9}`} stroke={c.stroke} strokeWidth={0.18} strokeDasharray="1 1" />
            ))}
          </g>
        )}
        {title && <text x={w / 2} y={crown + size * 0.1 + 8 * (1 - lift)} opacity={lift}
          textAnchor="middle" fill={c.accent} fontSize={size} fontWeight={900}>{title}</text>}
        <g fill={c.surfaceAlt} stroke={c.inkSecondary} strokeWidth={0.55}>
          <path d={`M${x - radius * 2.1} ${floor} Q${x - radius * 2.1} ${y + radius * 1.14} ${x} ${y + radius * 1.14}
            T${x + radius * 2.1} ${floor}Z`} />
          <circle cx={x} cy={y} r={radius} />
          <path d={`M${x - radius * 0.62} ${y}h${radius * 1.24}M${x} ${y - radius * 0.62}v${radius * 1.24}`}
            strokeWidth={0.24} strokeDasharray="1 0.8" />
        </g>
      </g>
    </svg>
  );
}

export default Preview;
