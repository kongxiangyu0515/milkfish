import React from "react";
import { clamp, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { paramsSchema, type Params } from "./schema";
import { fit } from "../../talking-head/type-layout";

const glyphs = new Map([
  ["cmd", "⌘"], ["command", "⌘"], ["ctrl", "⌃"], ["control", "⌃"],
  ["shift", "⇧"], ["alt", "⌥"], ["option", "⌥"], ["enter", "↵"], ["return", "↵"],
]);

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
  const { keys, action } = input.data;
  const stride = wide ? 344 : 290;
  const cap = stride - 80;
  const top = H * (wide ? 0.54 : 0.6);

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} className={className}>
      <g transform={`scale(${scale})`} fill={c.inkPrimary} fontFamily="sans-serif">
        <rect width={W} height={H} fill={c.bg} />
        <g transform={`translate(${W / 2} ${top + 36 * (1 - visible)})`} opacity={visible}
          textAnchor="middle" dominantBaseline="central" fontWeight={700}>
          {keys.map((key, i) => {
            const symbol = glyphs.get(key.toLowerCase()) ?? key;
            const beat = hold - i * 0.04;
            const press = clamp((beat - 0.2) / 0.1) * (1 - easeOutCubic(clamp((beat - 0.5) / 0.12)));
            const x = (i - (keys.length - 1) / 2) * stride;
            return (
              <g key={i} transform={`translate(${x} 0)`}>
                {i > 0 && <text x={-stride / 2} y={100} fontSize={48} fill={c.inkSecondary}>+</text>}
                <rect x={-cap / 2} y={24} width={cap} height={178} rx={32}
                  fill={c.surfaceAlt} stroke={c.stroke} strokeWidth={5} />
                <g transform={`translate(0 ${18 * press})`}>
                  <rect x={-cap / 2} width={cap} height={178} rx={32}
                    fill={c.surface} stroke={c.stroke} strokeWidth={5} />
                  <rect x={-cap / 2} width={cap} height={178} rx={32}
                    fill={c.accentSoft} stroke={c.accent} strokeWidth={5} opacity={press} />
                  <rect x={14 - cap / 2} y={14} width={cap - 28} height={150} rx={22}
                    fill="none" stroke={c.stroke} strokeWidth={2} />
                  <text y={90} fontSize={fit(symbol, cap - 52, 94)}>{symbol}</text>
                </g>
              </g>
            );
          })}
          <rect x={-352} y={244} width={704} height={94} rx={47} fill={c.surface} stroke={c.accent} strokeWidth={4} />
          <text y={291} fontSize={fit(action, 624, 40)}>{action}</text>
        </g>
      </g>
    </svg>
  );
}

export default Preview;
