import React from "react";
import { clamp, easeOutBack, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { fit } from "../../../core/type-layout";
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
  const { beforeLabel, afterLabel, beforeHours, afterHours } = parsed.data;
  const maxHours = Math.max(beforeHours, afterHours, .5);
  const base = h * .74, top = h * .28;
  const plotH = base - top;
  const barW = Math.min(w * .13, 130);
  const beforeX = w * .38 - barW / 2;
  const afterX = w * .62 - barW / 2;
  const growBefore = easeOutCubic(clamp(hold * 3.2));
  const growAfter = easeOutCubic(clamp((hold - .28) * 3.2));
  const beforeH = plotH * (beforeHours / maxHours) * growBefore;
  const afterH = plotH * (afterHours / maxHours) * growAfter;
  const saved = Math.max(0, beforeHours - afterHours);
  const savedText = (Number.isInteger(saved) ? String(saved) : saved.toFixed(1)) + (locale === "en" ? " h" : " 小时");
  const badge = easeOutBack(clamp((hold - .62) / .18));
  const format = (value: number) => (Number.isInteger(value) ? String(value) : value.toFixed(1));
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} textAnchor="middle" fill={c.inkPrimary}>
      <rect width={width} height={height} fill={c.bg}/>
      <g transform={`scale(${scale})`} opacity={easeOutCubic(enter) * (1 - exit ** 2)}>
        <rect x={w * .06} y={h * .08} width={w * .88} height={h * .8} rx={28} fill={c.surface} stroke={c.stroke} strokeWidth={2.5}/>
        <text x={w / 2} y={h * .17} fontSize={32} fill={c.inkSecondary}>{(locale === "en" ? "Time comparison" : "耗时对比")}</text>
        <line x1={w * .16} y1={base} x2={w * .84} y2={base} stroke={c.stroke} strokeWidth={3} strokeDasharray="8 8"/>
        {[.25, .5, .75].map(f => (
          <line key={f} x1={w * .16} y1={base - plotH * f} x2={w * .84} y2={base - plotH * f}
            stroke={c.stroke} strokeWidth={1.2} opacity={.35}/>
        ))}
        <rect x={beforeX} y={base - beforeH} width={barW} height={beforeH} rx={barW * .16}
          fill={c.surfaceAlt} stroke={c.stroke} strokeWidth={2.5}/>
        <rect x={beforeX + barW * .18} y={base - beforeH + 8} width={barW * .64} height={barW * .14} rx={6} fill={c.danger} opacity={.55}/>
        <rect x={afterX} y={base - afterH} width={barW} height={afterH} rx={barW * .16}
          fill={c.accent} stroke={c.accent} strokeWidth={2.5}/>
        <rect x={afterX + barW * .18} y={base - afterH + 8} width={barW * .64} height={barW * .14} rx={6} fill={c.bg} opacity={.6}/>
        <text x={beforeX + barW / 2} y={base - beforeH - 26} fontSize={30} fontWeight={800} fill={c.inkPrimary}>
          {format(beforeHours) + (locale === "en" ? " h" : " 小时")}
        </text>
        <text x={afterX + barW / 2} y={base - afterH - 26} fontSize={30} fontWeight={800} fill={c.accent}>
          {format(afterHours) + (locale === "en" ? " h" : " 小时")}
        </text>
        <text x={beforeX + barW / 2} y={base + 44} fontSize={26} fill={c.inkSecondary}>{beforeLabel}</text>
        <text x={afterX + barW / 2} y={base + 44} fontSize={26} fill={c.inkSecondary}>{afterLabel}</text>
        <g opacity={clamp(badge * 1.4)} transform={"translate(" + (w / 2) + " " + (base - afterH - 70 + (1 - badge) * 24) + ") scale(" + (.7 + .3 * badge) + ")"}>
          <rect x={-150} y={-34} width={300} height={68} rx={34} fill={c.accentSoft} stroke={c.highlight} strokeWidth={3}/>
          <text y={-4} fontSize={20} fill={c.accent}>{(locale === "en" ? "Saved" : "省下")}</text>
          <text y={22} fontSize={fit(savedText, 240, 28)} fontWeight={800} fill={c.accent}>{savedText}</text>
        </g>
      </g>
    </svg>
  );
}

export default Preview;