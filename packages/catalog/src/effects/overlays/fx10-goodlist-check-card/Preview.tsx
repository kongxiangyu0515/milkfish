import React from "react";
import { clamp, easeInCubic, easeOutBack, easeOutCubic, resolvePhaseProgress, staggerProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { paramsSchema, defaultParams, type Params } from "./schema";

export function Preview({ locale, timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const { width, height, viewBox, isPortrait: tall } = getViewport(aspectRatio);
  const scale = Math.min(width, height) / 1000;
  const w = width / scale, h = height / scale;
  const c = palette.tokens;
  const { enterProgress: enter, holdProgress: hold, exitProgress: exit } = resolvePhaseProgress(timeMs, durationMs, timing);
  const parsed = paramsSchema.safeParse(params);
  if (!parsed.success) return <svg viewBox={viewBox} className={className}>
    <rect width={width} height={height} fill={c.bg} />
    <text x={width / 2} y={height / 2} textAnchor="middle" fontSize={32} fill={c.inkPrimary}>No data</text>
  </svg>;
  const { title, items } = parsed.data;

  const cardW = tall ? w * 0.86 : w * 0.62;
  const rowH = tall ? 96 : 78;
  const headH = tall ? 120 : 100;
  const footH = tall ? 96 : 82;
  const cardH = headH + rowH * items.length + footH;
  const x = (w - cardW) / 2, y = (h - cardH) / 2;
  const pop = easeOutBack(clamp(enter * 1.2));
  const fade = easeOutCubic(enter) * (1 - clamp(exit) ** 2);
  const lift = easeInCubic(clamp(exit)) * h * 0.1;
  const done = easeOutCubic(clamp((hold - 0.2) / 0.55));
  const barW = cardW - 60;

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} fill={c.inkPrimary}>
      <rect width={width} height={height} fill={c.bg} />
      <g transform={`scale(${scale})`} opacity={fade}>
        <g transform={`translate(${w / 2} ${h / 2 + lift}) scale(${0.9 + 0.1 * pop}) translate(${-w / 2} ${-h / 2})`}>
          <rect x={x} y={y} width={cardW} height={cardH} rx={28} fill={c.surface} stroke={c.stroke} strokeWidth={2.2} />
          <text x={x + 30} y={y + (tall ? 66 : 58)} fontSize={tall ? 34 : 30} fontWeight={800} fill={c.inkPrimary} textAnchor="start">{title}</text>
          <text x={x + cardW - 30} y={y + (tall ? 66 : 58)} fontSize={tall ? 24 : 21} fill={c.accent} fontWeight={800} textAnchor="end">{`${Math.round(items.length * done)}/${items.length}`}</text>
          <rect x={x + 30} y={y + headH - 26} width={barW} height={8} rx={4} fill={c.stroke} opacity={0.24} />
          <rect x={x + 30} y={y + headH - 26} width={barW * done} height={8} rx={4} fill={c.accent} />
          {items.map((item, i) => {
            const p = easeOutCubic(clamp(staggerProgress(clamp(hold * 2.4), i, items.length, 0.35)));
            const rowY = y + headH + rowH * i;
            const tick = easeOutCubic(clamp((hold - i * 0.09 - 0.06) / 0.16));
            return (
              <g key={item} opacity={clamp(p * 1.5)} transform={`translate(${(1 - p) * 40} 0)`}>
                <rect x={x + 20} y={rowY + 6} width={cardW - 40} height={rowH - 12} rx={16} fill={i % 2 ? c.bg : c.surfaceAlt} opacity={0.75} />
                <rect x={x + 40} y={rowY + rowH / 2 - 17} width={34} height={34} rx={11} fill={tick > 0.2 ? c.accent : c.surface} stroke={c.accent} strokeWidth={2.6} />
                <path d={`M${x + 49} ${rowY + rowH / 2} L${x + 56} ${rowY + rowH / 2 + 7} L${x + 66} ${rowY + rowH / 2 - 8}`}
                  fill="none" stroke={c.bg} strokeWidth={3.4} strokeLinecap="round" strokeLinejoin="round"
                  strokeDasharray="26" strokeDashoffset={26 * (1 - tick)} opacity={tick > 0.05 ? 1 : 0} />
                <text x={x + 96} y={rowY + rowH / 2 + 9} fontSize={tall ? 27 : 24} fill={c.inkSecondary} textAnchor="start">{item}</text>
                <text x={x + cardW - 44} y={rowY + rowH / 2 + 8} fontSize={tall ? 21 : 19} fill={c.inkMuted} textAnchor="end">{locale === "en" ? "Ready" : "已备好"}</text>
              </g>
            );
          })}
          <g opacity={clamp((hold - 0.62) / 0.25)}>
            <circle cx={x + 48} cy={y + cardH - footH / 2} r={16} fill={c.accentSoft} />
            <path d={`M${x + 41} ${y + cardH - footH / 2} L${x + 46} ${y + cardH - footH / 2 + 6} L${x + 56} ${y + cardH - footH / 2 - 7}`}
              fill="none" stroke={c.accent} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
            <text x={x + 74} y={y + cardH - footH / 2 + 8} fontSize={tall ? 23 : 20} fill={c.accent} fontWeight={800} textAnchor="start">{locale === "en" ? "All packed and ready to go" : "清单已全部勾选，可以出发"}</text>
          </g>
        </g>
      </g>
    </svg>
  );
}

export default Preview;