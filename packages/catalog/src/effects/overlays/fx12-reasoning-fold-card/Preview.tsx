import React from "react";
import { clamp, easeInOutCubic, easeOutBack, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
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
  const { title, steps, conclusion } = parsed.data;
  const cardW = Math.min(w * .88, 1000);
  const cardH = Math.min(h * .74, 640);
  const cardX = (w - cardW) / 2;
  const cardY = (h - cardH) / 2;
  const rowH = Math.min(h * .105, 76);
  const gap = 12;
  const listTop = cardY + cardH * .3;
  const fold = easeInOutCubic(clamp((hold - .55) / .3));
  const badge = easeOutBack(clamp((hold - .7) / .18));
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} textAnchor="middle" fill={c.inkPrimary}>
      <rect width={width} height={height} fill={c.bg}/>
      <g transform={`scale(${scale})`} opacity={easeOutCubic(enter) * (1 - exit ** 2)}>
        <rect x={cardX} y={cardY} width={cardW} height={cardH} rx={28} fill={c.surface} stroke={c.stroke} strokeWidth={2.5}/>
        <text x={cardX + 40} y={cardY + 62} fontSize={34} fontWeight={800} textAnchor="start">{title}</text>
        <rect x={cardX + 40} y={cardY + 76} width={clamp(hold * 4) * cardW * .3} height={5} rx={3} fill={c.accent}/>
        <g opacity={clamp(badge * 1.5)} transform={"translate(" + (cardX + cardW / 2) + " " + (cardY + cardH * .24 + (1 - badge) * 26) + ")"}>
          <rect x={-cardW * .4} y={-34} width={cardW * .8} height={68} rx={20} fill={c.accentSoft} stroke={c.accent} strokeWidth={2.5}/>
          <text y={-6} fontSize={22} fill={c.accent} fontWeight={800}>{(locale === "en" ? "Verdict" : "结论")}</text>
          <text y={24} fontSize={fit(conclusion, cardW * .72, 26)} fill={c.inkPrimary}>{conclusion}</text>
        </g>
        {steps.map((step, i) => {
          const reveal = easeOutCubic(clamp(hold * 2.6 - i * .22));
          const y = listTop + (rowH + gap) * i * (1 - fold * .82);
          const shrink = 1 - fold * .56;
          return <g key={step} opacity={reveal * (1 - fold * .88)}
            transform={"translate(" + (cardX + 40) + " " + y + ") scale(1 " + shrink + ")"}>
            <rect width={cardW - 80} height={rowH} rx={rowH * .26} fill={c.surfaceAlt} stroke={c.stroke} strokeWidth={1.6}/>
            <circle cx={rowH * .6} cy={rowH / 2} r={rowH * .24} fill={c.bg} stroke={c.accent} strokeWidth={2}/>
            <text x={rowH * .6} y={rowH * .62} fontSize={rowH * .3} fontWeight={800} fill={c.accent}>{String(i + 1)}</text>
            <text x={rowH * 1.16 + 14} y={rowH / 2 + rowH * .12} fontSize={Math.min(26, rowH * .4)}
              textAnchor="start" fill={c.inkSecondary}>{step}</text>
          </g>;
        })}
        <g opacity={clamp((hold - .3) * 3) * .8}>
          <text x={cardX + cardW - 44} y={cardY + cardH - 34} fontSize={20} textAnchor="end" fill={c.inkMuted}>
            {String(steps.length) + (locale === "en" ? " steps" : " 步")}
          </text>
        </g>
      </g>
    </svg>
  );
}

export default Preview;