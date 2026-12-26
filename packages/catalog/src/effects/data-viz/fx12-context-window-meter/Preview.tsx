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
  const { title, used, threshold } = parsed.data;
  const left = w * .1, right = w * .9;
  const barY = tall ? h * .5 : h * .54;
  const barH = Math.min(h * .13, 96);
  const grow = easeOutCubic(clamp((hold - .04) / .66));
  const filled = (right - left) * clamp(used / 100) * grow;
  const limitX = lerp(left, right, clamp(threshold / 100));
  const blink = .35 + .65 * Math.abs(Math.sin(hold * Math.PI * 2));
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} textAnchor="middle" fill={c.inkPrimary}>
      <rect width={width} height={height} fill={c.bg}/>
      <g transform={`scale(${scale})`} opacity={easeOutCubic(enter) * (1 - exit ** 2)}>
        <rect x={w * .05} y={h * .06} width={w * .9} height={h * .88} rx={30} fill={c.surface} stroke={c.stroke}/>
        <Label x={w / 2} y={h * .17} width={w * .7} size={38}>{title}</Label>
        <text x={w / 2} y={tall ? h * .42 : h * .43} fontSize={Math.min(w * .2, h * .17)} fontWeight={800}
          fill={c.accent}>{Math.round(used * grow) + "%"}</text>
        <rect x={left} y={barY - barH / 2} width={right - left} height={barH} rx={barH / 2}
          fill={c.surfaceAlt} stroke={c.stroke} strokeWidth={2}/>
        <rect x={left + (right - left) * clamp(threshold / 100)} y={barY - barH / 2}
          width={(right - left) * (1 - clamp(threshold / 100))} height={barH} rx={barH / 2}
          fill={c.danger} opacity={.16}/>
        <rect x={left} y={barY - barH / 2} width={filled} height={barH} rx={barH / 2} fill={c.accent}/>
        {filled > limitX - left && <rect x={limitX} y={barY - barH / 2} width={filled - (limitX - left)} height={barH}
          rx={Math.min(barH / 2, 10)} fill={c.danger} opacity={.55}/>}
        {Array.from({ length: 11 }, (_, i) => (
          <line key={i} x1={left + (right - left) * i / 10} y1={barY + barH / 2 + 8}
            x2={left + (right - left) * i / 10} y2={barY + barH / 2 + (i % 5 === 0 ? 26 : 16)}
            stroke={c.stroke} strokeWidth={i % 5 === 0 ? 3 : 1.5} opacity={.7}/>
        ))}
        <g opacity={blink}>
          <line x1={limitX} y1={barY - barH / 2 - 34} x2={limitX} y2={barY + barH / 2 + 12}
            stroke={c.danger} strokeWidth={3} strokeDasharray="7 6"/>
          <path d={"M" + (limitX - 14) + " " + (barY - barH / 2 - 34) + "L" + (limitX + 14) + " " + (barY - barH / 2 - 34) +
            "L" + limitX + " " + (barY - barH / 2 - 18) + "Z"} fill={c.danger}/>
        </g>
        <text x={limitX} y={barY + barH / 2 + 56} fontSize={24} fill={c.danger}>{(locale === "en" ? "Threshold " : "阈值 ") + threshold + "%"}</text>
        <text x={left} y={barY + barH / 2 + 56} fontSize={24} fill={c.inkMuted} textAnchor="start">{(locale === "en" ? "Used" : "已用")}</text>
        <text x={right} y={barY + barH / 2 + 56} fontSize={24} fill={c.inkMuted} textAnchor="end">{(locale === "en" ? "Left" : "剩余")}</text>
      </g>
    </svg>
  );
}

export default Preview;