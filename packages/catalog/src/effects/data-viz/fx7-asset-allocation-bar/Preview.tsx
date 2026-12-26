import React from "react";
import { clamp, easeInCubic, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { fit } from "../../../core/type-layout";
import type { Params } from "./schema";

const SEGMENT_COLORS = ["accent", "accentAlt", "success", "danger", "highlight", "inkMuted"] as const;

export function Preview({ locale, timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const { width: w, height: h, viewBox } = getViewport(aspectRatio);
  const c = palette.tokens;
  const { enterProgress, holdProgress, exitProgress } = resolvePhaseProgress(timeMs, durationMs, timing);
  const enter = easeOutCubic(enterProgress);
  const exit = easeInCubic(exitProgress);
  const { title, items } = params;

  const rows = items.map(s => {
    const [name = "", share = "0"] = s.split(",");
    return { name, share: Number(share) };
  });

  const padX = w * 0.1;
  const barW = w - padX * 2;
  const barY = h * 0.34;
  const barH = 92;
  const reveal = (i: number) => easeOutCubic(clamp((holdProgress - i * 0.5 / rows.length) / 0.18));
  const unit = barW / 100;
  const gap = 4;

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%"
      className={className} fontFamily="Arial, sans-serif" fill={c.inkPrimary} fontWeight={600}>
      <rect width={w} height={h} fill={c.bg} />
      <g opacity={enter * (1 - exit)}>
        <text x={padX} y={h * 0.14} fontSize={fit(title, barW, 44)}>{title}</text>

        {rows.map((r, i) => {
          const p = reveal(i);
          const start = rows.slice(0, i).reduce((s, x) => s + x.share, 0);
          const x = padX + unit * start + gap / 2;
          const width = Math.max(0, unit * r.share * p - gap);
          const color = c[SEGMENT_COLORS[i % SEGMENT_COLORS.length]!];
          return <rect key={i} x={x} y={barY} width={width} height={barH} rx={8} fill={color} />;
        })}

        {rows.map((r, i) => {
          const p = reveal(i);
          const col = c[SEGMENT_COLORS[i % SEGMENT_COLORS.length]!];
          const row = Math.floor(i / 2);
          const colIdx = i % 2;
          const ly = h * 0.52 + row * 76;
          const lx = padX + colIdx * (barW / 2);
          return (
            <g key={i} opacity={p} transform={`translate(${lx} ${ly})`}>
              <rect y={-22} width={26} height={26} rx={6} fill={col} />
              <text x={40} fontSize={28} fill={c.inkSecondary}>{r.name}</text>
              <text x={barW / 2 - 12} textAnchor="end" fontSize={30}>{r.share}%</text>
            </g>
          );
        })}

        <text x={padX} y={h * 0.97} fontSize={20} fill={c.inkMuted}>{locale === "en" ? "Illustration only · Not investment advice" : "示例配置 · 非投资建议 · 仅供说明"}</text>
      </g>
    </svg>
  );
}

export default Preview;
