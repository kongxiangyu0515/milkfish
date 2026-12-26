import React from "react";
import { clamp, easeOutCubic, resolvePhaseProgress, staggerProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { fit } from "../../talking-head/type-layout";
import { split } from "../fields";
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
  const { title, tiers, highlight } = parsed.data;
  const rows = tiers.map((row, i) => {
    const [name, price, note] = split(row);
    return { name: name!, price: price!, note: note!, on: i + 1 === highlight };
  });
  const cardW = tall ? w * .8 : (w * .78) / 3.35;
  const cardH = tall ? h * .195 : h * .56;
  const gapX = tall ? 0 : (w * .78 - cardW * 3) / 4;
  const gapY = tall ? h * .035 : 0;
  const left = tall ? w * .1 : (w - cardW * 3 - gapX * 2) / 2;
  const top = tall ? h * .26 : h * .26;
  const center = (i: number) => tall
    ? { x: w / 2, y: top + (cardH + gapY) * i + cardH / 2 }
    : { x: left + (cardW + gapX) * i + cardW / 2, y: top + cardH / 2 };
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} textAnchor="middle" fill={c.inkPrimary}>
      <rect width={width} height={height} fill={c.bg}/>
      <g transform={`scale(${scale})`} opacity={easeOutCubic(enter) * (1 - exit ** 2)}>
        <rect x={w * .05} y={h * .06} width={w * .9} height={h * .88} rx={32} fill={c.surface} stroke={c.stroke}/>
        <text x={w / 2} y={h * .145} fontSize={42} fontWeight={700}>{title}</text>
        {rows.map((tier, i) => {
          const p = easeOutCubic(staggerProgress(hold, i, 3, .5));
          const { x, y } = center(i);
          const lift = (1 - p) * 70 - (tier.on ? 24 * p : 0);
          return <g key={tier.name} transform={`translate(${x} ${y + lift})`} opacity={clamp(p * 2.4)}>
            <rect x={-cardW / 2} y={-cardH / 2} width={cardW} height={cardH} rx={24}
              fill={tier.on ? c.accentSoft : c.surfaceAlt}
              stroke={tier.on ? c.accent : c.stroke} strokeWidth={tier.on ? 5 : 2}/>
            {tier.on && <g transform={`translate(0 ${-cardH / 2})`}>
              <rect x={-74} y={-26} width={148} height={52} rx={26} fill={c.accent}/>
              <text y={11} fontSize={28} fontWeight={900} fill={c.bg}>{locale === "en" ? "Pick" : "推荐"}</text>
            </g>}
            <text y={-cardH / 2 + 84} fontSize={fit(tier.name, cardW - 40, 34)} fill={c.inkSecondary}>{tier.name}</text>
            <text y={8} fontSize={fit(tier.price, cardW - 30, 50)} fontWeight={900}
              fill={tier.on ? c.accent : c.inkPrimary} opacity={clamp(p * 2 - .6)}>{tier.price}</text>
            <g opacity={clamp(p * 2 - .9)}>
              <path d={`M${-cardW * .3} ${cardH * .16}H${cardW * .3}`} stroke={c.stroke} strokeWidth={2}/>
              <circle cx={-cardW * .3} cy={cardH * .3} r={13} fill={c.success} opacity={.22}/>
              <path d={`M${-cardW * .34} ${cardH * .3}l9 8l15 -17`} fill="none" stroke={c.success} strokeWidth={4}
                strokeLinecap="round" strokeLinejoin="round"/>
              <text x={cardW * .04} y={cardH * .32} fontSize={fit(tier.note, cardW - 120, 27)}
                fill={c.inkSecondary}>{tier.note}</text>
            </g>
          </g>;
        })}
      </g>
    </svg>
  );
}

export default Preview;