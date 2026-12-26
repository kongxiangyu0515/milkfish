import React from "react";
import { clamp, easeInCubic, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { fit } from "../type-layout";
import type { Params } from "./schema";

export function Preview({ timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const viewport = getViewport(aspectRatio);
  const scale = Math.min(viewport.width, viewport.height) / 720;
  const w = viewport.width / scale;
  const h = viewport.height / scale;
  const c = palette.tokens;
  const phase = resolvePhaseProgress(timeMs, durationMs, timing);
  const enter = phase.enterProgress;
  const exit = easeInCubic(phase.exitProgress);
  const { name, role, chapterTag, position } = params;
  const right = position === "right";
  const width = Math.min(610, w * 0.78);
  const x = right ? w * 0.92 - width : w * 0.08;
  const y = h * (viewport.isPortrait ? 0.8 : 0.9) - 216;
  const spine = easeOutCubic(clamp(enter * 520 / 160)) * (1 - clamp((exit - 0.55) / 0.45));
  const lamp = 0.75 + 0.25 * Math.cos(4 * Math.PI * phase.holdProgress);
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewport.viewBox} width="100%" height="100%"
      className={className} fontFamily="Arial, sans-serif" fill={c.inkPrimary}>
      <rect width="100%" height="100%" fill={c.bg} />
      <g transform={`scale(${scale})`}>
        <g transform={`translate(${x} ${y})`}>
          <path d={`M0 232H${width}m-12 -6v12M12 226v12`} stroke={c.stroke} />
          <rect x={right ? width + 6 : -16} y={216 * (1 - spine)} width={10} height={216 * spine} fill={c.accent} />
          <g opacity={clamp(enter * 3) * (1 - exit)} transform={`translate(${right ? width - 252 : 0} 0)`}>
            <rect width={252} height={48} rx={8} fill={c.surfaceAlt} />
            <circle cx={24} cy={24} r={9} fill={c.success} opacity={lamp} />
            <text x={48} y={31} fontSize={fit(chapterTag, 188, 20)} fontWeight={700}>{chapterTag}</text>
          </g>
          {[name, role].map((label, i) => {
            const plate = width * (1 - i * 0.18);
            const wipe = easeOutCubic(clamp((enter * 520 - 80 - 120 * i) / 320));
            const visible = plate * wipe * (1 - clamp((exit - (1 - i) * 0.2) / 0.8));
            const height = i ? 60 : 94;
            return (
              <svg key={i} x={right ? width - visible : 0} y={i ? 156 : 56} width={visible} height={height} overflow="hidden">
                <g transform={`translate(${right ? visible - plate : 0} 0)`}>
                  <rect width={plate} height={height} rx={6} fill={i ? c.accentSoft : c.surface} stroke={c.stroke} strokeWidth={3} />
                  <text x={right ? plate - 24 : 24} textAnchor={right ? "end" : "start"} y={i ? 40 : 66}
                    fontSize={fit(label, plate - 48, i ? 30 : 58)} fontWeight={i ? 500 : 800}>{label}</text>
                </g>
              </svg>
            );
          })}
        </g>
      </g>
    </svg>
  );
}

export default Preview;
