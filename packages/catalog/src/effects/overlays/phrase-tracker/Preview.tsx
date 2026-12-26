import React from "react";
import { clamp, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { paramsSchema, type Params } from "./schema";
import { em } from "../../talking-head/type-layout";

export function Preview({ locale, timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const viewport = getViewport(aspectRatio);
  const scale = Math.min(viewport.width, viewport.height) / 100;
  const w = viewport.width / scale;
  const h = viewport.height / scale;
  const c = palette.tokens;
  const phase = resolvePhaseProgress(timeMs, durationMs, timing);
  const enter = phase.enterProgress;
  const exit = phase.exitProgress ** 2;
  const input = paramsSchema.safeParse(params);
  const { chunks, cueFractions } = input.success ? input.data : { chunks: [], cueFractions: [] };
  const n = chunks.length;
  const cues = cueFractions.length ? cueFractions : Array.from({ length: n + 1 }, (_, i) => i / Math.max(n, 1));
  const widths = chunks.map(chunk => em(chunk) + 0.64);
  const total = widths.reduce((sum, width) => sum + width, 0);
  const size = Math.min(7.2, (w * 0.76) / Math.max(total, 1));
  const boxes = widths.map((units, i) => ({
    center: w / 2 + (widths.slice(0, i).reduce((a, b) => a + b, 0) + (units - total) / 2) * size,
    width: units * size,
  }));
  const t = phase.holdProgress;
  const boundary = cues.findIndex(value => value > t);
  const index = boundary < 0 ? n - 1 : boundary - 1;
  const current = boxes[index];
  const next = boxes[index + 1] ?? current;
  const travel = current ? clamp(((t - cues[index]!) / (cues[index + 1]! - cues[index]!) - 0.8) * 5) : 0;
  const center = current && next ? current.center + travel * (next.center - current.center) : w / 2;
  const width = current && next ? current.width + travel * (next.width - current.width) : 0;
  const height = size * 1.44 * (1 - exit);
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" viewBox={viewport.viewBox}
      className={className} fontFamily="Arial, sans-serif" fill={c.inkPrimary}>
      <rect width="100%" height="100%" fill={c.bg} />
      <g transform={`scale(${scale})`}>
        <g transform={`translate(0 ${h * 0.76})`} opacity={easeOutCubic(enter) * (1 - exit)} textAnchor="middle">
          {current ? (
            <>
              <rect x={center - width / 2} y={-size * 0.35 - height / 2} width={width} height={height}
                rx={size * 0.32} fill={c.accentSoft} />
              {boxes.map((box, i) => (
                <text key={i} x={box.center} fontSize={size} fontWeight={700}>{chunks[i]}</text>
              ))}
            </>
          ) : <text x={w / 2} fill={c.inkMuted} fontSize={4}>{locale === "en" ? "No captions" : "暂无字幕"}</text>}
        </g>
      </g>
    </svg>
  );
}

export default Preview;
