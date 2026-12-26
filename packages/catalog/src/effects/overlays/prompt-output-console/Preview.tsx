import React from "react";
import { clamp, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { paramsSchema, type Params } from "./schema";
import { em, fit } from "../../talking-head/type-layout";
import { label } from "../../talking-head/diagram";

export function Preview({ locale, timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const viewport = getViewport(aspectRatio);
  const scale = Math.min(viewport.width, viewport.height) / 1000;
  const W = viewport.width * 0.88 / scale;
  const H = viewport.height * 0.88 / scale;
  const { isPortrait: tall, isLandscape: wide } = viewport;
  const c = palette.tokens;
  const phase = resolvePhaseProgress(timeMs, durationMs, timing);
  const enter = easeOutCubic(phase.enterProgress);
  const hold = phase.holdProgress;
  const exit = phase.exitProgress ** 2;
  const input = paramsSchema.safeParse(params);
  if (!input.success) {
    return <svg viewBox={viewport.viewBox} className={className}>
      <text x="50%" y="50%" textAnchor="middle" fill={c.inkSecondary} fontSize={32}>{locale === "en" ? "Invalid input" : "参数无效"}</text>
    </svg>;
  }
  const { prompt, model, output, kind } = input.data;
  const chars = Array.from(prompt);
  const count = Math.floor(chars.length * clamp(hold / 0.45));
  const reveal = clamp((hold - 0.65) / 0.2);
  const width = wide ? (W - 52) / 2 : W;
  const height = wide ? H : (H - 52) * (tall ? 0.4 : 1 / 3);
  const resultHeight = wide ? H : H - height - 52;
  const lineLength = Math.ceil(chars.length / (chars.length > 14 ? 2 : 1));
  const size = Math.min(46, (width - 104) / (lineLength * 1.08), (height - 160) / 2.6);
  const panel = (h: number) => <rect x={3} y={3} width={width - 6} height={h - 6} rx={32}
    fill={c.surface} stroke={c.stroke} strokeWidth={5} />;
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" viewBox={viewport.viewBox}
      className={className} fontFamily="Arial, sans-serif" textAnchor="middle" fill={c.inkPrimary}>
      <rect width="100%" height="100%" fill={c.bg} />
      <g transform={`translate(${viewport.width * 0.06} ${viewport.height * 0.06}) scale(${scale})`}>
        <g opacity={enter * (1 - exit)}>
          <svg width={width * (1 - exit)} height={height} overflow="hidden">
            {panel(height)}
            <text x={42} y={68} fontSize={30} textAnchor="start" fill={c.inkSecondary}>{locale === "en" ? "Input" : "输入"}</text>
            <rect x={width - 350} y={24} width={312} height={62} rx={31} fill={c.accentSoft} />
            <text x={width - 194} y={66} fontSize={fit(model, 268, 32)}>{model}</text>
            {[0, 1].map(row => {
              const start = row * lineLength;
              const line = chars.slice(start, Math.min(count, start + lineLength)).join("");
              const cursor = row === (count > lineLength ? 1 : 0);
              const y = height / 2 + 28 + (row - (chars.length > 14 ? 0.5 : 0)) * size * 1.3;
              return (
                <g key={row}>
                  <text x={44} y={y} textAnchor="start" fontSize={size}>{line}</text>
                  {cursor && <rect x={50 + em(line) * size} y={y - size * 0.86} width={5} height={size} fill={c.accent} />}
                </g>
              );
            })}
            {[0, 1, 2].map(i => <circle key={i} cx={56 + i * 42} cy={height - 44} r={11}
              fill={hold >= 0.45 + i * 0.2 / 3 ? c.accent : c.stroke} />)}
          </svg>
          {reveal > 0 && (
            <svg x={wide ? width + 52 : 0} y={wide ? 0 : height + 52}
              width={width * reveal * (1 - exit)} height={resultHeight} overflow="hidden">
              {panel(resultHeight)}
              <text x={42} y={68} textAnchor="start" fontSize={30} fill={c.inkSecondary}>{locale === "en" ? "Output" : "输出"}</text>
              {kind === "image" && (
                <svg x={44} y={96} width={width - 88} height={resultHeight - 280} viewBox="0 0 600 300">
                  <rect width={600} height={300} rx={24} fill={c.surfaceAlt} />
                  <circle cx={444} cy={82} r={44} fill={c.highlight} />
                  <path d="M32 266 L226 52 L362 206 L438 142 L568 266 Z" fill={c.accentSoft} stroke={c.accent} strokeWidth={6} />
                </svg>
              )}
              {label(output, width / 2, kind === "image" ? resultHeight - 98 : resultHeight / 2, width - 88, 48)}
            </svg>
          )}
        </g>
      </g>
    </svg>
  );
}

export default Preview;
