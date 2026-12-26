import React from "react";
import { clamp, easeInCubic, easeOutBack, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { fit } from "../../talking-head/type-layout";
import { paramsSchema, defaultParams, type Params } from "./schema";

const thousands = (value: number) => String(Math.round(value)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");

export function Preview({ locale, timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const { width, height, viewBox, isPortrait: tall } = getViewport(aspectRatio);
  const scale = Math.min(width, height) / 1000;
  const w = width / scale, h = height / scale;
  const c = palette.tokens;
  const { enterProgress: enter, holdProgress: hold, exitProgress: exit } =
    resolvePhaseProgress(timeMs, durationMs, timing);
  const parsed = paramsSchema.safeParse(params);
  if (!parsed.success) return <svg viewBox={viewBox} className={className}>
    <rect width={width} height={height} fill={c.bg} />
    <text x={width / 2} y={height / 2} textAnchor="middle" fontSize={32} fill={c.inkPrimary}>No data</text>
  </svg>;
  const { title, caption, likes } = parsed.data;

  const cardW = tall ? w * 0.84 : w * 0.64;
  const cardH = tall ? Math.min(h * 0.76, cardW * 0.94) : Math.min(h * 0.76, cardW * 1.12);
  const x = (w - cardW) / 2, y = (h - cardH) / 2;
  const pad = cardW * 0.055;
  const coverH = cardH * 0.46;
  const snap = easeOutBack(clamp(enter));
  const lift = easeOutCubic(enter);
  const drift = easeInCubic(clamp(exit)) * h * 0.16;
  const fade = lift * (1 - clamp(exit) ** 2);
  const titleSize = fit(title, cardW - pad * 2, tall ? 46 : 40);
  const captionSize = tall ? 25 : 23;
  const shownLikes = Math.round(likes * easeOutCubic(clamp((hold - 0.04) / 0.3)));
  const pulse = 1 + 0.16 * Math.max(0, Math.sin(Math.PI * clamp((hold - 0.1) / 0.2)));
  const cx = x + cardW / 2;

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} fill={c.inkPrimary}>
      <rect width={width} height={height} fill={c.bg} />
      <g transform={`scale(${scale})`} opacity={fade}>
        <g transform={`translate(${cx} ${y + cardH / 2 + drift}) rotate(${-4 * (1 - clamp(enter))}) scale(${0.84 + 0.16 * snap}) translate(${-cx} ${-(y + cardH / 2)})`}>
          <rect x={x} y={y} width={cardW} height={cardH} rx={30} fill={c.surface} stroke={c.stroke} strokeWidth={2.4} />
          <rect x={x + pad} y={y + pad} width={cardW - pad * 2} height={coverH} rx={20} fill={c.surfaceAlt} />
          <circle cx={x + cardW - pad - coverH * 0.3} cy={y + pad + coverH * 0.32} r={coverH * 0.14} fill={c.accent} opacity={0.85} />
          <path d={`M${x + pad} ${y + pad + coverH - 18} L${x + pad + cardW * 0.26} ${y + pad + coverH * 0.5} L${x + pad + cardW * 0.42} ${y + pad + coverH * 0.78} L${x + pad + cardW * 0.62} ${y + pad + coverH * 0.4} L${x + cardW - pad} ${y + pad + coverH - 18} Z`}
            fill={c.stroke} opacity={0.6} />
          <g opacity={clamp(enter * 1.6)}>
            <rect x={x + pad + 18} y={y + pad + 18} width={coverH * 0.78} height={34} rx={17} fill={c.bg} opacity={0.8} />
            <circle cx={x + pad + 38} cy={y + pad + 35} r={8} fill={c.accent} />
            <rect x={x + pad + 54} y={y + pad + 29} width={coverH * 0.42} height={11} rx={5.5} fill={c.inkMuted} opacity={0.6} />
          </g>
          <g opacity={easeOutCubic(clamp((hold - 0.02) / 0.16))}>
            <text x={x + pad} y={y + pad + coverH + 64} fontSize={titleSize} fontWeight={800} fill={c.inkPrimary}>{title}</text>
            <text x={x + pad} y={y + pad + coverH + 106} fontSize={captionSize} fill={c.inkSecondary}>{Array.from(caption).slice(0, 28).join("")}</text>
          </g>
          <g transform={`translate(${x + pad} ${y + cardH - 52})`} opacity={clamp((hold - 0.18) / 0.18)}>
            <circle cx={24} cy={0} r={24} fill={c.accentSoft} stroke={c.accent} strokeWidth={2.4} />
            <text x={24} y={9} fontSize={24} fontWeight={800} fill={c.accent} textAnchor="middle">{Array.from(title)[0] ?? "·"}</text>
            <text x={64} y={4} fontSize={24} fill={c.inkSecondary} textAnchor="start">{locale === "en" ? "Author" : "笔记作者"}</text>
            <text x={64} y={30} fontSize={18} fill={c.inkMuted} textAnchor="start">{locale === "en" ? "Just posted" : "刚刚发布"}</text>
          </g>
          <g transform={`translate(${x + cardW - pad - 16} ${y + cardH - 52})`} opacity={clamp((hold - 0.24) / 0.2)}>
            <g transform={`scale(${pulse})`}>
              <path d="M0 18 C-24 2 -26 -18 -10 -21 C-3 -22 0 -16 0 -13 C0 -16 3 -22 10 -21 C26 -18 24 2 0 18 Z" fill={c.accent} />
            </g>
            <text x={-34} y={9} fontSize={28} fontWeight={800} fill={c.accent} textAnchor="end">{thousands(shownLikes)}</text>
          </g>
          <g transform={`translate(${x + cardW - 40} ${y - 10})`} opacity={clamp(enter * 2)}>
            <path d="M-22 0 H22 V60 L0 46 L-22 60 Z" fill={c.accent} />
            <path d="M-8 18 H8 M-8 29 H8" stroke={c.bg} strokeWidth={3} strokeLinecap="round" />
          </g>
        </g>
        <g opacity={clamp((enter - 0.4) * 2) * (1 - clamp(exit) * 1.4)}>
          <rect x={x + cardW - 124} y={y - 34} width={112} height={40} rx={20} fill={c.accent} />
          <text x={x + cardW - 68} y={y - 7} fontSize={22} fontWeight={800} fill={c.bg} textAnchor="middle">{locale === "en" ? "Photo journal" : "图文笔记"}</text>
        </g>
      </g>
    </svg>
  );
}

export default Preview;