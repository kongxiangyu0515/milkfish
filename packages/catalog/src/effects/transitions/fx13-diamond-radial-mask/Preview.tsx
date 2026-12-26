import React, { useId } from "react";
import { clamp, easeInOutCubic, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { Scene } from "../Scene";
import { paramsSchema, defaultParams, type Params } from "./schema";

export function Preview({ locale, timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  // useId stays above the early return so the hook order never changes.
  const uid = "d" + useId().replace(/[^a-zA-Z0-9]/g, "");
  const { width, height, viewBox, isPortrait: tall, isSquare } = getViewport(aspectRatio);
  const scale = Math.min(width, height) / 1000;
  const w = width / scale, h = height / scale;
  const c = palette.tokens;
  const { enterProgress: enter, holdProgress: hold, exitProgress: exit } =
    resolvePhaseProgress(timeMs, durationMs, timing);
  const parsed = paramsSchema.safeParse(params);
  const { origin } = parsed.success ? parsed.data : defaultParams;

  const cols = tall ? 3 : isSquare ? 4 : 5;
  const rows = tall ? 5 : isSquare ? 4 : 3;
  const cw = w / cols, ch = h / rows;
  const ox = origin === "center" ? w / 2 : 0;
  const oy = origin === "center" ? h / 2 : 0;
  const maxDist = Math.max(
    Math.hypot(ox, oy), Math.hypot(w - ox, oy), Math.hypot(ox, h - oy), Math.hypot(w - ox, h - oy),
  ) || 1;
  const open = easeInOutCubic(enter);
  const grow = open + .55 * easeOutCubic(exit);
  const rFull = (cw + ch) / 2 * 1.12;
  const clipId = `diamond-mask-${uid}`;
  const cells = Array.from({ length: cols * rows }, (_, i) => {
    const col = i % cols, row = Math.floor(i / cols);
    const cx = (col + .5) * cw, cy = (row + .5) * ch;
    const dist = Math.hypot(cx - ox, cy - oy) / maxDist;
    const p = clamp((grow - .42 * dist) / .58);
    return { key: i, cx, cy, p, dist };
  });
  const shape = (cx: number, cy: number, r: number) =>
    `M${cx - r} ${cy}l${r} ${-r}l${r} ${r}l${-r} ${r}z`;
  const seam = clamp(.18 + .5 * Math.sin(Math.PI * hold));

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} textAnchor="middle" fill={c.inkPrimary}>
      <defs>
        <clipPath id={clipId}>
          {cells.map(({ key, cx, cy, p }) => p <= 0 ? null : (
            <path key={key} d={shape(cx, cy, rFull)}
              transform={`translate(${cx} ${cy}) scale(${p}) translate(${-cx} ${-cy})`}/>
          ))}
        </clipPath>
      </defs>
      <rect width={width} height={height} fill={c.bg}/>
      <g transform={`scale(${scale})`}>
        <Scene w={w} h={h} tokens={c} incoming={false} label={locale === "en" ? "Previous" : "前一镜"}/>
        <g clipPath={`url(#${clipId})`}>
          <Scene w={w} h={h} tokens={c} incoming label={locale === "en" ? "Next" : "后一镜"}/>
        </g>
        <g opacity={seam} fill="none" stroke={c.accent} strokeWidth={2}>
          {cells.map(({ key, cx, cy, p }) => p > .02 && p < .98 ? (
            <path key={key} d={shape(cx, cy, rFull)}
              transform={`translate(${cx} ${cy}) scale(${p}) translate(${-cx} ${-cy})`} opacity={.55}/>
          ) : null)}
        </g>
        <g transform={`translate(${ox} ${oy})`} opacity={clamp(1 - open * 3) + clamp(exit * 1.4)}>
          <circle r={9} fill={c.highlight}/>
          <path d="M-46 0H-16M16 0H46M0 -46V-16M0 16V46" stroke={c.accent} strokeWidth={4} fill="none"/>
        </g>
        <g opacity={clamp(exit * 1.2)} fill="none" stroke={c.highlight} strokeWidth={3}>
          <circle cx={ox} cy={oy} r={maxDist * (.4 + .6 * exit)} opacity={clamp(1 - exit)}/>
          <circle cx={ox} cy={oy} r={maxDist * (.3 + .6 * exit)} opacity={clamp(1 - exit) * .6}/>
        </g>
      </g>
    </svg>
  );
}

export default Preview;