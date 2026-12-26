import React from "react";
import { clamp, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { paramsSchema, type Params } from "./schema";
import { em, fit, wrap } from "../type-layout";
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
  const { myth, fact, mythLabel, factLabel } = input.data;
  const verified = hold >= 0.48;
  const tone = verified ? c.success : c.danger;
  const flip = clamp((hold - 0.38) / 0.2);
  const strike = clamp((hold - 0.1) / 0.2);
  const title = verified ? factLabel : mythLabel;
  const lines = wrap(verified ? fact : myth, 18);
  const size = Math.min(52, 260 / lines.length, ...lines.map(line => fit(line, 756, 52)));
  const x = wide ? W * 0.68 : W / 2;
  const y = wide ? H / 2 : H * 0.93 - 240;

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} className={className}>
      <g transform={`scale(${scale})`} fill={c.inkPrimary} fontFamily="sans-serif">
        <rect width={W} height={H} fill={c.bg} />
        {host(c, wide ? W * 0.2 : W / 2, wide ? H * 0.9 : y - 270, wide ? 480 : Math.min(640, (y - 350) / 1.2))}
        <g opacity={visible} textAnchor="middle"
          transform={`translate(${x} ${y + 44 * (1 - visible)}) scale(${Math.abs(1 - 2 * flip)} 1)`}>
          <rect x={-430} y={-238} width={860} height={476} rx={36} fill={c.surface} stroke={tone} strokeWidth={5} />
          <rect x={-190} y={-198} width={380} height={78} rx={39} fill={tone} />
          <text y={-147} fill={c.bg} fontWeight={700} fontSize={fit(title, 330, 36)}>{title}</text>
          {lines.map((line, i) => {
            const half = em(line) * size / 2;
            return (
              <g key={i} transform={`translate(0 ${54 + (i - (lines.length - 1) / 2) * size * 1.2})`}>
                <text dominantBaseline="central" fontSize={size} fontWeight={700}>{line}</text>
                {!verified && strike > 0 && <line x1={-half} x2={half * (2 * strike - 1)}
                  stroke={tone} strokeWidth={6} strokeLinecap="round" />}
              </g>
            );
          })}
        </g>
      </g>
    </svg>
  );
}

export default Preview;
