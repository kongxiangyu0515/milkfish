import React from "react";
import { clamp, easeInOutCubic, easeOutBack, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { fit } from "../../../core/type-layout";
import { paramsSchema, type Params } from "./schema";

export function Preview({ timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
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
  const { action, keys } = parsed.data;
  const n = keys.length;
  const cap = Math.min(w * .13, h * .16, 112);
  const gap = cap * .24;
  const rowW = n * cap + (n - 1) * gap;
  const cardW = Math.min(w * .78, rowW + 130);
  const cardH = Math.min(h * .4, cap * 1.9 + 120);
  const cardX = (w - cardW) / 2;
  const cardY = (h - cardH) / 2 + h * .06;
  const pop = easeOutBack(clamp(enter * 1.5));
  const capY = cardY + cardH * .54;
  const capX = (i: number) => cardX + (cardW - rowW) / 2 + i * (cap + gap);
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} textAnchor="middle" fill={c.inkPrimary}>
      <rect width={width} height={height} fill={c.bg}/>
      <g transform={`scale(${scale})`} opacity={easeOutCubic(enter) * (1 - exit ** 2)}>
        <circle cx={cardX + cardW / 2} cy={cardY + cardH / 2} r={cardW * .56} fill={c.accentSoft} opacity={.45 * pop}/>
        <g transform={"translate(0 " + ((1 - pop) * 60 + exit * 40) + ")"} opacity={clamp(pop * 1.4)}>
          <rect x={cardX} y={cardY} width={cardW} height={cardH} rx={30} fill={c.surface} stroke={c.stroke} strokeWidth={2.5}/>
          <rect x={cardX + 26} y={cardY + 24} width={cardW - 52} height={48} rx={24} fill={c.accentSoft}/>
          <text x={cardX + cardW / 2} y={cardY + 56} fontSize={fit(action, cardW - 80, 28)} fill={c.accent} fontWeight={800}>{action}</text>
          {keys.map((key, i) => {
            const lift = easeOutBack(clamp(enter * 2.4 - .4 - i * .16));
            const press = clamp(1 - Math.abs(hold - (.28 + i * .16) - .07) / .1);
            const dip = easeInOutCubic(press);
            return <g key={key} transform={"translate(" + capX(i) + " " + (capY + (1 - lift) * 40 + dip * 9) + ")"} opacity={clamp(lift * 1.6)}>
              <rect x={0} y={0} width={cap} height={cap} rx={cap * .18}
                fill={dip > .3 ? c.accent : c.surfaceAlt} stroke={dip > .3 ? c.accent : c.stroke} strokeWidth={3}/>
              <rect x={cap * .09} y={cap * .09} width={cap * .82} height={cap * .82} rx={cap * .13}
                fill="none" stroke={dip > .3 ? c.bg : c.stroke} strokeWidth={1.4} opacity={.5}/>
              <text x={cap / 2} y={cap * .62} fontSize={fit(key, cap * .74, 30)} fontWeight={800}
                fill={dip > .3 ? c.bg : c.inkPrimary}>{key}</text>
            </g>;
          })}
          {Array.from({ length: n - 1 }, (_, i) => (
            <text key={"plus-" + i} x={capX(i) + cap + gap / 2} y={capY + cap * .6} fontSize={26}
              fill={c.inkMuted} opacity={clamp(pop * 1.2)}>{"+"}</text>
          ))}
        </g>
      </g>
    </svg>
  );
}

export default Preview;