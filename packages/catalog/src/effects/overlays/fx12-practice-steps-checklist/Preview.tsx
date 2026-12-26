import React from "react";
import { clamp, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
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
  const { title, steps } = parsed.data;
  const n = steps.length;
  const panelW = Math.min(w * .9, 980);
  const panelH = Math.min(h * .8, 700);
  const panelX = (w - panelW) / 2;
  const panelY = (h - panelH) / 2;
  const run = clamp((hold - .06) / .56) * n;
  const done = clamp(run);
  const rowH = Math.min((panelH - 170) / n, 76);
  const gap = 10;
  const listTop = panelY + 128;
  const listX = panelX + 46;
  const rowW = panelW * .56;
  const ringCx = panelX + panelW * .8;
  const ringCy = panelY + panelH * .55;
  const ringR = Math.min(panelW * .13, panelH * .2);
  const ratio = done / n;
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} textAnchor="middle" fill={c.inkPrimary}>
      <rect width={width} height={height} fill={c.bg}/>
      <g transform={`scale(${scale})`} opacity={easeOutCubic(enter) * (1 - exit ** 2)}>
        <rect x={panelX} y={panelY} width={panelW} height={panelH} rx={28} fill={c.surface} stroke={c.stroke} strokeWidth={2.5}/>
        <text x={listX} y={panelY + 72} fontSize={36} fontWeight={800} textAnchor="start">{title}</text>
        <line x1={listX + 12} y1={listTop + rowH / 2} x2={listX + 12} y2={listTop + (n - 1) * (rowH + gap) + rowH / 2}
          stroke={c.surfaceAlt} strokeWidth={6} strokeLinecap="round"/>
        <line x1={listX + 12} y1={listTop + rowH / 2} x2={listX + 12}
          y2={listTop + rowH / 2 + Math.max(0, done - 1) * (rowH + gap)}
          stroke={c.accent} strokeWidth={6} strokeLinecap="round"/>
        {steps.map((step, i) => {
          const tick = easeOutCubic(clamp(run - i));
          const settle = easeOutCubic(clamp(hold * 2.4 - i * .12));
          const y = listTop + i * (rowH + gap);
          return <g key={step} opacity={settle}>
            <rect x={listX + 40} y={y} width={rowW} height={rowH} rx={rowH * .26}
              fill={tick > .6 ? c.accentSoft : c.surfaceAlt} stroke={tick > .6 ? c.accent : c.stroke} strokeWidth={2}/>
            <circle cx={listX + 12} cy={y + rowH / 2} r={13} fill={tick > .6 ? c.success : c.surface}
              stroke={tick > .6 ? c.success : c.stroke} strokeWidth={3}/>
            {tick > .6 && <path d={"M" + (listX + 4) + " " + (y + rowH / 2) + "l6 7l11 -13"} fill="none"
              stroke={c.bg} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round"/>}
            <text x={listX + 34} y={y + rowH / 2 + 8} fontSize={20} fill={c.inkMuted} textAnchor="start">
              {String(i + 1).padStart(2, "0")}
            </text>
            <Label x={listX + 40 + rowW / 2 + 22} y={y + rowH / 2} width={rowW * .74} size={26}>{step}</Label>
          </g>;
        })}
        <circle cx={ringCx} cy={ringCy} r={ringR} fill="none" stroke={c.surfaceAlt} strokeWidth={18}/>
        <circle cx={ringCx} cy={ringCy} r={ringR} fill="none" stroke={c.accent} strokeWidth={18}
          strokeLinecap="round" pathLength={1000} strokeDasharray="1000"
          strokeDashoffset={1000 * (1 - clamp(ratio))} transform={"rotate(-90 " + ringCx + " " + ringCy + ")"}/>
        <text x={ringCx} y={ringCy + ringR * .16} fontSize={ringR * .5} fontWeight={800} fill={c.inkPrimary}>
          {String(Math.round(done)) + "/" + String(n)}
        </text>
        <text x={ringCx} y={ringCy + ringR * .52} fontSize={20} fill={c.inkMuted}>{(locale === "en" ? "Done" : "已完成")}</text>
      </g>
    </svg>
  );
}

export default Preview;