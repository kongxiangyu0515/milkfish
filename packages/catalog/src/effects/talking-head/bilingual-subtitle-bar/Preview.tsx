import React from "react";
import { easeOutCubic, lerp, resolvePhaseProgress, smoothstep } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { paramsSchema, type Params } from "./schema";
import { em, fit, wrap } from "../type-layout";

export function Preview({ locale, timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const { width, height, viewBox, isLandscape, safePaddingX, safePaddingY } = getViewport(aspectRatio);
  const c = palette.tokens;
  const phase = resolvePhaseProgress(timeMs, durationMs, timing);
  const input = paramsSchema.safeParse(params);
  if (!input.success) {
    return <svg viewBox={viewBox} className={className}>
      <text x="50%" y="50%" textAnchor="middle" fill={c.inkSecondary} fontSize={32}>{locale === "en" ? "Invalid input" : "参数无效"}</text>
    </svg>;
  }

  const { words, translation, speaker } = input.data;
  const scale = Math.min(width, height) / 1000;
  const W = width / scale;
  const panel = Math.min(1420, W - 2 * safePaddingX / scale - 12);
  const left = (W - panel) / 2;
  const inner = panel - 64;
  const visible = easeOutCubic(phase.enterProgress) * (1 - phase.exitProgress ** 2);
  const bottom = (height - safePaddingY) / scale - 6 - 32 * visible;

  // Reserve a gap per phrase before fitting the text. No font measurement or reflow during playback.
  const gap = 22;
  const units = words.map(word => Math.max(1, em(word)));
  const total = units.reduce((sum, unit) => sum + unit, 0);
  const size = Math.min(isLandscape ? 68 : 56, (inner - gap * words.length) / total);
  let cursor = (W - total * size - gap * words.length) / 2;
  const slots = units.map(unit => {
    const span = unit * size + gap;
    const center = cursor + span / 2;
    cursor += span;
    return { center, width: span - 4 };
  });

  const position = phase.holdProgress * (words.length - 1);
  const index = Math.min(Math.floor(position), words.length - 2);
  const mix = smoothstep(0, 1, position - index);
  const from = slots[index]!, to = slots[index + 1]!;
  const center = lerp(from.center, to.center, mix);
  const pill = lerp(from.width, to.width, mix);

  // Keep the translation subordinate and use at most two rows without dropping text.
  let englishSize = Math.min(isLandscape ? 38 : 34, size * 0.8);
  let rows = wrap(translation, inner / englishSize);
  while (rows.length > 2) {
    englishSize *= 0.9;
    rows = wrap(translation, inner / englishSize);
  }
  const rowHeight = englishSize * 1.4;
  const band = size + 30;
  const panelHeight = 24 + band + 16 + rows.length * rowHeight + 24;
  const top = bottom - panelHeight;
  const badge = Math.min(panel, 94 + em(speaker ?? "") * 31);

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} className={className}>
      <rect width={width} height={height} fill={c.bg} />
      <g transform={`scale(${scale})`} opacity={visible} fontFamily="sans-serif" dominantBaseline="central" textAnchor="middle">
        {speaker && <g>
          <rect x={left} y={top - 80} width={badge} height={64} rx={32} fill={c.surfaceAlt} stroke={c.stroke} strokeWidth={3} />
          <circle cx={left + 32} cy={top - 48} r={9} fill={c.accent} />
          <text x={left + badge / 2 + 14} y={top - 48} fontSize={fit(speaker, badge - 76, 31)}
            fill={c.inkPrimary} fontWeight={600}>{speaker}</text>
        </g>}
        <rect x={left} y={top} width={panel} height={panelHeight} rx={34} fill={c.surface} stroke={c.stroke} strokeWidth={3} />
        <rect x={center - pill / 2} y={top + 24} width={pill} height={band} rx={band / 2}
          fill={c.accentSoft} stroke={c.accent} strokeWidth={3} />
        {words.map((word, i) => (
          <text key={i} x={slots[i]!.center} y={top + 24 + band / 2} fontSize={size}
            fontWeight={700} fill={c.inkPrimary}>{word}</text>
        ))}
        {rows.map((row, i) => (
          <text key={i} x={W / 2} y={top + 40 + band + (i + 0.5) * rowHeight}
            fontSize={fit(row, inner, englishSize)} fill={c.inkSecondary}>{row}</text>
        ))}
      </g>
    </svg>
  );
}

export default Preview;
