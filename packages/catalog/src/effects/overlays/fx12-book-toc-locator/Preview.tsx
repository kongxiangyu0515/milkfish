import React from "react";
import { clamp, easeOutBack, easeOutCubic, lerp, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { Label } from "../../data-viz/Label";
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
  const { book, chapters, current } = parsed.data;
  const n = chapters.length;
  const panelW = Math.min(w * .72, 780);
  const panelH = Math.min(h * .78, 700);
  const panelX = (w - panelW) / 2;
  const panelY = (h - panelH) / 2;
  const rowH = Math.min((panelH - 150) / n, 80);
  const top = panelY + 130;
  const spineX = panelX + 96;
  const rowAt = (i: number) => top + rowH * i;
  const slide = easeOutCubic(clamp(hold * 1.35));
  const ribbonY = lerp(rowAt(0), rowAt(Math.min(n - 1, current - 1)), slide);
  const page = 12 + (current - 1) * 18;
  const pageJump = easeOutBack(clamp((hold - .66) / .2));
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} textAnchor="middle" fill={c.inkPrimary}>
      <rect width={width} height={height} fill={c.bg}/>
      <g transform={`scale(${scale})`} opacity={easeOutCubic(enter) * (1 - exit ** 2)}>
        <rect x={panelX} y={panelY} width={panelW} height={panelH} rx={28} fill={c.surface} stroke={c.stroke} strokeWidth={2.5}/>
        <rect x={panelX} y={panelY} width={panelW} height={86} rx={28} fill={c.surfaceAlt}/>
        <text x={panelX + 40} y={panelY + 56} fontSize={34} fontWeight={800} textAnchor="start">{book}</text>
        <text x={panelX + panelW - 40} y={panelY + 56} fontSize={24} textAnchor="end" fill={c.inkMuted}>{(locale === "en" ? "Contents" : "目录")}</text>
        <line x1={spineX} y1={rowAt(0)} x2={spineX} y2={rowAt(n - 1) + rowH * .7}
          stroke={c.stroke} strokeWidth={3} strokeLinecap="round"/>
        {chapters.map((chapter, i) => {
          const active = i === current - 1;
          const lit = active ? easeOutCubic(clamp((hold - .34) * 3)) : 0;
          const reveal = easeOutCubic(clamp(hold * 2.6 - i * .12));
          return <g key={chapter} opacity={reveal}>
            <rect x={panelX + 40} y={rowAt(i) - rowH * .3} width={panelW - 80} height={rowH * .74} rx={18}
              fill={active ? c.accentSoft : c.surfaceAlt} opacity={active ? .35 + .65 * lit : .55}/>
            <circle cx={spineX} cy={rowAt(i) + rowH * .06} r={active ? 12 : 8}
              fill={active ? c.accent : c.stroke} stroke={c.surface} strokeWidth={3}/>
            <Label x={panelX + 40 + (panelW - 80) / 2} y={rowAt(i) + rowH * .1}
              width={panelW * .46} size={28}>{chapter}</Label>
          </g>;
        })}
        <g transform={"translate(0 " + (ribbonY - rowAt(0)) + ")"}>
          <path d={"M" + (spineX - 30) + " " + rowAt(0) + "H" + (spineX - 4) + "V" + (rowAt(0) + rowH * .62) +
            "L" + (spineX - 17) + " " + (rowAt(0) + rowH * .48) + "L" + (spineX - 30) + " " + (rowAt(0) + rowH * .62) + "Z"}
            fill={c.accent}/>
          <circle cx={spineX - 17} cy={rowAt(0) + rowH * .26} r={5} fill={c.bg}/>
        </g>
        <g opacity={clamp(pageJump * 1.4)} transform={"translate(" + (panelX + panelW - 70) + " " + (rowAt(current - 1) + rowH * .08) + ") scale(" + (.7 + .3 * pageJump) + ")"}>
          <rect x={-56} y={-26} width={112} height={52} rx={16} fill={c.accent}/>
          <text y={9} fontSize={24} fontWeight={800} fill={c.bg}>{String(page)}</text>
        </g>
        <text x={panelX + panelW - 40} y={panelY + panelH - 40} fontSize={20} textAnchor="end" fill={c.inkMuted}>
          {String(current) + " / " + String(n)}
        </text>
      </g>
    </svg>
  );
}

export default Preview;