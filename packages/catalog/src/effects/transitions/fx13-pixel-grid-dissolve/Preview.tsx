import React, { useId } from "react";
import { clamp, easeInOutCubic, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { Scene } from "../Scene";
import { paramsSchema, defaultParams, type Params } from "./schema";

// Stable per-cell score so the dissolve order never depends on render order or randomness.
function score(row: number, col: number) {
  const value = Math.sin(row * 12.9898 + col * 78.233) * 43758.5453;
  return value - Math.floor(value);
}

export function Preview({ locale, timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  // useId stays above the early return so the hook order never changes.
  const uid = "px" + useId().replace(/[^a-zA-Z0-9]/g, "");
  const { width, height, viewBox, isPortrait: tall } = getViewport(aspectRatio);
  const scale = Math.min(width, height) / 1000;
  const w = width / scale, h = height / scale;
  const c = palette.tokens;
  const { enterProgress: enter, holdProgress: hold, exitProgress: exit } =
    resolvePhaseProgress(timeMs, durationMs, timing);
  const parsed = paramsSchema.safeParse(params);
  const { density } = parsed.success ? parsed.data : defaultParams;

  const cols = density === "coarse" ? (tall ? 8 : 12) : tall ? 14 : 20;
  const cell = w / cols;
  const rows = Math.max(1, Math.ceil(h / cell));
  const dissolve = clamp(enter * .35 + hold * .65);
  const clipId = `pixel-mask-${uid}`;
  const cells: Array<{ key: number, x: number, y: number, s: number, lit: number, near: number }> = [];
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const threshold = score(row, col) * .84;
      if (dissolve < threshold) continue;
      cells.push({
        key: row * cols + col, x: col * cell, y: row * cell, s: cell + 1,
        lit: 1, near: clamp(1 - Math.abs(dissolve - threshold) * 9),
      });
    }
  }

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} textAnchor="middle" fill={c.inkPrimary}>
      <defs>
        <clipPath id={clipId}>
          {cells.map(({ key, x, y, s }) => <rect key={key} x={x} y={y} width={s} height={s}/>)}
        </clipPath>
      </defs>
      <rect width={width} height={height} fill={c.bg}/>
      <g transform={`scale(${scale})`}>
        <Scene w={w} h={h} tokens={c} incoming={false} label={locale === "en" ? "Previous" : "前一镜"}/>
        <g clipPath={`url(#${clipId})`}>
          <Scene w={w} h={h} tokens={c} incoming label={locale === "en" ? "Next" : "后一镜"}/>
        </g>
        <g opacity={clamp(1 - easeOutCubic(exit) * 1.6)}>
          {cells.map(({ key, x, y, s, near }) => near > .02 ? (
            <rect key={key} x={x} y={y} width={s} height={s} fill={key % 3 === 0 ? c.accent : c.highlight}
              opacity={near * .55}/>
          ) : null)}
        </g>
        <g opacity={clamp((1 - dissolve) * .8)} fill="none" stroke={c.stroke} strokeWidth={1}
          strokeDasharray="4 6">
          {Array.from({ length: cols + 1 }, (_, i) => (
            <line key={"v" + i} x1={i * cell} y1={0} x2={i * cell} y2={h}/>
          ))}
          {Array.from({ length: rows + 1 }, (_, i) => (
            <line key={"h" + i} x1={0} y1={i * cell} x2={w} y2={i * cell}/>
          ))}
        </g>
        <g opacity={clamp((dissolve - .9) / .1) * clamp(1 - exit)}>
          <rect x={w / 2 - w * .11} y={h * .06} width={w * .22} height={4} fill={c.accent}/>
          <text x={w / 2} y={h * .06 + 34} fontSize={20} fill={c.inkMuted} letterSpacing={4}>{locale === "en" ? "GRID FADE" : "格 栅 溶 解"}</text>
        </g>
      </g>
    </svg>
  );
}

export default Preview;