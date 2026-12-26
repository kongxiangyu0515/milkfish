import React from "react";
import { clamp, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { paramsSchema, type Params } from "./schema";
import { fit } from "../type-layout";
import { host } from "../diagram";

export function Preview({ locale, timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const { width, height, viewBox, isLandscape: wide } = getViewport(aspectRatio);
  const scale = Math.min(width, height) / 1000;
  const W = width / scale, H = height / scale;
  const c = palette.tokens;
  const phase = resolvePhaseProgress(timeMs, durationMs, timing);
  const visible = easeOutCubic(phase.enterProgress) * (1 - phase.exitProgress ** 2);
  const hold = phase.holdProgress;
  const input = paramsSchema.safeParse(params);
  if (!input.success) {
    return <svg viewBox={viewBox} className={className}>
      <text x="50%" y="50%" textAnchor="middle" fill={c.inkSecondary} fontSize={32}>{locale === "en" ? "Invalid input" : "参数无效"}</text>
    </svg>;
  }
  const { items, activeIndex, heading } = input.data;
  const step = wide ? 116 : 86;
  const panelHeight = 112 + items.length * step;
  const progress = clamp(hold / 0.3);
  const y = wide ? (H - panelHeight) / 2 : H * 0.07;
  const first = 94 + step / 2;

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} className={className}>
      <g transform={`scale(${scale})`} fill={c.inkPrimary} fontFamily="sans-serif">
        <rect width={W} height={H} fill={c.bg} />
        {host(c, wide ? W * 0.76 : W / 2, H * 0.94, wide ? 610 : Math.min(630, (H * 0.85 - panelHeight) / 1.2))}
        <g transform={`translate(${(wide ? W * 0.07 : 80) - 60 * (1 - visible)} ${y})`} opacity={visible}>
          <rect width={840} height={panelHeight} rx={32} fill={c.surface} stroke={c.stroke} strokeWidth={3} />
          <text x={40} y={64} fontWeight={700} fontSize={fit(heading, 606, 42)}>{heading}</text>
          <text x={796} y={62} textAnchor="end" fontSize={32} fill={c.inkSecondary}>{activeIndex + 1} / {items.length}</text>
          <path d={`M70 ${first} v${step * (items.length - 1)}`} stroke={c.stroke} strokeWidth={5} />
          <path d={`M70 ${first} v${step * activeIndex * progress}`} stroke={c.accent} strokeWidth={5} />
          {items.map((item, i) => {
            const active = i === activeIndex;
            return (
              <g key={i} transform={`translate(0 ${first + step * i})`} opacity={active ? 1 : i < activeIndex ? 0.62 : 0.46}>
                {active && <rect x={116} y={-step * 0.42} width={694} height={step * 0.84} rx={18}
                  fill={c.accentSoft} stroke={c.accent} strokeWidth={3} opacity={progress} />}
                <circle cx={70} r={28} fill={c.surface} stroke={active ? c.accent : c.stroke} strokeWidth={5} />
                <text x={70} y={10} fontSize={30} textAnchor="middle">{i < activeIndex ? "✓" : i + 1}</text>
                <text x={144} dominantBaseline="central" fontSize={fit(item, 640, 38)} fontWeight={active ? 700 : 400}>{item}</text>
              </g>
            );
          })}
        </g>
      </g>
    </svg>
  );
}

export default Preview;
