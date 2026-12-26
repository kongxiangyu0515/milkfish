import React from "react";
import { clamp, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { paramsSchema, type Params } from "./schema";
import { fit } from "../type-layout";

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
  const { monogram, speaker, role, lines } = input.data;
  const portrait = H > W;
  const speakerW = wide ? 488 : 860;
  const speakerH = wide ? 680 : portrait ? 322 : 230;
  const quoteW = wide ? 1000 : 860;
  const quoteH = wide ? 680 : portrait ? 780 : 580;
  const frameH = wide ? quoteH : speakerH + 30 + quoteH;
  const radius = wide ? 124 : portrait ? 108 : 78;
  const step = Math.min(120, (quoteH - 216) / lines.length);
  const size = Math.min(...lines.map(line => fit(line, quoteW - 140, step * 0.61)));

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} className={className}>
      <g transform={`scale(${scale})`} fill={c.inkPrimary} fontFamily="sans-serif">
        <rect width={W} height={H} fill={c.bg} />
        <g transform={`translate(${wide ? (W - speakerW - 36 - quoteW) / 2 : 70} ${(H - frameH) / 2 + 42 * (1 - visible)})`}
          opacity={visible} dominantBaseline="central">
          <rect width={speakerW} height={speakerH} rx={38} fill={c.surfaceAlt} stroke={c.stroke} strokeWidth={3} />
          <g transform={`translate(${wide ? speakerW / 2 : radius + 42} ${wide ? 244 : speakerH / 2})`} textAnchor="middle">
            <circle r={radius + 10} fill="none" stroke={c.accent} strokeWidth={4} />
            <circle r={radius} fill={c.accentSoft} />
            <text fontSize={fit(monogram, radius * 1.6, radius * 0.82)} fontWeight={700}>{monogram}</text>
          </g>
          <g transform={`translate(${wide ? speakerW / 2 : radius * 2 + 100} ${wide ? 464 : speakerH / 2 - 36})`}
            textAnchor={wide ? "middle" : "start"}>
            <text fontSize={fit(speaker, wide ? 414 : 500, 58)} fontWeight={700}>{speaker}</text>
            <text y={76} fontSize={fit(role, wide ? 414 : 500, 36)} fill={c.inkSecondary}>{role}</text>
          </g>
          <g transform={`translate(${wide ? speakerW + 36 : 0} ${wide ? 0 : speakerH + 30})`}>
            <rect width={quoteW} height={quoteH} rx={38} fill={c.surface} stroke={c.stroke} strokeWidth={3} />
            <g fontFamily="serif" fontSize={146} fontWeight={700} fill={c.accent} dominantBaseline="alphabetic">
              <text x={42} y={133}>“</text>
              <text x={quoteW - 42} y={quoteH - 4} textAnchor="end">”</text>
            </g>
            {lines.map((line, i) => {
              const progress = clamp(hold * lines.length / 0.8 - i);
              const y = quoteH / 2 + (i - (lines.length - 1) / 2) * step;
              return (
                <g key={i} transform={`translate(48 ${y})`}>
                  <rect y={-step * 0.43} width={(quoteW - 96) * progress} height={step * 0.86} rx={14} fill={c.accentSoft} />
                  <text x={22} fontSize={size} fontWeight={700} opacity={0.35 + 0.65 * progress}>{line}</text>
                </g>
              );
            })}
          </g>
        </g>
      </g>
    </svg>
  );
}

export default Preview;
