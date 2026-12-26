import React, { useId } from "react";
import { clamp, easeInCubic, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { em, fit } from "../../talking-head/type-layout";
import { paramsSchema, defaultParams, type Params } from "./schema";

export function Preview({ locale, timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  // useId stays above the early return so the hook order never changes.
  const uid = "k" + useId().replace(/[^a-zA-Z0-9]/g, "");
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
  const { label, words } = parsed.data;

  const barW = w * .8, barX = w * .1;
  const barH = Math.min(tall ? h * .1 : h * .16, 148);
  const barY = (tall ? h * .6 : h * .7) - barH / 2;
  const open = easeOutCubic(enter) * (1 - easeInCubic(exit));
  const labelSize = Math.min(barH * .34, 40);
  const chipW = Math.min(em(label) * labelSize * 1.1 + labelSize * 1.5, barW * .42);
  const windowX = barX + chipW + barH * .22;
  const windowW = barW - chipW - barH * .44;
  const wordSize = fit(words[0]!, windowW * .62, barH * .5);

  // Deterministic flip: one word per loop slot, scaling through zero at the seam.
  const slot = hold * words.length;
  const index = Math.floor(slot) % words.length;
  const local = slot - Math.floor(slot);
  const flip = Math.abs(Math.cos(local * Math.PI));
  const next = words[(index + 1) % words.length]!;
  const shown = local < .5 ? words[index]! : next;
  const flipY = Math.max(.04, flip);
  const clipId = `kw-window-${uid}`;

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={800} textAnchor="middle" fill={c.inkPrimary}>
      <defs>
        <clipPath id={clipId}>
          <rect x={barX} y={barY - 2} width={barW * open} height={barH + 4} rx={barH * .16}/>
        </clipPath>
      </defs>
      <rect width={width} height={height} fill={c.bg}/>
      <g transform={`scale(${scale})`}>
        <g clipPath={`url(#${clipId})`}>
          <rect x={barX} y={barY} width={barW} height={barH} rx={barH * .16} fill={c.surface}
            stroke={c.stroke} strokeWidth={2}/>
          <rect x={barX} y={barY} width={chipW} height={barH} rx={barH * .16} fill={c.accent}/>
          <rect x={barX + chipW - barH * .16} y={barY} width={barH * .16} height={barH} fill={c.accent}/>
          <text x={barX + chipW / 2} y={barY + barH * .5 + labelSize * .34} fontSize={labelSize}
            fill={c.bg} fontWeight={900}>{label}</text>
          <g transform={`translate(${windowX + windowW * .42} ${barY + barH / 2}) scale(1 ${flipY})`}>
            <text y={wordSize * .34} fontSize={wordSize} fill={c.inkPrimary}
              opacity={.35 + .65 * flip}>{shown}</text>
          </g>
          {words.map((word, i) => (
            <rect key={word} x={windowX + windowW - barH * .5 + 10 + i * (barH * .19)} y={barY + barH / 2 - 5}
              width={barH * .12} height={10} rx={5}
              fill={i === index ? c.accent : c.stroke} opacity={i === index ? 1 : .45}/>
          ))}
          <path d={`M${windowX} ${barY + barH * .22}v${barH * .56}`} stroke={c.stroke} strokeWidth={2} opacity={.5}/>
        </g>
        <text x={barX} y={barY + barH + Math.min(34, barH * .28)} fontSize={Math.min(30, barH * .22)}
          textAnchor="start" fill={c.inkMuted} opacity={clamp((hold - .2) / .3)}>
          {words.length > 1 ? (locale === "en" ? "HIGHLIGHTS" : "轮 播 要 点") : (locale === "en" ? "KEY POINTS" : "要 点")}
        </text>
      </g>
    </svg>
  );
}

export default Preview;