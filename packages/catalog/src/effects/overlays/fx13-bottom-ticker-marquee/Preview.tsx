import React, { useId } from "react";
import { clamp, easeInCubic, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { em } from "../../talking-head/type-layout";
import { paramsSchema, defaultParams, type Params } from "./schema";

export function Preview({ locale, timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  // useId stays above the early return so the hook order never changes.
  const uid = "t" + useId().replace(/[^a-zA-Z0-9]/g, "");
  const { width, height, viewBox, isPortrait: tall } = getViewport(aspectRatio);
  const scale = Math.min(width, height) / 1000;
  const w = width / scale, h = height / scale;
  const c = palette.tokens;
  const { enterProgress: enter, holdProgress: hold, exitProgress: exit } =
    resolvePhaseProgress(timeMs, durationMs, timing);
  const parsed = paramsSchema.safeParse(params);
  if (!parsed.success) return <svg viewBox={viewBox} className={className}>
    <rect width={width} height={height} fill={c.bg}/>
    <text x={width / 2} y={height / 2} textAnchor="middle" fontSize={32} fill={c.inkPrimary}>No data</text>
  </svg>;
  const { label, items } = parsed.data;

  const barH = Math.min(tall ? h * .07 : h * .1, 104);
  const barY = h - h * .07 - barH;
  const lift = (1 - easeOutCubic(enter)) * barH * 1.6 + easeInCubic(exit) * barH * 1.6;
  const barX = w * .06, barW = w * .88;
  const size = Math.min(barH * .44, 42);
  const labelSize = size * .92;
  const dotR = size * .17;
  const chipPad = size * .5;
  const labelX = barX + chipPad + dotR * 2 + size * .22;
  const chipW = labelX - barX + em(label) * labelSize + chipPad;
  const windowX = barX + chipW + size * .8;
  const windowW = barW - chipW - size * 1.4;
  const separator = locale === "en" ? " · " : "　·　";
  const sequence = separator + items.join(separator) + separator;
  const seqW = em(sequence) * size;
  const offset = (hold * seqW) % Math.max(1, seqW);
  const copies = Math.max(2, Math.ceil(windowW / Math.max(1, seqW)) + 1);
  const clipId = `ticker-window-${uid}`;
  const dot = .55 + .45 * Math.abs(Math.sin(hold * Math.PI * 3));

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={700} textAnchor="middle" fill={c.inkPrimary}>
      <defs>
        <clipPath id={clipId}>
          <rect x={windowX} y={barY} width={Math.max(0, windowW)} height={barH}/>
        </clipPath>
      </defs>
      <rect width={width} height={height} fill={c.bg}/>
      <g transform={`scale(${scale}) translate(0 ${lift})`}>
        <rect x={barX} y={barY} width={barW} height={barH} rx={barH * .18} fill={c.surface}
          stroke={c.stroke} strokeWidth={2}/>
        <rect x={barX} y={barY} width={barW} height={3} rx={1.5} fill={c.accent} opacity={.9}/>
        <rect x={barX} y={barY} width={chipW} height={barH} rx={barH * .18} fill={c.accent}/>
        <rect x={barX + chipW - barH * .18} y={barY} width={barH * .18} height={barH} fill={c.accent}/>
        <circle cx={barX + chipPad + dotR} cy={barY + barH / 2} r={dotR} fill={c.bg} opacity={dot}/>
        <text x={labelX} y={barY + barH / 2 + labelSize * .34} fontSize={labelSize} fill={c.bg}
          textAnchor="start">{label}</text>
        <g clipPath={`url(#${clipId})`}>
          {Array.from({ length: copies }, (_, i) => (
            <text key={i} x={windowX + i * seqW - offset} y={barY + barH / 2 + size * .34} fontSize={size}
              textAnchor="start" fill={c.inkSecondary}>{sequence}</text>
          ))}
        </g>
        <path d={`M${windowX - size * .4} ${barY + barH * .24}v${barH * .52}`} stroke={c.stroke}
          strokeWidth={2} opacity={.5}/>
        <g opacity={clamp((hold - .3) / .3)} fill={c.inkMuted} textAnchor="end">
          <text x={barX + barW - size * .5} y={barY + barH + size * .95} fontSize={size * .74}>{locale === "en" ? "Live updates" : "循环播报中"}</text>
        </g>
      </g>
    </svg>
  );
}

export default Preview;