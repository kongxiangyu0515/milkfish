import React from "react";
import { clamp, easeInCubic, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { fit } from "../../talking-head/type-layout";
import { paramsSchema, defaultParams, type Params } from "./schema";

export function Preview({ locale, timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const { width, height, viewBox } = getViewport(aspectRatio);
  const scale = Math.min(width, height) / 1000;
  const W = width / scale, H = height / scale;
  const c = palette.tokens;
  const phase = resolvePhaseProgress(timeMs, durationMs, timing);
  const enter = easeOutCubic(phase.enterProgress);
  const exit = easeInCubic(phase.exitProgress);
  const opacity = enter * (1 - exit);
  const input = paramsSchema.safeParse(params);
  const { lines } = input.success ? input.data : defaultParams;
  const hold = phase.holdProgress;
  const n = lines.length;
  const receiptW = Math.min(W * 0.62, 420);
  const rowH = 96;
  const padTop = 90;
  const padBottom = 90;
  const tooth = 20;
  const fullH = padTop + n * rowH + padBottom;
  const reveal = easeOutCubic(clamp((hold - 0.06) / 0.6));
  const x = (W - receiptW) / 2;
  const y = H * 0.5 - fullH / 2;
  const bottom = y + fullH * reveal;
  const teeth = Math.max(2, Math.round(receiptW / 40));
  const toothW = receiptW / teeth;
  const paper = `M${x} ${y} H${x + receiptW} V${bottom} ` +
    Array.from({ length: teeth }, () => `l${-toothW / 2} ${tooth} l${-toothW / 2} ${-tooth} `).join("") + "Z";
  const bars = Array.from({ length: 26 }, (_, i) => 2 + ((i * 7 + 3) % 4));
  const headerOpacity = clamp((bottom - (y + 48)) / 24);
  const barcodeOpacity = clamp((bottom - (y + fullH - 86)) / 30) * 0.75;
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} className={className} fontFamily="Arial, sans-serif">
      <rect width={W} height={H} fill={c.bg} />
      <g transform={`scale(${scale})`}>
        <g opacity={opacity}>
          <path d={paper} fill={c.surface} stroke={c.stroke} strokeWidth={3} strokeLinejoin="round" />
          <rect x={x} y={y} width={receiptW} height={10} fill={c.surfaceAlt} opacity={headerOpacity} />
          <text x={x + receiptW / 2} y={y + 56} textAnchor="middle" fontSize={32} fontWeight={700}
            fill={c.inkPrimary} opacity={headerOpacity}>{locale === "en" ? "Receipt" : "消费小票"}</text>
          <line x1={x + 28} y1={y + 72} x2={x + receiptW - 28} y2={y + 72}
            stroke={c.stroke} strokeWidth={2} strokeDasharray="8 8" opacity={headerOpacity} />
          {lines.map((line, i) => {
            const baseline = y + padTop + i * rowH + 44;
            const edge = clamp((bottom - (baseline - 30)) / 26);
            const shown = clamp((hold * n - i - 0.1) / 0.8) * edge;
            if (shown <= 0) return null;
            return (
              <g key={i} opacity={shown}>
                <text x={x + 28} y={baseline} fontSize={fit(line, receiptW - 56, 30)}
                  fill={i === n - 1 ? c.accent : c.inkSecondary}
                  fontWeight={i === n - 1 ? 700 : 500}>{line}</text>
                <line x1={x + 28} y1={baseline + 24} x2={x + receiptW - 28}
                  y2={baseline + 24} stroke={c.stroke} strokeWidth={2} strokeDasharray="6 6" />
              </g>
            );
          })}
          <g fill={c.inkSecondary} opacity={barcodeOpacity}>
            {bars.map((bar, i) => (
              <rect key={i} x={x + receiptW / 2 - 91 + i * 7} y={y + fullH - 68} width={bar}
                height={34} rx={1} />
            ))}
          </g>
          <rect x={x - 22} y={y - 42} width={receiptW + 44} height={40} rx={16}
            fill={c.surfaceAlt} stroke={c.stroke} strokeWidth={3} />
          <rect x={x + receiptW / 2 - 70} y={y - 14} width={140} height={6} rx={3} fill={c.inkMuted} />
          <circle cx={x + receiptW + 12} cy={y - 22} r={5} fill={c.accent} />
        </g>
      </g>
    </svg>
  );
}

export default Preview;
