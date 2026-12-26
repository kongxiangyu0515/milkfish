import React from "react";
import { clamp, easeInOutCubic, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { Scene } from "../Scene";
import { paramsSchema, defaultParams, type Params } from "./schema";

export function Preview({ timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const { width, height, viewBox } = getViewport(aspectRatio);
  const scale = Math.min(width, height) / 1000;
  const w = width / scale, h = height / scale;
  const c = palette.tokens;
  const { enterProgress: enter, holdProgress: hold, exitProgress: exit } =
    resolvePhaseProgress(timeMs, durationMs, timing);
  const parsed = paramsSchema.safeParse(params);
  const { anchorX, anchorY } = parsed.success ? parsed.data : defaultParams;
  const x = w * anchorX / 100, y = h * anchorY / 100;
  const reach = Math.max(x, w - x, y, h - y, Math.hypot(x, y), Math.hypot(w - x, h - y)) + 40;
  const open = easeInOutCubic(enter);
  const r = reach * open;
  const ringR = reach * (1 + .22 * easeOutCubic(exit));
  const edge = clamp((1 - hold) * 2);
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} textAnchor="middle" fill={c.inkPrimary}>
      <rect width={width} height={height} fill={c.bg}/>
      <g transform={`scale(${scale})`}>
        <Scene w={w} h={h} tokens={c} incoming={false} label="SCENE A"/>
        <g clipPath={`circle(${r}px at ${x}px ${y}px)`}>
          <Scene w={w} h={h} tokens={c} incoming label="SCENE B"/>
        </g>
        {r > 0 && <g opacity={edge}>
          <circle cx={x} cy={y} r={Math.max(1, r - 3)} fill="none" stroke={c.highlight} strokeWidth={7}/>
          <circle cx={x} cy={y} r={Math.max(1, r - 22)} fill="none" stroke={c.accent} strokeWidth={2}
            strokeDasharray="3 18" opacity={.8}/>
        </g>}
        <g transform={`translate(${x} ${y})`} opacity={clamp(1 - open * 2) * clamp(enter * 4)}>
          <path d="M-96 0H-40M40 0H96M0 -96V-40M0 40V96" stroke={c.accent} strokeWidth={5} fill="none"/>
          <circle r={12} fill={c.highlight}/>
        </g>
        <g opacity={clamp(exit * 1.6)}>
          <circle cx={x} cy={y} r={ringR} fill="none" stroke={c.accent} strokeWidth={clamp(1 - exit) * 8}/>
        </g>
      </g>
    </svg>
  );
}

export default Preview;