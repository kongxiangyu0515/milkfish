import React from "react";
import { clamp, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { fit } from "../../talking-head/type-layout";
import { split } from "../../data-viz/fields";
import { paramsSchema, defaultParams, type Params } from "./schema";

export function Preview({ locale, timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const { width, height, viewBox } = getViewport(aspectRatio);
  const c = palette.tokens;
  const u = Math.min(width, height);
  const { enterProgress: enter, holdProgress: hold, exitProgress: exit } =
    resolvePhaseProgress(timeMs, durationMs, timing);
  const parsed = paramsSchema.safeParse(params);
  const { title, milestones } = parsed.success ? parsed.data : defaultParams;
  const enterK = easeOutCubic(enter) * (1 - exit ** 2);
  const steps = milestones.map(row => {
    const [stage, note] = split(row);
    return { stage: stage!, note: note! };
  });
  const tones = [c.stroke, c.accentAlt, c.accent];
  const rise = easeOutCubic(clamp(hold * 1.6 + enter * 0.3));

  const blockW = width * 0.2;
  const blockH = height * 0.18;
  const gapX = width * 0.08;
  const baseX = (width - (blockW * 3 + gapX * 2)) / 2;
  const baseY = height * 0.66;
  const liftEach = height * 0.13;

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} textAnchor="middle" fill={c.inkPrimary}>
      <rect width={width} height={height} fill={c.bg} />
      <g opacity={enterK}>
        <text x={width / 2} y={height * 0.13} fontSize={fit(title, width * 0.62, u * 0.05)}>{title}</text>
        <line x1={width * 0.1} y1={baseY} x2={width * 0.9} y2={baseY} stroke={c.stroke} strokeWidth={3}
          strokeLinecap="round" />
        {steps.map((step, i) => {
          const x = baseX + i * (blockW + gapX);
          const top = baseY - blockH - i * liftEach;
          const grow = clamp(rise * 1.9 - i * 0.3);
          const settled = easeOutCubic(grow);
          const poleX = x + blockW * 0.5;
          const poleTop = top - height * 0.13 * clamp(grow * 1.4 - 0.2);
          const flagW = width * 0.085 * clamp(rise * 2.4 - i * 0.4 - 0.2);
          const flagH = u * 0.052 * clamp(rise * 2.4 - i * 0.4 - 0.2);
          const show = clamp(rise * 2.2 - i * 0.35 - 0.1);
          return <g key={step.stage}>
            <rect x={x} y={top + (1 - settled) * liftEach} width={blockW} height={blockH} rx={u * 0.018}
              fill={i === 2 ? c.accentSoft : c.surface} stroke={tones[i]} strokeWidth={3} />
            <text x={x + blockW / 2} y={top + (1 - settled) * liftEach + blockH * 0.45}
              fontSize={fit(step.stage, blockW * 0.7, u * 0.032)} fill={i === 2 ? c.accent : c.inkPrimary}>{step.stage}</text>
            <text x={x + blockW / 2} y={top + (1 - settled) * liftEach + blockH * 0.66}
              fontSize={fit(step.note, blockW * 0.76, u * 0.025)} fill={c.inkSecondary}>{step.note}</text>
            <g opacity={show}>
              <line x1={poleX} y1={top} x2={poleX} y2={poleTop} stroke={c.inkPrimary} strokeWidth={3} />
              <path d={`M${poleX} ${poleTop}
                Q${poleX + flagW * 0.28} ${poleTop - flagH * 0.16} ${poleX + flagW * 0.52} ${poleTop + flagH * 0.02}
                T${poleX + flagW} ${poleTop + flagH * 0.04}
                L${poleX + flagW} ${poleTop + flagH * 0.96}
                Q${poleX + flagW * 0.6} ${poleTop + flagH * 1.08} ${poleX + flagW * 0.3} ${poleTop + flagH * 0.94}
                T${poleX} ${poleTop + flagH}
                Z`} fill={tones[i]} stroke={c.inkPrimary} strokeWidth={1.5} />
              <circle cx={poleX} cy={poleTop} r={u * 0.011} fill={c.highlight} stroke={c.inkPrimary} strokeWidth={2} />
              <text x={poleX - u * 0.012} y={top - u * 0.012} textAnchor="end" fontSize={u * 0.019} fill={c.inkMuted}>{`${locale === "en" ? "Ch. " : "第"} ${i + 1} ${locale === "en" ? " stops" : "站"}`}</text>
            </g>
            {i < steps.length - 1 && <path d={`M${x + blockW} ${top + blockH * 0.5} l${u * 0.016} ${-u * 0.008}
              l${-u * 0.016} ${-u * 0.008}`} fill="none" stroke={c.inkMuted} strokeWidth={2}
              strokeLinecap="round" opacity={settled} />}
          </g>;
        })}
        <text x={width / 2} y={height * 0.9} fontSize={u * 0.024} fill={c.inkMuted}>{locale === "en" ? "Milestones on the way up" : "阶梯向上 · 每站插旗"}</text>
      </g>
    </svg>
  );
}

export default Preview;