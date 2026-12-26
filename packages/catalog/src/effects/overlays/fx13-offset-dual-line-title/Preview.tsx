import React from "react";
import { clamp, easeInCubic, easeOutCubic, easeOutExpo, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { em, fit } from "../../talking-head/type-layout";
import { paramsSchema, defaultParams, type Params } from "./schema";

export function Preview({ locale, timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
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
  const { top, bottom } = parsed.data;

  const longest = em(top) >= em(bottom) ? top : bottom;
  const size = fit(longest, w * .68, Math.min(tall ? h * .11 : isSquare ? h * .16 : h * .2, 152));
  const slide = easeOutExpo(enter);
  const out = easeInCubic(exit);
  const fade = clamp(enter * 2.4) * (1 - out);
  const centerX = w / 2;
  const gap = size * .46;

  const line = (text: string, dir: -1 | 1, y: number, plateFill: string, ink: string) => {
    const textW = em(text) * size;
    const pad = size * .44;
    const plateW = textW + pad * 2;
    const plateH = size * 1.26;
    const offset = centerX + dir * w * .062;
    const shift = (1 - slide) * dir * w * .46 + out * dir * w * .46;
    return <g transform={`translate(${shift} 0)`} opacity={fade}>
      <rect x={offset - plateW / 2} y={y - plateH / 2} width={plateW} height={plateH} rx={size * .12}
        fill={plateFill}/>
      <rect x={offset + dir * plateW / 2 - dir * size * .09 - size * .045} y={y - plateH / 2}
        width={size * .09} height={plateH} fill={c.accent}/>
      <text x={offset} y={y + size * .34} fontSize={size} fill={ink}>{text}</text>
    </g>;
  };

  const marker = easeOutCubic(clamp((hold - .16) / .4));

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={800} textAnchor="middle" fill={c.inkPrimary}>
      <rect width={width} height={height} fill={c.bg}/>
      <g transform={`scale(${scale})`}>
        {line(top, -1, h / 2 - gap - size * .2, c.surface, c.inkPrimary)}
        {line(bottom, 1, h / 2 + gap + size * .2, c.accentSoft, c.inkPrimary)}
        <g opacity={marker}>
          <rect x={centerX - w * .062 - w * .12 * marker} y={h / 2 - size * .06} width={w * .24 * marker}
            height={2} fill={c.stroke} opacity={.6}/>
          <circle cx={centerX} cy={h / 2 - size * .06} r={7 * marker} fill={c.accent}/>
          <rect x={centerX - size * .055} y={h / 2 + gap * .06} width={size * .11} height={size * .11}
            fill={c.inkMuted} opacity={.5}/>
        </g>
        <g opacity={clamp((hold - .42) / .3) * (1 - out)}>
          <text x={w / 2} y={h / 2 + gap + size * 1.5} fontSize={Math.min(size * .28, 40)}
            letterSpacing={6} fill={c.inkMuted}>{locale === "en" ? "VIEWPOINTS" : "观 点 对 照"}</text>
        </g>
      </g>
    </svg>
  );
}

export default Preview;