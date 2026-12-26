import React from "react";
import { clamp, easeInCubic, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { fit } from "../../../core/type-layout";
import type { Params } from "./schema";

export function Preview({ locale, timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const { width: w, height: h, viewBox } = getViewport(aspectRatio);
  const c = palette.tokens;
  const { enterProgress, holdProgress, exitProgress } = resolvePhaseProgress(timeMs, durationMs, timing);
  const enter = easeOutCubic(enterProgress);
  const exit = easeInCubic(exitProgress);
  const { title, rows } = params;

  const data = rows.map(s => {
    const [name = "", content = "", rating = ""] = s.split(",");
    return { name, content, rating };
  });
  const ratingColor = (r: string) => /长|高|强|优/.test(r) ? c.success : /短|低|弱|差|非保证|关注/.test(r) ? c.danger : c.inkMuted;

  const padX = w * 0.08;
  const cardW = w - padX * 2;
  const rowH = Math.min(120, h * 0.16);
  const topY = h * 0.22;
  const reveal = (i: number) => easeOutCubic(clamp((holdProgress - i * 0.6 / data.length) / 0.16));
  const col1 = cardW * 0.24;
  const col2 = cardW * 0.5;

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%"
      className={className} fontFamily="Arial, sans-serif" fill={c.inkPrimary} fontWeight={600}>
      <rect width={w} height={h} fill={c.bg} />
      <g opacity={enter * (1 - exit)}>
        <text x={padX} y={h * 0.12} fontSize={fit(title, cardW, 44)}>{title}</text>

        {data.map((d, i) => {
          const p = reveal(i);
          const y = topY + i * (rowH + 18) + 20 * (1 - p);
          const rc = ratingColor(d.rating);
          return (
            <g key={i} opacity={p} transform={`translate(${padX} ${y})`}>
              <rect width={cardW} height={rowH} rx={18} fill={c.surface} stroke={c.stroke} strokeWidth={2} />
              <rect x={0} y={0} width={9} height={rowH} rx={4.5} fill={rc} />
              <text x={34} y={rowH / 2 + 12} fontSize={30}>{d.name}</text>
              <text x={col1} y={rowH / 2 + 12} fontSize={28} fill={c.inkSecondary}>{d.content}</text>
              <rect x={col1 + col2} y={rowH / 2 - 24} width={cardW - col1 - col2 - 24} height={48} rx={24} fill={c.accentSoft} />
              <text x={col1 + col2 + (cardW - col1 - col2 - 24) / 2} y={rowH / 2 + 12} textAnchor="middle" fontSize={26} fill={rc}>{d.rating}</text>
            </g>
          );
        })}

        <text x={padX} y={h * 0.97} fontSize={20} fill={c.inkMuted}>{locale === "en" ? "Illustration · See policy terms" : "示意汇总 · 具体以条款为准"}</text>
      </g>
    </svg>
  );
}

export default Preview;
