import React from "react";
import { clamp, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { paramsSchema, type Params } from "./schema";
import { host, label } from "../diagram";

export function Preview({ locale, timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const viewport = getViewport(aspectRatio);
  const scale = Math.min(viewport.width, viewport.height) / 1000;
  const W = viewport.width * 0.88 / scale;
  const H = viewport.height * 0.88 / scale;
  const { isPortrait: tall, isSquare: square } = viewport;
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
  const { trigger, via, branches, signs, caveat } = input.data;
  const progress = Math.min(hold, 0.65 * (1 - exit));
  const stem = clamp(progress / 0.3);
  const split = clamp((progress - 0.3) / 0.35);
  const x = tall ? W / 2 : square ? 144 : 736;
  const y = tall ? 686 : square ? 216 : 410;
  const mx = tall ? x : square ? 444 : 1060;
  const my = tall ? 974 : y;
  const stemLength = Math.hypot(mx - x, my - y);
  const radius = square ? 112 : 132;
  const nodeWidth = square ? 204 : 252;
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" viewBox={viewport.viewBox}
      className={className} fontFamily="Arial, sans-serif" textAnchor="middle" fill={c.inkPrimary}>
      <rect width="100%" height="100%" fill={c.bg} />
      <g transform={`translate(${viewport.width * 0.06} ${viewport.height * 0.06}) scale(${scale})`}>
        {host(c, tall ? W / 2 : square ? 172 : 286, tall ? 500 : H, tall ? 404 : square ? 320 : 560)}
        <g opacity={enter * (1 - exit)} fontWeight={600}>
          <path d={`M${x} ${y} L${mx} ${my}`} fill="none" stroke={c.accent}
            strokeWidth={7} strokeDasharray={stemLength} strokeDashoffset={stemLength * (1 - stem)} />
          {branches.map((branch, i) => {
            const bx = tall ? 220 + i * 440 : W - nodeWidth / 2 - 6;
            const by = tall ? 1284 : square ? 122 + i * 386 : 210 + i * 400;
            // Each orthogonal run travels monotonically along both axes.
            const length = Math.abs(bx - mx) + Math.abs(by - my);
            return (
              <g key={branch}>
                <path d={`M${mx} ${my} ${tall ? "V1120 H" + bx : "H" + (mx + nodeWidth / 2 + 40) + " V" + by} L${bx} ${by}`}
                  stroke={c.accent} strokeWidth={6} fill="none" strokeLinejoin="round"
                  strokeDasharray={length} strokeDashoffset={length * (1 - split)} />
                <g opacity={clamp(split * 4 - 3)}>
                  <rect x={bx - nodeWidth / 2} y={by - 102} width={nodeWidth} height={204} rx={28} fill={c.surface} stroke={c.stroke} strokeWidth={4} />
                  <text x={bx} y={by - 18} fill={c.accentAlt} fontSize={76}>{signs[i]}</text>
                  {label(branch, bx, by + 44, nodeWidth - 20, 34)}
                </g>
              </g>
            );
          })}
          <circle cx={x} cy={y} r={radius} fill={c.accentSoft} stroke={c.accent} strokeWidth={5} />
          {label(trigger, x, y, radius * 1.65, 34)}
          <g opacity={stem}>
            <rect x={mx - nodeWidth / 2} y={my - 66} width={nodeWidth} height={132} rx={20} fill={c.surface} stroke={c.accent} strokeWidth={4} />
            {label(via, mx, my, nodeWidth - 20, 34)}
          </g>
          <g fill={c.inkSecondary} opacity={clamp((hold - 0.65) * 12) * (1 - clamp(exit * 3))}>
            {label(caveat, tall ? x : square ? 620 : mx, H - 64, square ? 460 : 720, 32)}
          </g>
        </g>
      </g>
    </svg>
  );
}

export default Preview;
