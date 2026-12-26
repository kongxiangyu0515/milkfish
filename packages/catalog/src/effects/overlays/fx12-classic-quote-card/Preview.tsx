import React from "react";
import { clamp, easeOutBack, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { fit, wrap } from "../../../core/type-layout";
import { paramsSchema, type Params } from "./schema";

export function Preview({ locale, timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const { width, height, viewBox } = getViewport(aspectRatio);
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
  const { quote, author } = parsed.data;
  const cardW = Math.min(w * .82, 920);
  const cardH = Math.min(h * .58, 540);
  const cardX = (w - cardW) / 2;
  const cardY = (h - cardH) / 2;
  const size = Math.min(46, cardW * .06);
  const lines = wrap(quote, Math.floor((cardW * .74) / size));
  const total = Array.from(quote).length;
  const typed = Math.floor(total * clamp((hold - .16) / .4));
  let remaining = typed;
  const mark = easeOutCubic(clamp(enter * 1.6));
  const stamp = easeOutBack(clamp((hold - .7) / .2));
  const drift = (1 - easeOutCubic(enter)) * h * .07 + exit * h * .04;
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} textAnchor="middle" fill={c.inkPrimary}>
      <rect width={width} height={height} fill={c.bg}/>
      <g transform={`scale(${scale})`} opacity={clamp(easeOutCubic(enter) * (1 - exit ** 2))}>
        <g transform={"translate(0 " + drift + ")"}>
          <rect x={cardX} y={cardY} width={cardW} height={cardH} rx={30} fill={c.surface} stroke={c.stroke} strokeWidth={2.5}/>
          <rect x={cardX} y={cardY} width={12} height={cardH} rx={6} fill={c.accent}/>
          <text x={cardX + 56} y={cardY + 118} fontSize={cardH * .34} fill={c.accent} opacity={.26 * mark} textAnchor="start">{"“"}</text>
          {lines.map((line, index) => {
            const visible = Math.max(0, Math.min(Array.from(line).length, remaining));
            remaining -= Array.from(line).length;
            const startY = cardY + cardH * .42 + (index - (lines.length - 1) / 2) * size * 1.5;
            return <text key={index} x={cardX + cardW / 2} y={startY} fontSize={fit(line, cardW * .74, size)}
              fill={c.inkPrimary} fontWeight={800}>{Array.from(line).slice(0, visible).join("")}</text>;
          })}
          <line x1={cardX + cardW * .52} y1={cardY + cardH - 92} x2={cardX + cardW * .92} y2={cardY + cardH - 92}
            stroke={c.stroke} strokeWidth={2} opacity={.6}/>
          <text x={cardX + cardW * .94} y={cardY + cardH - 74} fontSize={24} textAnchor="end" fill={c.inkSecondary}>
            {author}
          </text>
          <g opacity={clamp(stamp * 1.4)} transform={"translate(" + (cardX + cardW - 120) + " " + (cardY + cardH - 150) + ") rotate(-9) scale(" + (.7 + .3 * stamp) + ")"}>
            <circle r={56} fill="none" stroke={c.danger} strokeWidth={4} strokeDasharray="7 6"/>
            <circle r={44} fill="none" stroke={c.danger} strokeWidth={2} opacity={.7}/>
            <text y={10} fontSize={30} fontWeight={800} fill={c.danger}>{(locale === "en" ? "Quote" : "金句")}</text>
          </g>
        </g>
      </g>
    </svg>
  );
}

export default Preview;