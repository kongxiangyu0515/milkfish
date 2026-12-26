import React, { useId } from "react";
import { clamp, easeInOutCubic, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { Scene } from "../Scene";
import { paramsSchema, type Params } from "./schema";

export function Preview({ timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  // useId stays above the early return so the hook order never changes.
  const uid = "fx12ap" + useId().replace(/[^a-zA-Z0-9]/g, "");
  const { width, height, viewBox } = getViewport(aspectRatio);
  const scale = Math.min(width, height) / 1000;
  const w = width / scale, h = height / scale;
  const c = palette.tokens;
  const phase = resolvePhaseProgress(timeMs, durationMs, timing);
  const parsed = paramsSchema.safeParse(params);
  if (!parsed.success) return <svg viewBox={viewBox} className={className}>
    <rect width={width} height={height} fill={c.bg}/>
    <text x={width / 2} y={height / 2} textAnchor="middle" fontSize={32} fill={c.inkPrimary}>No data</text>
  </svg>;
  const { blades, focusX, focusY } = parsed.data;
  const p = phase.rawProgress;
  const cx = w * focusX / 100;
  const cy = h * focusY / 100;
  const maxR = Math.max(cx, w - cx, cy, h - cy) * 1.45 + 40;
  const hole = p < .5
    ? maxR * (1 - easeInOutCubic(clamp(p * 2)))
    : maxR * easeInOutCubic(clamp((p - .5) * 2));
  const rimR = Math.max(.6, hole);
  const reveal = p > .5 ? hole : 0;
  const spin = (1 - hole / maxR) * 18;
  const step = 360 / blades;
  const point = (radius: number, deg: number) => {
    const angle = deg * Math.PI / 180;
    return { x: cx + Math.cos(angle) * radius, y: cy + Math.sin(angle) * radius };
  };
  const sector = (inner: number, outer: number, a1: number, a2: number) => {
    const p1 = point(inner, a1), p2 = point(inner, a2), p3 = point(outer, a2), p4 = point(outer, a1);
    return "M" + p1.x + " " + p1.y + "A" + inner + " " + inner + " 0 0 1 " + p2.x + " " + p2.y +
      "L" + p3.x + " " + p3.y + "A" + outer + " " + outer + " 0 0 0 " + p4.x + " " + p4.y + "Z";
  };
  const clipId = uid + "hole";
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} textAnchor="middle" fill={c.inkPrimary}>
      <defs>
        <clipPath id={clipId}>
          <circle cx={cx} cy={cy} r={Math.max(0.01, reveal)}/>
        </clipPath>
      </defs>
      <rect width="100%" height="100%" fill={c.bg}/>
      <g transform={`scale(${scale})`}>
        <Scene w={w} h={h} tokens={c} incoming={false} label="SCENE A"/>
        <g clipPath={"url(#" + clipId + ")"}>
          <Scene w={w} h={h} tokens={c} incoming label="SCENE B"/>
        </g>
        {Array.from({ length: blades }, (_, i) => {
          const a1 = i * step + spin;
          const a2 = a1 + step + .8;
          return <path key={"blade-" + i} d={sector(Math.max(0.4, hole), maxR, a1, a2)}
            fill={i % 2 ? c.surface : c.surfaceAlt} stroke={c.stroke} strokeWidth={1.5} opacity={.98}/>;
        })}
        <circle cx={cx} cy={cy} r={rimR} fill="none" stroke={c.accent} strokeWidth={4} opacity={.9}/>
        <circle cx={cx} cy={cy} r={rimR + 22} fill="none" stroke={c.highlight} strokeWidth={2}
          strokeDasharray="4 12" opacity={.55}/>
        <circle cx={cx} cy={cy} r={rimR + 58} fill="none" stroke={c.stroke} strokeWidth={1.4}
          opacity={.35 * easeOutCubic(clamp(p * 2))}/>
        <path d={"M" + (cx - 26) + " " + cy + "H" + (cx - 8) + "M" + (cx + 8) + " " + cy + "H" + (cx + 26) + "M" + cx + " " + (cy - 26) + "V" + (cy - 8) + "M" + cx + " " + (cy + 8) + "V" + (cy + 26)}
          stroke={c.accent} strokeWidth={2.4} opacity={clamp(1 - Math.abs(p - .5) * 6) * .9}/>
        <rect width={w} height={h} fill={c.bg} opacity={clamp((.5 - Math.abs(p - .5)) * 1.4) * .25}/>
      </g>
    </svg>
  );
}

export default Preview;