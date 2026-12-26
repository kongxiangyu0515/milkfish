import React from "react";
import { clamp, easeOutCubic, lerp, resolvePhaseProgress, staggerProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { fit } from "../../talking-head/type-layout";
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
  const { title, labels } = parsed.data;
  const cx = w / 2, cy = h * .56;
  const dw = Math.min(w * .28, h * .3), dh = dw * 1.9, rad = dw * .17;
  const n = labels.length, rows = Math.ceil(n / 2);
  const gapX = w * .15, chipW = Math.min(w * .24, h * .3), chipH = 64;
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} textAnchor="middle" fill={c.inkPrimary}>
      <rect width={width} height={height} fill={c.bg}/>
      <g transform={`scale(${scale})`} opacity={easeOutCubic(enter) * (1 - exit ** 2)}>
        <rect x={w * .06} y={h * .06} width={w * .88} height={h * .88} rx={32} fill={c.surface} stroke={c.stroke}/>
        <text x={w / 2} y={h * .14} fontSize={40} fontWeight={700}>{title}</text>
        <g>
          <rect x={cx - dw / 2} y={cy - dh / 2} width={dw} height={dh} rx={rad} fill={c.surfaceAlt}
            stroke={c.stroke} strokeWidth={5}/>
          <rect x={cx - dw * .39} y={cy - dh * .4} width={dw * .78} height={dh * .8} rx={dw * .08} fill={c.bg}/>
          <rect x={cx - dw * .1} y={cy - dh / 2 + 16} width={dw * .2} height={7} rx={3.5} fill={c.stroke}/>
          <circle cx={cx} cy={cy + dh * .44} r={dw * .07} fill="none" stroke={c.stroke} strokeWidth={3}/>
        </g>
        {labels.map((label, i) => {
          const side = i % 2 ? 1 : -1;
          const row = Math.floor(i / 2);
          const off = (row - (rows - 1) / 2) * (h * .17);
          const ax = cx + side * dw / 2, ay = cy + off;
          const chipCx = cx + side * (dw / 2 + gapX);
          const inner = chipCx - side * chipW / 2;
          const p = easeOutCubic(staggerProgress(hold, i, n, .58));
          const ex = lerp(ax, inner, p);
          return <g key={i}>
            <path d={`M${ax} ${ay} H${ex}`} stroke={c.accent} strokeWidth={3} fill="none" opacity={clamp(p * 4)}/>
            <circle cx={ax} cy={ay} r={10 + 12 * clamp(p * 2)} fill={c.accent} opacity={p > 0 ? 1 : 0}/>
            <text x={ax} y={ay + 7} fontSize={20} fontWeight={900} fill={c.bg} opacity={clamp(p * 2 - 1)}>{String(i + 1)}</text>
            <g opacity={clamp(p * 2 - .6)} transform={`translate(${chipCx} ${ay})`}>
              <rect x={-chipW / 2} y={-chipH / 2} width={chipW} height={chipH} rx={chipH / 2}
                fill={c.accentSoft} stroke={c.accent} strokeWidth={2}/>
              <text y={9} fontSize={fit(label, chipW - 36, 28)}>{label}</text>
            </g>
          </g>;
        })}
      </g>
    </svg>
  );
}

export default Preview;