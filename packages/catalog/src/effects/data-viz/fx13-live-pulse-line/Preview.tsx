import React, { useId } from "react";
import { clamp, easeInCubic, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { fit } from "../../talking-head/type-layout";
import { paramsSchema, defaultParams, type Params } from "./schema";

// Deterministic pulse shape: one soft bump, a sharp spike, and a recovery wave.
function wave(phase: number) {
  const p = phase - Math.floor(phase);
  const bump = (center: number, spread: number) => Math.exp(-((p - center) ** 2) / (2 * spread * spread));
  return .14 * bump(.14, .09) - .08 * bump(.3, .08) + .95 * bump(.44, .04)
    - .38 * bump(.5, .05) + .22 * bump(.68, .11) - .05 * bump(.86, .12)
    + .05 * Math.sin(p * Math.PI * 2);
}

export function Preview({ locale, timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  // useId stays above the early return so the hook order never changes.
  const uid = "p" + useId().replace(/[^a-zA-Z0-9]/g, "");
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
  const { title, cycles, caption } = parsed.data;

  const plotX = w * .1, plotW = w * .8;
  const plotH = tall ? h * .16 : h * .26;
  const boxTop = tall ? h * .33 : h * .34;
  const boxH = plotH * 1.7;
  const base = boxTop + plotH * 1.25;
  const amp = plotH * .85;
  const boxBottom = boxTop + boxH;
  const reveal = easeOutCubic(clamp((hold - .02) / .56));
  const samples = 400;
  const points: Array<[number, number]> = [];
  for (let i = 0; i <= samples; i++) {
    const u = i / samples;
    points.push([plotX + plotW * u, base - amp * wave(u * cycles + .02)]);
  }
  const path = points.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(2)} ${y.toFixed(2)}`).join("");
  const fade = 1 - easeInCubic(exit);
  const clipId = `pulse-reveal-${uid}`;
  const headX = plotX + plotW * reveal;
  const headY = base - amp * wave(reveal * cycles + .02);
  const titleSize = fit(title, w * .5, Math.min(tall ? h * .038 : h * .07, 52));

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={700} fill={c.inkPrimary}>
      <defs>
        <clipPath id={clipId}>
          <rect x={plotX - 8} y={boxTop - 8} width={plotW * reveal + 8} height={boxH + 16}/>
        </clipPath>
      </defs>
      <rect width={width} height={height} fill={c.bg}/>
      <g transform={`scale(${scale})`} opacity={fade}>
        <text x={plotX} y={boxTop - plotH * .38} fontSize={titleSize} textAnchor="start"
          fill={c.inkPrimary} opacity={clamp(enter * 1.8)}>{title}</text>
        <g opacity={clamp(enter * 1.6)}>
          <rect x={plotX} y={boxTop} width={plotW} height={boxH} rx={plotH * .18} fill={c.surface}
            stroke={c.stroke} strokeWidth={2}/>
          {Array.from({ length: 3 }, (_, i) => (
            <line key={"h" + i} x1={plotX + 2} y1={boxTop + (boxH * (i + 1)) / 4} x2={plotX + plotW - 2}
              y2={boxTop + (boxH * (i + 1)) / 4} stroke={c.stroke} strokeWidth={1} strokeDasharray="5 9"
              opacity={.3}/>
          ))}
          {Array.from({ length: 9 }, (_, i) => (
            <line key={"v" + i} x1={plotX + (plotW * i) / 8} y1={boxTop + 2}
              x2={plotX + (plotW * i) / 8} y2={boxBottom - 2} stroke={c.stroke}
              strokeWidth={1} strokeDasharray="5 9" opacity={.18}/>
          ))}
          <line x1={plotX + 2} y1={base} x2={plotX + plotW - 2} y2={base} stroke={c.stroke} strokeWidth={2}
            opacity={.6}/>
          <path d={path} fill="none" stroke={c.accentSoft} strokeWidth={16} strokeLinecap="round"
            strokeLinejoin="round" opacity={.3} clipPath={`url(#${clipId})`}/>
          <path d={path} fill="none" stroke={c.accent} strokeWidth={5} strokeLinecap="round"
            strokeLinejoin="round" clipPath={`url(#${clipId})`}/>
          <line x1={headX} y1={boxTop + 2} x2={headX} y2={boxBottom - 2} stroke={c.highlight} strokeWidth={2.5}
            opacity={reveal > .01 && reveal < .995 ? .9 : 0}/>
          <g transform={`translate(${headX} ${headY})`} opacity={reveal > .01 ? 1 : 0}>
            <circle r={16} fill={c.highlight} opacity={.28}/>
            <circle r={8} fill={c.highlight}/>
          </g>
          <g opacity={clamp((hold - .2) / .3)}>
            <circle cx={plotX + plotW * .012} cy={boxTop - plotH * .26} r={7} fill={c.success}
              opacity={.4 + .6 * Math.abs(Math.sin(hold * Math.PI * 3))}/>
            <text x={plotX + plotW * .036} y={boxTop - plotH * .2} fontSize={Math.min(h * .038, 30)}
              textAnchor="start" fill={c.inkMuted}>{caption}</text>
          </g>
          <g opacity={clamp((hold - .32) / .3)} textAnchor="end">
            <text x={plotX + plotW} y={boxTop - plotH * .2} fontSize={Math.min(h * .038, 30)}
              fill={c.inkMuted}>{locale === "en" ? "Per screen" : "每屏"} {cycles} {locale === "en" ? " beats" : "拍"}</text>
            <rect x={plotX + plotW - w * .1} y={boxTop - plotH * .1} width={w * .1} height={3} fill={c.accent}/>
          </g>
        </g>
        <g opacity={clamp((hold - .48) / .3) * .6} stroke={c.stroke} strokeWidth={2} fill="none">
          <path d={`M${plotX} ${boxBottom + plotH * .28}h${plotW * .3}`}/>
          <path d={`M${plotX + plotW} ${boxBottom + plotH * .28}h${-plotW * .16}`}/>
        </g>
      </g>
    </svg>
  );
}

export default Preview;