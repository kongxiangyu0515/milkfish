import React, { useId } from "react";
import { clamp, easeInCubic, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { fit } from "../../talking-head/type-layout";
import { paramsSchema, defaultParams, type Params } from "./schema";

export function Preview({ locale, timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  // useId stays above the early return so the hook order never changes.
  const uid = "c" + useId().replace(/[^a-zA-Z0-9]/g, "");
  const { width, height, viewBox, isPortrait: tall, isSquare } = getViewport(aspectRatio);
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
  const { title, tagline } = parsed.data;

  // Bars seal in, hold as a widescreen frame, then retreat past the edge.
  const bar = easeOutCubic(enter) * (1 - easeInCubic(exit));
  const barH = (tall ? h * .2 : isSquare ? h * .17 : h * .165) * bar;
  const settle = easeOutCubic(clamp((enter - .18) / .82));
  const size = fit(title, w * .74, Math.min(h * .17, 150));
  const tagSize = Math.min(size * .32, 44);
  const titleY = h / 2 - (tagSize * .4);
  const rule = easeOutCubic(clamp((hold - .12) / .5));
  const captionIn = clamp((hold - .18) / .35) * (1 - easeInCubic(exit));
  const glowId = `cinema-glow-${uid}`;
  const vigId = `cinema-vig-${uid}`;

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={700} textAnchor="middle" fill={c.inkPrimary}>
      <defs>
        <radialGradient id={glowId} cx="50%" cy="50%" r="60%">
          <stop offset="0%" stopColor={c.accentSoft} stopOpacity={.85}/>
          <stop offset="100%" stopColor={c.accentSoft} stopOpacity={0}/>
        </radialGradient>
        <radialGradient id={vigId} cx="50%" cy="48%" r="72%">
          <stop offset="58%" stopColor={c.bg} stopOpacity={0}/>
          <stop offset="100%" stopColor={c.bg} stopOpacity={.92}/>
        </radialGradient>
      </defs>
      <rect width={width} height={height} fill={c.bg}/>
      <g transform={`scale(${scale})`}>
        <ellipse cx={w / 2} cy={h / 2} rx={w * .4} ry={h * .3} fill={`url(#${glowId})`}
          opacity={easeOutCubic(enter) * (1 - exit)}/>
        <rect width={w} height={h} fill={`url(#${vigId})`} opacity={.8}/>
        <g transform={`translate(${w / 2} ${titleY}) scale(${1 + (1 - settle) * .08})`}
          opacity={clamp(enter * 2.4) * (1 - easeInCubic(exit))}>
          <text y={0} fontSize={size} fill={c.inkPrimary}>{title}</text>
        </g>
        <g opacity={captionIn}>
          <rect x={w / 2 - w * .3 * rule} y={h / 2 + size * .42} width={w * .6 * rule} height={2}
            fill={c.stroke} opacity={.7}/>
          <rect x={w / 2 - rule * 70} y={h / 2 + size * .42 - 4} width={140 * rule} height={10} rx={5}
            fill={c.accent}/>
        </g>
        <text x={w / 2} y={h / 2 + size * .42 + tagSize * 1.5} fontSize={tagSize} fill={c.inkSecondary}
          letterSpacing={tagSize * .22} opacity={captionIn}>{tagline}</text>
        {/* Bars draw last so they cut the title cleanly, like a real letterbox. */}
        <rect x={0} y={0} width={w} height={barH} fill={c.inkPrimary}/>
        <rect x={0} y={h - barH} width={w} height={barH} fill={c.inkPrimary}/>
        <rect x={0} y={barH - Math.min(3, barH)} width={w} height={Math.min(3, barH)} fill={c.accent}
          opacity={bar > .02 ? .9 : 0}/>
        <rect x={0} y={h - barH - Math.min(3, barH)} width={w} height={Math.min(3, barH)} fill={c.accent}
          opacity={bar > .02 ? .9 : 0}/>
        <g opacity={clamp((hold - .1) / .4) * (1 - easeInCubic(exit))}>
          <text x={w * .06 + w * .03} y={barH * .62} fontSize={Math.min(barH * .26, 26)} textAnchor="start"
            letterSpacing={5} fill={c.bg} opacity={.85}>{locale === "en" ? "WIDESCREEN" : "宽 银 幕"}</text>
          <text x={w * .94 - w * .03} y={h - barH * .42} fontSize={Math.min(barH * .22, 22)} textAnchor="end"
            letterSpacing={4} fill={c.bg} opacity={.7}>{locale === "en" ? "OPENING" : "叙 事 开 场"}</text>
        </g>
      </g>
    </svg>
  );
}

export default Preview;