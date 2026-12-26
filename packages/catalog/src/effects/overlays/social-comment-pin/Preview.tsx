import React from "react";
import { clamp, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { paramsSchema, type Params } from "./schema";
import { fit, wrap } from "../../talking-head/type-layout";
import { host } from "../../talking-head/diagram";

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
  const { avatar, handle, verified, quote } = input.data;
  const reveal = clamp(hold / 0.18);
  const lines = wrap(quote, 20);
  const size = Math.min(44, 248 / lines.length, ...lines.map(line => fit(line, 730, 44)));
  const bottom = 184 + lines.length * size * 1.22;
  const tail = wide ? 710 : 430;

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} className={className}>
      <g transform={`scale(${scale})`} fill={c.inkPrimary} fontFamily="sans-serif">
        <rect width={W} height={H} fill={c.bg} />
        {host(c, wide ? W * 0.75 : W / 2, H * 0.94, wide ? 610 : Math.min(650, (H * 0.78 - bottom - 70) / 1.2))}
        <g opacity={visible} transform={`translate(${wide ? W * 0.07 : 70} ${H * 0.09 + 38 * (1 - visible)})`}>
          <rect width={860} height={bottom} rx={44} fill={c.surface} stroke={c.stroke} strokeWidth={4} />
          <path d={`M${tail - 46} ${bottom - 2} l${46 + (wide ? 70 : 0)} ${68 * reveal} L${tail + 46} ${bottom - 2}`}
            fill={c.surface} stroke={c.stroke} strokeWidth={4} strokeLinejoin="round" opacity={reveal} />
          <circle cx={88} cy={84} r={52} fill={c.accentSoft} />
          <text x={88} y={100} fontSize={46} textAnchor="middle" fontWeight={700}>{avatar}</text>
          <text x={170} y={98} fontSize={fit(handle, 540, 40)} fontWeight={700}>{handle}</text>
          {verified && <g>
            <rect x={740} y={54} width={80} height={60} rx={30} fill={c.accent} />
            <path d="M763 84 l12 12 22 -25" fill="none" stroke={c.bg} strokeWidth={7} strokeLinecap="round" />
          </g>}
          <g opacity={reveal}>
            <rect x={48} y={156} width={7} height={bottom - 190} rx={3} fill={c.accent} />
            {lines.map((line, i) => (
              <text key={i} x={84} y={156 + (i + 0.5) * size * 1.22} dominantBaseline="central" fontSize={size}>{line}</text>
            ))}
          </g>
        </g>
      </g>
    </svg>
  );
}

export default Preview;
