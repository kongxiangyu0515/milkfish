import React from "react";
import { clamp, easeInCubic, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { fit } from "../../../core/type-layout";
import type { Params } from "./schema";

export function Preview({ locale, timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const PHASES = [
    { key: "recovery", zh: (locale === "en" ? "Recovery" : "复苏") },
    { key: "boom", zh: (locale === "en" ? "Expansion" : "繁荣") },
    { key: "recession", zh: (locale === "en" ? "Recession" : "衰退") },
    { key: "slump", zh: (locale === "en" ? "Trough" : "萧条") },
  ] as const;
  const { width: w, height: h, viewBox } = getViewport(aspectRatio);
  const c = palette.tokens;
  const { enterProgress, holdProgress, exitProgress } = resolvePhaseProgress(timeMs, durationMs, timing);
  const enter = easeOutCubic(enterProgress);
  const exit = easeInCubic(exitProgress);
  const { title, currentPhase } = params;

  const padX = w * 0.1;
  const chartW = w - padX * 2;
  const midY = h * 0.46;
  const amp = h * 0.2;

  const samples = 120;
  const pts: string[] = [];
  for (let i = 0; i <= samples; i++) {
    const t = i / samples;
    const x = padX + t * chartW;
    const y = midY - Math.sin(t * Math.PI * 4) * amp;
    pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
  }

  const reveal = easeOutCubic(clamp(holdProgress / 0.9));
  const idx = PHASES.findIndex(p => p.key === currentPhase);
  const phaseT = (idx + 0.5) / 4;
  const mx = padX + phaseT * chartW;
  const my = midY - Math.sin(phaseT * Math.PI * 4) * amp;

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%"
      className={className} fontFamily="Arial, sans-serif" fill={c.inkPrimary} fontWeight={600}>
      <rect width={w} height={h} fill={c.bg} />
      <g opacity={enter * (1 - exit)}>
        <text x={padX} y={h * 0.1} fontSize={fit(title, chartW, 44)}>{title}</text>

        <line x1={padX} y1={midY + amp} x2={w - padX} y2={midY + amp} stroke={c.stroke} strokeWidth={2} />

        {PHASES.map((p, i) => {
          const tx = padX + ((i + 0.5) / 4) * chartW;
          const active = p.key === currentPhase;
          return (
            <g key={p.key}>
              <line x1={padX + (i / 4) * chartW} y1={midY - amp - 10} x2={padX + (i / 4) * chartW} y2={midY + amp + 10}
                stroke={c.stroke} strokeWidth={1} strokeDasharray="4 6" />
              <text x={tx} y={midY + amp + 44} textAnchor="middle" fontSize={26}
                fill={active ? c.accent : c.inkSecondary}>{p.zh}</text>
            </g>
          );
        })}

        <polyline points={pts.join(" ")} fill="none" stroke={c.accent} strokeWidth={4} strokeLinejoin="round"
          pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - reveal} />

        <circle cx={mx} cy={my} r={16} fill={c.highlight} stroke={c.accent} strokeWidth={4} opacity={reveal} />

        <text x={w / 2} y={h * 0.88} textAnchor="middle" fontSize={24} fill={c.inkMuted}>
          {locale === "en" ? "Current phase · " : "当前阶段 ·"} {PHASES[idx]?.zh ?? ""}
        </text>
      </g>
    </svg>
  );
}

export default Preview;
