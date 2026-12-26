import React from "react";
import { clamp, easeInCubic, easeOutCubic, easeInOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { fit } from "../../talking-head/type-layout";
import type { Params } from "./schema";

export function Preview({ timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const viewport = getViewport(aspectRatio);
  const scale = Math.min(viewport.width, viewport.height) / 720;
  const w = viewport.width / scale;
  const h = viewport.height / scale;
  const c = palette.tokens;
  const { enterProgress: enter, holdProgress: hold, exitProgress: exit } = resolvePhaseProgress(timeMs, durationMs, timing);
  const exitEase = easeInCubic(exit);
  const { stages } = params;
  const n = stages.length;
  const cx = w / 2;
  const cy = h / 2;
  const R = Math.min(w, h) * 0.30;
  const trace = easeOutCubic(enter);
  const active = Math.min(n - 1, Math.floor(clamp(hold) * n));
  const circle = (angle: number, r = R) => ({
    x: cx + r * Math.cos(angle),
    y: cy + r * Math.sin(angle),
  });
  const angleFor = (i: number) => -Math.PI / 2 + (i * 2 * Math.PI) / n;
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewport.viewBox} width="100%" height="100%"
      className={className} fontFamily="Arial, sans-serif" fill={c.inkPrimary}>
      <rect width="100%" height="100%" fill={c.bg} />
      <g transform={`scale(${scale})`} opacity={1 - exitEase}>
        <circle cx={cx} cy={cy} r={R * (0.4 + 0.6 * trace)} fill="none" stroke={c.stroke} strokeWidth={4}
          pathLength={1} strokeDasharray={1} strokeDashoffset={1 - trace} />
        {stages.map((stage, i) => {
          const a = angleFor(i);
          const p = circle(a);
          const pop = easeOutCubic(clamp(enter * 2.4 - i / Math.max(1, n - 1)));
          const nodeR = 56 * pop * (1 - 0.4 * exitEase);
          const on = i === active;
          const pulse = on ? 0.5 + 0.5 * Math.sin(clamp(hold) * Math.PI * 2) : 0;
          const ringR = nodeR + 6 + 8 * pulse;
          return (
            <g key={i} opacity={pop}>
              {on && <circle cx={p.x} cy={p.y} r={ringR} fill="none" stroke={c.accent} strokeWidth={3} opacity={0.5 + 0.5 * pulse} />}
              <circle cx={p.x} cy={p.y} r={nodeR} fill={on ? c.accent : c.surfaceAlt} stroke={on ? c.accent : c.stroke} strokeWidth={3} />
              <text x={p.x} y={p.y} textAnchor="middle" dominantBaseline="middle"
                fontSize={fit(stage, nodeR * 1.6, 26)} fontWeight={700} fill={on ? c.bg : c.inkPrimary}>{stage}</text>
              {i < n - 1 && (
                <path d={`M${circle(a, R * 0.62).x} ${circle(a, R * 0.62).y} L${circle(a + Math.PI * 2 / n, R * 0.62).x} ${circle(a + Math.PI * 2 / n, R * 0.62).y}`}
                  stroke={c.inkMuted} strokeWidth={3} strokeDasharray="1 8" strokeLinecap="round" opacity={pop} />
              )}
            </g>
          );
        })}
      </g>
    </svg>
  );
}

export default Preview;
