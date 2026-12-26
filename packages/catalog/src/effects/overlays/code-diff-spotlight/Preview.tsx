import React from "react";
import { clamp, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { paramsSchema, type Params } from "./schema";
import { fit } from "../../talking-head/type-layout";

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
  const { filename, startLine, context, removed, added, closing } = input.data;
  const panel = wide ? 1360 : 866;
  const rows = [context, removed, added, closing];
  const size = Math.min(...rows.map(line => (panel - 234) /
    Array.from(line).reduce((sum, ch) => sum + (/[^\x20-\x7e]/.test(ch) ? 1.05 : 0.63), 0)), wide ? 44 : 36);
  const sweep = clamp((hold - 0.2) / 0.35);

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} className={className}>
      <g transform={`scale(${scale})`} fill={c.inkPrimary} fontFamily="sans-serif">
        <rect width={W} height={H} fill={c.bg} />
        <g opacity={visible} transform={`translate(${(W - panel) / 2} ${H / 2 - 300 + 48 * (1 - visible)})`}>
          <rect width={panel} height={600} rx={32} fill={c.surface} stroke={c.stroke} strokeWidth={4} />
          <path d="M58 41 L36 60 L58 79 M84 41 L106 60 L84 79" fill="none" stroke={c.accent} strokeWidth={6} />
          <text x={140} y={74} fontSize={fit(filename, panel - 340, 40)} fontWeight={700}>{filename}</text>
          <text x={panel - 44} y={72} textAnchor="end" fontSize={32} fill={c.inkSecondary}>−1   +1</text>
          <path d={`M0 116 H${panel} M130 116 V600`} stroke={c.stroke} strokeWidth={3} />
          {rows.map((line, i) => {
            const tone = i === 1 ? c.danger : i === 2 ? c.success : c.inkSecondary;
            return (
              <g key={i} transform={`translate(0 ${190 + 110 * i})`} fontFamily="monospace" dominantBaseline="central">
                {(i === 1 || i === 2) && <rect x={132} y={-53} width={panel - 134} height={106} fill={tone} opacity={0.14} />}
                <text x={106} textAnchor="end" fill={c.inkMuted} fontSize={28}>{startLine + i}</text>
                <text x={154} fill={tone} fontSize={42}>{i === 1 ? "−" : i === 2 ? "+" : ""}</text>
                <text x={202} fontSize={size} xmlSpace="preserve">{line}</text>
              </g>
            );
          })}
          <rect x={128} y={250 + 110 * sweep} width={9} height={100} rx={4} fill={c.accent} />
        </g>
      </g>
    </svg>
  );
}

export default Preview;
