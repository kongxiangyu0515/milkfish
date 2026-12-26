import React from "react";
import { clamp, easeInCubic, easeOutCubic, resolvePhaseProgress, staggerProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { paramsSchema, defaultParams, type Params } from "./schema";

export function Preview({ locale, timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const { width, height, viewBox, isPortrait: tall } = getViewport(aspectRatio);
  const scale = Math.min(width, height) / 1000;
  const w = width / scale, h = height / scale;
  const c = palette.tokens;
  const { enterProgress: enter, holdProgress: hold, exitProgress: exit } = resolvePhaseProgress(timeMs, durationMs, timing);
  const parsed = paramsSchema.safeParse(params);
  if (!parsed.success) return <svg viewBox={viewBox} className={className}>
    <rect width={width} height={height} fill={c.bg} />
    <text x={width / 2} y={height / 2} textAnchor="middle" fontSize={32} fill={c.inkPrimary}>No data</text>
  </svg>;
  const { title, stages } = parsed.data;

  const panelW = tall ? w * 0.88 : w * 0.74;
  const panelH = tall ? h * 0.64 : h * 0.8;
  const x = (w - panelW) / 2, y = (h - panelH) / 2;
  const headH = tall ? 118 : 100;
  const footH = tall ? 74 : 62;
  const cx = x + panelW * 0.54;
  const funnelW = panelW * 0.52;
  const layerH = (panelH - headH - footH) / stages.length;
  const fade = easeOutCubic(enter) * (1 - clamp(exit) ** 2);
  const ratio = (value: number) => clamp(value / 100);
  const shrink = easeInCubic(clamp(exit));
  const clock = clamp(timeMs, 0, durationMs) / 1000;

  const layers = stages.map((stage, i) => {
    const topR = ratio(stage.value) * (1 - shrink * 0.85);
    const nextR = ratio(stages[i + 1]?.value ?? stage.value) * (1 - shrink * 0.85);
    const topY = y + headH + layerH * i;
    const topW = funnelW * topR;
    const bottomW = funnelW * (nextR < topR ? nextR : topR * 0.9);
    const drop = i < stages.length - 1 ? Math.max(0, stage.value - (stages[i + 1]?.value ?? stage.value)) : 0;
    return { stage, i, topY, topW, bottomW, drop };
  });

  const curvePoints = layers.map(layer => ({
    x: cx + layer.bottomW / 2 + (tall ? 26 : 22),
    y: layer.topY + layerH / 2,
  }));
  const curve = curvePoints.map((pt, i) => `${i === 0 ? "M" : "L"}${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`).join(" ");

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} fill={c.inkPrimary}>
      <rect width={width} height={height} fill={c.bg} />
      <g transform={`scale(${scale})`} opacity={fade}>
        <rect x={x} y={y} width={panelW} height={panelH} rx={28} fill={c.surface} stroke={c.stroke} strokeWidth={2.2} />
        <text x={x + 32} y={y + (tall ? 66 : 56)} fontSize={tall ? 32 : 28} fontWeight={800} fill={c.inkPrimary} textAnchor="start" opacity={clamp(enter * 2)}>{title}</text>
        <text x={x + panelW - 32} y={y + (tall ? 66 : 56)} fontSize={tall ? 21 : 19} fill={c.accent} fontWeight={800} textAnchor="end" opacity={clamp((enter - 0.3) * 2)}>
          {`${Math.round(stages[0]!.value)}${locale === "en" ? "% start" : "% 起步"}`}
        </text>
        {layers.map(({ stage, i, topY, topW, bottomW, drop }) => {
          const p = easeOutCubic(clamp(staggerProgress(clamp(hold * 2.4), i, stages.length, 0.35) * 1.3));
          const sway = Math.sin(clock * 1.8 + i) * 3 * p;
          const left = cx - topW / 2, right = cx + topW / 2;
          const bLeft = cx - bottomW / 2, bRight = cx + bottomW / 2;
          const path = `M${left.toFixed(1)} ${topY.toFixed(1)} L${right.toFixed(1)} ${topY.toFixed(1)} L${bRight.toFixed(1)} ${(topY + layerH).toFixed(1)} L${bLeft.toFixed(1)} ${(topY + layerH).toFixed(1)} Z`;
          return (
            <g key={stage.label} opacity={clamp(p * 1.4) * (1 - clamp((exit - 0.5) / 0.5))}>
              <path d={path} fill={i === 0 ? c.accent : i === 1 ? c.accentAlt : i === 2 ? c.accentSoft : c.accentAlt}
                opacity={i === 0 ? 0.9 : i === 1 ? 0.7 : i === 2 ? 0.9 : 0.35} stroke={c.stroke} strokeWidth={1.6} />
              <text x={cx} y={topY + layerH * 0.56 + sway} fontSize={tall ? 28 : 25} fontWeight={800}
                fill={i < 2 ? c.bg : c.inkPrimary} textAnchor="middle">{`${Math.round(stage.value * easeOutCubic(clamp(p * 1.4)))}%`}</text>
              <text x={x + 34} y={topY + layerH * 0.46} fontSize={tall ? 23 : 21} fill={c.inkSecondary} textAnchor="start">{stage.label}</text>
              {drop > 0 && (
                <g opacity={clamp((hold - i * 0.1 - 0.25) / 0.2)}>
                  <text x={x + 34} y={topY + layerH * 0.84} fontSize={tall ? 19 : 17}
                    fill={c.danger} fontWeight={800} textAnchor="start">{`${locale === "en" ? "Lost" : "流失"} ${Math.round(drop)}%`}</text>
                </g>
              )}
            </g>
          );
        })}
        <g opacity={clamp((hold - 0.35) / 0.3)}>
          <path d={curve} fill="none" stroke={c.accent} strokeWidth={2.6} strokeDasharray="7 7" strokeLinecap="round" opacity={0.8} />
          {curvePoints.map((pt, i) => <circle key={i} cx={pt.x} cy={pt.y} r={5} fill={c.accent} />)}
          <text x={curvePoints[curvePoints.length - 1]!.x + 10} y={curvePoints[curvePoints.length - 1]!.y + (tall ? 30 : 26)}
            fontSize={tall ? 18 : 16} fill={c.inkMuted} textAnchor="start">{locale === "en" ? "Retention curve" : "留存衰减曲线"}</text>
        </g>
        <g opacity={clamp((hold - 0.55) / 0.25)}>
          <line x1={x + 32} y1={y + panelH - footH * 0.72} x2={x + panelW - 32} y2={y + panelH - footH * 0.72} stroke={c.stroke} strokeWidth={1.4} opacity={0.3} />
          <text x={x + 32} y={y + panelH - footH * 0.72 + (tall ? 30 : 26)} fontSize={tall ? 21 : 19} fill={c.accent} fontWeight={800} textAnchor="start">
            {`${locale === "en" ? "Overall retention" : "整体留存"} ${Math.round(stages[stages.length - 1]!.value)}%`}
          </text>
          <text x={x + panelW - 32} y={y + panelH - footH * 0.72 + (tall ? 30 : 26)} fontSize={tall ? 20 : 18} fill={c.inkMuted} textAnchor="end">
            {`${locale === "en" ? "Total " : "共"} ${stages.length} ${locale === "en" ? " stages" : "个阶段"}`}
          </text>
        </g>
      </g>
    </svg>
  );
}

export default Preview;