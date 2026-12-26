import React from "react";
import { clamp, easeInCubic, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { fit, wrap } from "../../talking-head/type-layout";
import { paramsSchema, defaultParams, type Params } from "./schema";

export function Preview({ timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const { width, height, viewBox } = getViewport(aspectRatio);
  const scale = Math.min(width, height) / 1000;
  const W = width / scale, H = height / scale;
  const c = palette.tokens;
  const phase = resolvePhaseProgress(timeMs, durationMs, timing);
  const enter = easeOutCubic(phase.enterProgress);
  const exit = easeInCubic(phase.exitProgress);
  const opacity = enter * (1 - exit);
  const input = paramsSchema.safeParse(params);
  const { app, title, message } = input.success ? input.data : defaultParams;
  const hold = phase.holdProgress;
  const cardIn = (i: number) => easeOutCubic(clamp((hold - i * 0.16) / 0.36));
  const phoneH = Math.min(H * 0.86, 1040);
  const phoneW = Math.min(phoneH * 0.46, W * 0.52);
  const x = (W - phoneW) / 2;
  const y = (H - phoneH) / 2 + (1 - enter) * 46;
  const innerW = phoneW - 56;
  const textX = 90;
  const textW = innerW - textX - 18;
  const appSize = fit(app, textW, 24);
  const titleSize = fit(title, textW, 26);
  const cardH = 200;
  const cardsTop = y + 108;
  let bodySize = 24;
  let bodyLines = wrap(message, textW / bodySize);
  while (bodyLines.length > 3 && bodySize > 18) {
    bodySize -= 2;
    bodyLines = wrap(message, textW / bodySize);
  }
  if (bodyLines.length > 3) bodyLines = bodyLines.slice(0, 3);
  let boldSize = 24;
  let boldLines = wrap(message, textW / boldSize);
  while (boldLines.length > 3 && boldSize > 18) {
    boldSize -= 2;
    boldLines = wrap(message, textW / boldSize);
  }
  if (boldLines.length > 3) boldLines = boldLines.slice(0, 3);
  const boldLineH = Math.round(boldSize * 1.22);
  const titleAfterBold = 68 + boldLines.length * boldLineH + 4;
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} className={className} fontFamily="Arial, sans-serif">
      <rect width={W} height={H} fill={c.bg} />
      <g transform={`scale(${scale})`}>
        <g opacity={opacity}>
          <rect x={x + 10} y={y + 14} width={phoneW} height={phoneH} rx={phoneW * 0.12} fill={c.inkMuted} opacity={0.18} />
          <rect x={x} y={y} width={phoneW} height={phoneH} rx={phoneW * 0.115} fill={c.surface} stroke={c.stroke} strokeWidth={8} />
          <rect x={x + phoneW / 2 - 62} y={y + 26} width={124} height={26} rx={13} fill={c.inkPrimary} />
          <circle cx={x + 40} cy={y + 38} r={5} fill={c.success} />
          <g transform={`translate(${x + 28} ${cardsTop - (1 - cardIn(0)) * 70})`} opacity={cardIn(0)}>
            <rect width={innerW} height={cardH} rx={30} fill={c.surfaceAlt} stroke={c.stroke} strokeWidth={3} />
            <circle cx={48} cy={50} r={24} fill={c.highlight} stroke={c.accent} strokeWidth={3} />
            <text x={48} y={50} textAnchor="middle" dominantBaseline="central" fontSize={24} fontWeight={700}
              fill={c.accent}>{Array.from(app)[0]}</text>
            <text x={textX} y={40} fontSize={appSize} fontWeight={700} fill={c.inkSecondary}>{app}</text>
            <circle cx={innerW - 22} cy={34} r={7} fill={c.accent} />
            <text x={textX} y={74} fontSize={titleSize} fontWeight={700} fill={c.inkPrimary}>{title}</text>
            <text x={textX} y={108} fontSize={bodySize} fill={c.inkSecondary}>
              {bodyLines.map((line, i) => (
                <tspan key={i} x={textX} dy={i === 0 ? 0 : Math.round(bodySize * 1.24)}>{line}</tspan>
              ))}
            </text>
          </g>
          <g transform={`translate(${x + 28} ${cardsTop + cardH + 18 - (1 - cardIn(1)) * 70})`} opacity={cardIn(1)}>
            <rect width={innerW} height={cardH} rx={30} fill={c.surfaceAlt} stroke={c.stroke} strokeWidth={3} />
            <circle cx={48} cy={50} r={24} fill={c.accentSoft} stroke={c.accent} strokeWidth={3} />
            <text x={48} y={50} textAnchor="middle" dominantBaseline="central" fontSize={24} fontWeight={700}
              fill={c.accent}>{Array.from(app)[0]}</text>
            <text x={textX} y={40} fontSize={appSize} fontWeight={700} fill={c.inkSecondary}>{app}</text>
            <circle cx={innerW - 22} cy={34} r={7} fill={c.accent} />
            <text x={textX} y={68} fontSize={boldSize} fontWeight={700} fill={c.inkPrimary}>
              {boldLines.map((line, i) => (
                <tspan key={i} x={textX} dy={i === 0 ? 0 : boldLineH}>{line}</tspan>
              ))}
            </text>
            <text x={textX} y={titleAfterBold + 20} fontSize={fit(title, textW, 22)} fill={c.inkMuted}>{title}</text>
          </g>
          <g transform={`translate(${x + 28} ${cardsTop + 2 * (cardH + 18) - (1 - cardIn(2)) * 70})`} opacity={cardIn(2) * 0.72}>
            <rect width={innerW} height={106} rx={26} fill={c.surfaceAlt} stroke={c.stroke} strokeWidth={2} />
            <circle cx={44} cy={44} r={20} fill={c.stroke} opacity={0.45} />
            <rect x={80} y={30} width={innerW * 0.34} height={14} rx={7} fill={c.inkMuted} opacity={0.45} />
            <rect x={80} y={54} width={innerW * 0.58} height={12} rx={6} fill={c.inkMuted} opacity={0.28} />
            <rect x={80} y={78} width={innerW * 0.42} height={12} rx={6} fill={c.inkMuted} opacity={0.28} />
          </g>
          <rect x={x + phoneW / 2 - 60} y={y + phoneH - 34} width={120} height={8} rx={4} fill={c.inkMuted} />
        </g>
      </g>
    </svg>
  );
}

export default Preview;
