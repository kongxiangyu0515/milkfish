import React from "react";
import { clamp, easeOutCubic, resolvePhaseProgress, staggerProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { fit, wrap } from "../../talking-head/type-layout";
import { paramsSchema, type Params } from "./schema";

export function Preview({ locale, timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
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
  const { quote, source, role } = parsed.data;
  const cardW = tall ? w * .84 : w * .74;
  const cardH = tall ? h * .5 : h * .6;
  const x = (w - cardW) / 2, y = tall ? h * .27 : h * .2;
  const size = tall ? 40 : 46;
  const lines = wrap(quote, (cardW - 150) / size).slice(0, 4);
  const initial = Array.from(source)[0] ?? "·";
  const lineH = size * 1.4;
  const textTop = y + cardH * .38;
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} textAnchor="middle" fill={c.inkPrimary}>
      <rect width={width} height={height} fill={c.bg}/>
      <g transform={`scale(${scale})`} opacity={easeOutCubic(enter) * (1 - exit ** 2)}>
        <rect x={w * .05} y={h * .06} width={w * .9} height={h * .88} rx={32} fill={c.bg}/>
        <rect x={x} y={y} width={cardW} height={cardH} rx={30} fill={c.surface} stroke={c.stroke} strokeWidth={2}/>
        <rect x={x} y={y} width={12} height={cardH} rx={6} fill={c.accent}/>
        <text x={x + 84} y={y + 118} fontSize={150} fontWeight={900} fill={c.accent} opacity={.22}>“</text>
        <g>
          {lines.map((line, i) => {
            const p = staggerProgress(hold, i, Math.max(2, lines.length), .5);
            return <text key={i} x={x + 74} y={textTop + lineH * i + (1 - easeOutCubic(p)) * 18}
              fontSize={size} fill={c.inkPrimary} textAnchor="start"
              opacity={clamp(p * 3)}>{line}</text>;
          })}
        </g>
        <g transform={`translate(${x + 74} ${y + cardH - 96})`} opacity={clamp((hold - .45) / .25)}>
          <circle cx={34} cy={0} r={36} fill={c.accentSoft} stroke={c.accent} strokeWidth={3}/>
          <text x={34} y={13} fontSize={34} fontWeight={900} fill={c.accent}>{initial}</text>
          <text x={92} y={-6} fontSize={32} textAnchor="start" fill={c.inkPrimary}>{source}</text>
          <text x={92} y={32} fontSize={24} textAnchor="start" fill={c.inkMuted}>{role}</text>
        </g>
        <rect x={x + 74} y={y + cardH - 34} width={(cardW - 148) * easeOutCubic(clamp((hold - .6) / .3))} height={7}
          rx={3.5} fill={c.accent}/>
        <text x={x + cardW - 46} y={y + 52} fontSize={26} fill={c.inkMuted} opacity={.9}>{locale === "en" ? "Quote" : "引用"}</text>
      </g>
    </svg>
  );
}

export default Preview;