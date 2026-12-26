import React from "react";
import { clamp, easeInCubic, easeOutBack, easeOutCubic, resolvePhaseProgress, staggerProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { paramsSchema, defaultParams, type Params } from "./schema";

const slots = [
  { x: -0.62, y: -0.78, dir: -1 }, { x: 0.62, y: -0.62, dir: 1 },
  { x: -0.7, y: -0.12, dir: -1 }, { x: 0.7, y: 0.06, dir: 1 },
];

export function Preview({ locale, timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const { width, height, viewBox, isPortrait: tall } = getViewport(aspectRatio);
  const scale = Math.min(width, height) / 1000;
  const w = width / scale, h = height / scale;
  const c = palette.tokens;
  const { enterProgress: enter, holdProgress: hold, exitProgress: exit } = resolvePhaseProgress(timeMs, durationMs, timing);
  const parsed = paramsSchema.safeParse(params);
  if (!parsed.success) return <svg viewBox={viewBox} className={className}>
    <rect width={width} height={height} fill={c.bg} />
    <text x={width / 2} y={height / 2} textAnchor="middle" fontSize={32} fill={c.inkPrimary}>No data</text>
  </svg>;
  const { product, tags } = parsed.data;

  const boxW = Math.min(w * 0.52, tall ? w * 0.66 : w * 0.44);
  const boxH = boxW * 0.62;
  const cx = w / 2, cy = h * (tall ? 0.62 : 0.64);
  const boxX = cx - boxW / 2, boxY = cy - boxH / 2;
  const fade = easeOutCubic(enter) * (1 - clamp(exit) ** 2);
  const lid = easeOutCubic(clamp((enter - 0.05) / 0.5));
  const close = clamp(exit);
  const lidAngle = -11 * lid * (1 - close);
  const lidLift = (tall ? 44 : 34) * lid * (1 - close);
  const fontSize = tall ? 24 : 22;
  const clock = clamp(timeMs, 0, durationMs) / 1000;

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} fill={c.inkPrimary}>
      <rect width={width} height={height} fill={c.bg} />
      <g transform={`scale(${scale})`} opacity={fade}>
        <ellipse cx={cx} cy={cy + boxH * 0.58} rx={boxW * 0.52} ry={boxH * 0.12} fill={c.stroke} opacity={0.18} />
        <g opacity={clamp(enter * 1.5)}>
          <rect x={boxX} y={boxY} width={boxW} height={boxH} rx={14} fill={c.surface} stroke={c.stroke} strokeWidth={2.6} />
          <rect x={boxX} y={boxY + boxH * 0.3} width={boxW} height={boxH * 0.16} fill={c.accent} opacity={0.16} />
          <text x={cx} y={boxY + boxH * 0.72} fontSize={tall ? 26 : 23} fontWeight={800} fill={c.inkPrimary} textAnchor="middle">{product}</text>
          <g transform={`translate(${cx} ${boxY}) rotate(${lidAngle}) translate(0 ${-lidLift})`}>
            <rect x={-boxW * 0.51} y={-boxH * 0.12} width={boxW * 1.02} height={boxH * 0.13} rx={8} fill={c.surfaceAlt} stroke={c.stroke} strokeWidth={2.2} />
            <rect x={-boxW * 0.22} y={-boxH * 0.085} width={boxW * 0.44} height={5} rx={2.5} fill={c.accent} opacity={0.6} />
          </g>
        </g>
        {tags.map((tag, i) => {
          const slot = slots[i] ?? slots[slots.length - 1]!;
          const p = easeOutBack(clamp(staggerProgress(clamp(hold * 2.4), i, tags.length, 0.42)));
          const retract = easeInCubic(clamp((exit - 0.1) / 0.8));
          const tx = cx + boxW * slot.x * (0.55 + 0.45 * p) * (1 - retract);
          const ty = cy + boxH * slot.y * (0.55 + 0.45 * p) * (1 - retract);
          const bob = Math.sin(clock * 2.6 + i * 1.4) * 4 * p * (1 - retract);
          const tagW = Math.max(tall ? 148 : 132, (Array.from(tag).length + 2.2) * fontSize);
          const tagH = tall ? 56 : 50;
          const edgeX = boxX + (slot.dir > 0 ? boxW : 0);
          const edgeY = boxY + boxH * (0.2 + (i % 2) * 0.14);
          const tagEdgeX = tx + (slot.dir > 0 ? -tagW * 0.42 : tagW * 0.42);
          const tagEdgeY = ty + bob;
          return (
            <g key={tag} opacity={clamp(p * 1.5) * (1 - clamp((exit - 0.6) / 0.4))}>
              <line x1={edgeX} y1={edgeY} x2={tagEdgeX} y2={tagEdgeY + tagH * 0.1}
                stroke={c.accent} strokeWidth={2} strokeDasharray="6 8" opacity={0.5 * p} />
              <circle cx={edgeX} cy={edgeY} r={7} fill={c.accent} opacity={0.9 * p} />
              <g transform={`translate(${tx - tagW / 2} ${ty - tagH / 2 + bob})`}>
                <rect width={tagW} height={tagH} rx={tagH / 2} fill={c.surface} stroke={c.accent} strokeWidth={2.2} />
                <circle cx={tagH * 0.42} cy={tagH / 2} r={tagH * 0.14} fill={c.accentSoft} />
                <circle cx={tagH * 0.42} cy={tagH / 2} r={tagH * 0.06} fill={c.accent} />
                <text x={tagH * 0.82} y={tagH * 0.62} fontSize={fontSize} fontWeight={800} fill={c.inkPrimary} textAnchor="start">{tag}</text>
              </g>
            </g>
          );
        })}
        <g opacity={clamp((hold - 0.55) / 0.25) * (1 - close)}>
          <rect x={cx - (tall ? 170 : 150)} y={cy + boxH * 0.72} width={tall ? 340 : 300} height={tall ? 46 : 40} rx={tall ? 23 : 20} fill={c.accent} opacity={0.14} />
          <text x={cx} y={cy + boxH * 0.72 + (tall ? 30 : 27)} fontSize={tall ? 23 : 20} fontWeight={800} fill={c.accent} textAnchor="middle">{locale === "en" ? "Try it out of the box" : "开箱即刻体验"}</text>
        </g>
      </g>
    </svg>
  );
}

export default Preview;