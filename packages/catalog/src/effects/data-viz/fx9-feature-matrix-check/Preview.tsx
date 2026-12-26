import React from "react";
import { clamp, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { paramsSchema, type Params } from "./schema";
import { fit } from "../../talking-head/type-layout";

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
  const { title, plans, features, matrix } = parsed.data;
  const fX = w * .13;
  const colW = (w * .8) / plans.length;
  const colX = (j: number) => w * .2 + colW * (j + .5);
  const first = h * .25, rowH = h * .55 / features.length;
  const sweep = clamp((hold - .05) / .55);
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} textAnchor="middle" fill={c.inkPrimary}>
      <rect width={width} height={height} fill={c.bg}/>
      <g transform={`scale(${scale})`} opacity={easeOutCubic(enter) * (1 - exit ** 2)}>
        <rect x={w * .06} y={h * .06} width={w * .88} height={h * .88} rx={32} fill={c.surface} stroke={c.stroke}/>
        <text x={w / 2} y={h * .13} fontSize={40} fontWeight={700}>{title}</text>
        {plans.map((p, j) => (
          <text key={p} x={colX(j)} y={h * .2} fontSize={fit(p, colW - 20, 30)} fill={c.inkPrimary}>{p}</text>
        ))}
        <path d={`M${w * .09} ${h * .225}h${w * .82}`} stroke={c.stroke} strokeWidth={2}/>
        {features.map((f, i) => {
          const rowY = first + rowH * (i + .5);
          return <g key={f}>
            <rect x={w * .08} y={rowY - rowH * .36} width={w * .84} height={rowH * .72} rx={12}
              fill={i % 2 ? c.surfaceAlt : c.surface} opacity={.9}/>
            <text x={w * .115} y={rowY + 10} fontSize={fit(f, w * .15, 28)} fill={c.inkSecondary}>{f}</text>
            {matrix[i]!.split(",").map((bit, j) => {
              const on = bit === "1";
              const p = clamp(sweep * plans.length - j) * (1 - clamp(i / features.length - sweep * .2));
              return <g key={j} opacity={clamp(p)}>
                {on
                  ? <circle cx={colX(j)} cy={rowY} r={24} fill={c.accentSoft} opacity={.7}/>
                  : null}
                <text x={colX(j)} y={rowY + 12} fontSize={40} fill={on ? c.success : c.inkMuted}>{on ? "✓" : "—"}</text>
              </g>;
            })}
          </g>;
        })}
      </g>
    </svg>
  );
}

export default Preview;
