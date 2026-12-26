import React from "react";
import { clamp, easeOutCubic, lerp, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { Label } from "../Label";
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
  const { title, inputs, outputs } = parsed.data;
  const rows = Math.max(inputs.length, outputs.length);
  const boxW = tall ? w * .34 : w * .27;
  const boxH = Math.max(52, Math.min(h * .11, h * .46 / rows - 16));
  const leftX = w * .06;
  const rightX = w - w * .06 - boxW;
  const top = h * .26;
  const slot = (h * .46) / rows;
  const rowY = (i: number) => top + slot * (i + .5);
  const procX = w / 2, procY = tall ? h * .53 : h * .5;
  const procR = Math.min(w * .1, h * .1);
  const spin = hold * 360;
  const head = (x: number, y: number, dx: number, dy: number, size: number) => {
    const angle = Math.atan2(dy, dx);
    return "M" + x + " " + y +
      "L" + (x - size * Math.cos(angle - .52)) + " " + (y - size * Math.sin(angle - .52)) +
      "L" + (x - size * Math.cos(angle + .52)) + " " + (y - size * Math.sin(angle + .52)) + "Z";
  };
  const arrow = (x1: number, y1: number, x2: number, y2: number, p: number, tone: string) => {
    const ex = lerp(x1, x2, p), ey = lerp(y1, y2, p);
    return <g>
      <line x1={x1} y1={y1} x2={ex} y2={ey} stroke={tone} strokeWidth={4} strokeLinecap="round"/>
      {p > .06 && <path d={head(ex, ey, x2 - x1, y2 - y1, 14)} fill={tone}/>}
    </g>;
  };
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} textAnchor="middle" fill={c.inkPrimary}>
      <rect width={width} height={height} fill={c.bg}/>
      <g transform={`scale(${scale})`} opacity={easeOutCubic(enter) * (1 - exit ** 2)}>
        <rect x={w * .05} y={h * .06} width={w * .9} height={h * .88} rx={30} fill={c.surface} stroke={c.stroke}/>
        <Label x={w / 2} y={h * .14} width={w * .74} size={36}>{title}</Label>
        {inputs.map((name, i) => {
          const p = easeOutCubic(clamp(hold * 2.4 - i * .16));
          return <g key={"in-" + name}>
            <rect x={leftX} y={rowY(i) - boxH / 2} width={boxW} height={boxH} rx={boxH * .28}
              fill={c.surfaceAlt} stroke={c.stroke} strokeWidth={2}/>
            <Label x={leftX + boxW / 2} y={rowY(i)} width={boxW * .86} size={24}>{name}</Label>
            {arrow(leftX + boxW + 6, rowY(i), procX - procR - 8, procY, p, c.accent)}
          </g>;
        })}
        {outputs.map((name, i) => {
          const p = easeOutCubic(clamp((hold - .36) * 2.6 - i * .16));
          const lit = clamp((hold - .34) * 4 - i * .2);
          return <g key={"out-" + name}>
            <rect x={rightX} y={rowY(i) - boxH / 2} width={boxW} height={boxH} rx={boxH * .28}
              fill={lit > .4 ? c.accentSoft : c.surfaceAlt} stroke={lit > .4 ? c.accent : c.stroke} strokeWidth={2}/>
            <Label x={rightX + boxW / 2} y={rowY(i)} width={boxW * .86} size={24}>{name}</Label>
            {arrow(procX + procR + 8, procY, rightX - 6, rowY(i), p, lit > .4 ? c.accent : c.stroke)}
          </g>;
        })}
        <g transform={"translate(" + procX + " " + procY + ")"}>
          <circle r={procR} fill={c.accentSoft} stroke={c.accent} strokeWidth={3}/>
          <g transform={"rotate(" + spin + ")"} stroke={c.accent} strokeWidth={4} fill="none" strokeLinecap="round">
            <path d={"M" + procR * .44 + " 0H" + procR * .7}/>
            <path d={"M" + -procR * .44 + " 0H" + -procR * .7}/>
            <path d={"M0 " + procR * .44 + "V" + procR * .7}/>
            <path d={"M0 " + -procR * .44 + "V" + -procR * .7}/>
          </g>
          <text y={procR * .16} fontSize={Math.min(26, procR * .4)} fontWeight={800} fill={c.inkPrimary}>{(locale === "en" ? "Process" : "处理")}</text>
        </g>
      </g>
    </svg>
  );
}

export default Preview;