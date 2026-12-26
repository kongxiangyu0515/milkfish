import React from "react";
import { clamp, easeOutBack, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { Label } from "../Label";
import { split } from "../fields";
import { paramsSchema, type Params } from "./schema";

export function Preview({ timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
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
  const { title, unit, bars } = parsed.data;
  const rows = bars.map(bar => {
    const [label, value] = split(bar);
    return { label: label!, value: Number(value) };
  });
  const peak = Math.max(1, ...rows.map(row => row.value));
  const leader = rows.findIndex(row => row.value === peak);
  const left = w * .16, right = w * .9;
  const top = h * .28, base = h * .74;
  const step = (right - left) / rows.length;
  const barW = Math.min(step * .6, w * .14);
  const crown = easeOutBack(clamp((hold - .58) / .18));
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} textAnchor="middle" fill={c.inkPrimary}>
      <rect width={width} height={height} fill={c.bg}/>
      <g transform={`scale(${scale})`} opacity={easeOutCubic(enter) * (1 - exit ** 2)}>
        <rect x={w * .05} y={h * .06} width={w * .9} height={h * .88} rx={30} fill={c.surface} stroke={c.stroke}/>
        <Label x={w / 2} y={h * .14} width={w * .76} size={38}>{title}</Label>
        {[0, .25, .5, .75, 1].map(f => (
          <g key={f}>
            <line x1={left} y1={base} x2={right} y2={base} stroke={c.stroke} strokeWidth={f === 0 ? 3 : 1.4} opacity={f === 0 ? 1 : .5}/>
            <line x1={left} y1={base - (base - top) * f} x2={right} y2={base - (base - top) * f}
              stroke={c.stroke} strokeWidth={1.4} opacity={.5} strokeDasharray={f === 0 ? undefined : "6 8"}/>
          </g>
        ))}
        {rows.map((row, i) => {
          const grow = easeOutCubic(clamp(hold * 1.45 - i * .18));
          const height = (base - top) * (row.value / peak) * grow;
          const x = left + step * i + (step - barW) / 2;
          const hot = i === leader;
          return <g key={row.label}>
            <rect x={x} y={base - height} width={barW} height={height} rx={Math.min(barW * .18, 16)}
              fill={hot ? c.accent : c.accentSoft} stroke={hot ? c.accent : c.stroke} strokeWidth={hot ? 3 : 2}/>
            <rect x={x} y={base - height} width={barW} height={Math.min(12, height * .3)} rx={6}
              fill={hot ? c.highlight : c.surface} opacity={hot ? .85 : .5}/>
            <text x={x + barW / 2} y={base - height - 22} fontSize={30} fontWeight={800}
              fill={hot ? c.accent : c.inkSecondary}>{row.value + unit}</text>
            <Label x={x + barW / 2} y={base + 44} width={step * .92} size={26}>{row.label}</Label>
            {hot && crown > .01 && <path
              d={"M" + (x + barW / 2 - 20 * crown) + " " + (base - height - 74 * crown) +
                "L" + (x + barW / 2) + " " + (base - height - 46 * crown) +
                "L" + (x + barW / 2 + 20 * crown) + " " + (base - height - 74 * crown) + "Z"}
              fill={c.highlight} stroke={c.accent} strokeWidth={2}/>}
          </g>;
        })}
      </g>
    </svg>
  );
}

export default Preview;