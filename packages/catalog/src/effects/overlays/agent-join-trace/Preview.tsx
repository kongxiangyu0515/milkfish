import React from "react";
import { clamp, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { paramsSchema, type Params } from "./schema";
import { label } from "../../talking-head/diagram";

export function Preview({ timeMs, durationMs, timing, aspectRatio, palette, params, className, locale }: EffectPreviewProps<Params>) {
  const en = locale === "en";
  const viewport = getViewport(aspectRatio);
  const scale = Math.min(viewport.width, viewport.height) / 1000;
  const W = viewport.width * 0.88 / scale;
  const H = viewport.height * 0.88 / scale;
  const { isLandscape: wide } = viewport;
  const c = palette.tokens;
  const phase = resolvePhaseProgress(timeMs, durationMs, timing);
  const enter = easeOutCubic(phase.enterProgress);
  const hold = phase.holdProgress;
  const input = paramsSchema.safeParse(params);
  if (!input.success) {
    return <svg viewBox={viewport.viewBox} className={className}>
      <text x="50%" y="50%" textAnchor="middle" fill={c.inkSecondary} fontSize={32}>{en ? "Invalid parameters" : "参数无效"}</text>
    </svg>;
  }
  const { start, workers, finish, slowIndex, status } = input.data;
  const spread = clamp(hold / 0.2);
  const join = status === "done" ? clamp((hold - 0.65) / 0.15) : 0;
  const stateOpacity = 1 - clamp(phase.exitProgress * 2);
  const width = wide ? 336 : W / workers.length - 32;
  const height = 196;
  const midX = W / 2, midY = H / 2;
  const dx = wide ? width / 2 : 0, dy = wide ? 0 : height / 2;
  const firstX = wide ? dx + 4 : midX, firstY = wide ? midY : dy + 4;
  const lastX = W - firstX, lastY = H - firstY;
  const node = (name: string, x: number, y: number, mark: string, failed = false) => (
    <g transform={`translate(${x} ${y})`}>
      <rect x={-width / 2} y={-height / 2} width={width} height={height} rx={28}
        fill={c.surface} stroke={c.stroke} strokeWidth={5} />
      {label(name, 0, -26, width - 32, 34)}
      <g opacity={stateOpacity} fill={failed ? c.danger : mark === "✓" ? c.success : c.inkSecondary}>
        <text y={70} fontSize={38} fontWeight={700}>{mark}</text>
      </g>
    </g>
  );
  function edge(x: number, y: number, toX: number, toY: number, progress: number) {
    const angle = Math.atan2(toY - y, toX - x) * 180 / Math.PI;
    return (
      <g>
        <line x1={x} y1={y} x2={toX} y2={toY} stroke={c.inkMuted} strokeWidth={4} />
        <path d="M-32 -12 L-4 0 L-32 12 Z" transform={`translate(${toX} ${toY}) rotate(${angle})`} fill={c.inkMuted} />
        {progress > 0 && progress < 1 && <circle cx={x + (toX - x) * progress} cy={y + (toY - y) * progress}
          r={15} fill={c.accent} />}
      </g>
    );
  }
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" viewBox={viewport.viewBox}
      className={className} fontFamily="Arial, sans-serif" textAnchor="middle" fill={c.inkPrimary}>
      <rect width="100%" height="100%" fill={c.bg} />
      <g transform={`translate(${viewport.width * 0.06} ${viewport.height * 0.06}) scale(${scale})`}>
        <g opacity={enter * (1 - clamp(phase.exitProgress * 2 - 1) ** 2)}>
          {workers.map((name, i) => {
            const fraction = (i + 0.5) / workers.length;
            const x = wide ? midX : W * fraction;
            const y = wide ? H * fraction : midY;
            const ready = hold >= (i === slowIndex ? 0.65 : 0.45);
            const failed = ready && i === slowIndex && status === "blocked";
            return (
              <g key={name}>
                {edge(firstX + dx, firstY + dy, x - dx, y - dy, spread)}
                {edge(x + dx, y + dy, lastX - dx, lastY - dy, join)}
                {node(name, x, y, failed ? "×" : ready ? "✓" : hold >= 0.2 ? "•••" : "", failed)}
              </g>
            );
          })}
          {node(start, firstX, firstY, en ? "Input" : "输入")}
          {node(finish, lastX, lastY, hold >= 0.8 && status === "done" ? "✓" : en ? "Locked" : "锁定")}
        </g>
      </g>
    </svg>
  );
}

export default Preview;
