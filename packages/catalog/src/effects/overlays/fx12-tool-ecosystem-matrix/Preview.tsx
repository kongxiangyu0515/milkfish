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
  const { title, tools, rowLabel, colLabel } = parsed.data;
  const cols = 3;
  const rowsN = Math.ceil(tools.length / cols);
  const panelW = Math.min(w * .88, 960);
  const panelH = Math.min(h * .78, 680);
  const panelX = (w - panelW) / 2;
  const panelY = (h - panelH) / 2;
  const gridX = panelX + 116;
  const gridY = panelY + 150;
  const gridW = panelW - 176;
  const gridH = panelH - 260;
  const cellW = gridW / cols;
  const cellH = gridH / Math.max(1, rowsN);
  const tile = Math.min(cellW * .7, cellH * .68);
  const center = (i: number) => ({
    x: gridX + cellW * ((i % cols) + .5),
    y: gridY + cellH * (Math.floor(i / cols) + .5),
  });
  const frame = easeOutCubic(clamp((hold - .64) / .22));
  const link = easeOutCubic(clamp((hold - .4) / .3));
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} textAnchor="middle" fill={c.inkPrimary}>
      <rect width={width} height={height} fill={c.bg}/>
      <g transform={`scale(${scale})`} opacity={easeOutCubic(enter) * (1 - exit ** 2)}>
        <rect x={panelX} y={panelY} width={panelW} height={panelH} rx={28} fill={c.surface} stroke={c.stroke} strokeWidth={2.5}/>
        <text x={panelX + 40} y={panelY + 66} fontSize={34} fontWeight={800} textAnchor="start">{title}</text>
        {Array.from({ length: cols + 1 }, (_, i) => (
          <line key={"v" + i} x1={gridX + cellW * i} y1={gridY} x2={gridX + cellW * i} y2={gridY + cellH * rowsN}
            stroke={c.stroke} strokeWidth={1.4} opacity={.45}/>
        ))}
        {Array.from({ length: rowsN + 1 }, (_, i) => (
          <line key={"h" + i} x1={gridX} y1={gridY + cellH * i} x2={gridX + gridW} y2={gridY + cellH * i}
            stroke={c.stroke} strokeWidth={1.4} opacity={.45}/>
        ))}
        {Array.from({ length: rowsN }, (_, row) => {
          const count = Math.min(cols, tools.length - row * cols);
          if (count < 2) return null;
          const y = gridY + cellH * (row + .5);
          return <line key={"group" + row} x1={gridX + cellW * .5} y1={y}
            x2={lerp(gridX + cellW * .5, gridX + cellW * (count - .5), link)} y2={y}
            stroke={c.accent} strokeWidth={4} strokeLinecap="round" opacity={.55}/>
        })}
        {tools.map((tool, i) => {
          const spot = center(i);
          const pop = easeOutBack(clamp(hold * 3 - i * .16));
          return <g key={tool} opacity={clamp(pop * 1.4)} transform={"translate(" + spot.x + " " + spot.y + ") scale(" + (.72 + .28 * clamp(pop)) + ")"}>
            <rect x={-tile / 2} y={-tile / 2} width={tile} height={tile} rx={tile * .24}
              fill={i < cols ? c.accentSoft : c.surfaceAlt} stroke={i < cols ? c.accent : c.stroke} strokeWidth={2.4}/>
            <Label x={0} y={0} width={tile * .82} size={Math.min(26, tile * .26)}>{tool}</Label>
          </g>;
        })}
        <rect x={gridX - 10} y={gridY - 10} width={Math.min(cols, tools.length) * cellW + 20} height={cellH + 20} rx={20}
          fill="none" stroke={c.accent} strokeWidth={3} opacity={frame} strokeDasharray="10 8"/>
        <text x={gridX - 40} y={gridY + gridH / 2} fontSize={24} fill={c.inkSecondary}
          transform={"rotate(-90 " + (gridX - 40) + " " + (gridY + gridH / 2) + ")"}>{rowLabel}</text>
        <text x={gridX + gridW / 2} y={gridY + cellH * rowsN + 48} fontSize={24} fill={c.inkSecondary}>{colLabel}</text>
        <text x={panelX + panelW - 40} y={panelY + panelH - 36} fontSize={20} fill={c.inkMuted} textAnchor="end">
          {String(tools.length) + (locale === "en" ? " items" : " 项")}
        </text>
      </g>
    </svg>
  );
}

export default Preview;