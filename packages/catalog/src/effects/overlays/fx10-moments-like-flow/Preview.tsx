import React from "react";
import { clamp, easeInCubic, easeOutBack, easeOutCubic, resolvePhaseProgress, staggerProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { fit, wrap } from "../../talking-head/type-layout";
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
  const { author, text, likes } = parsed.data;

  const cardW = tall ? w * 0.86 : w * 0.6;
  const cardH = Math.min(h * 0.6, cardW * 0.9);
  const x = tall ? (w - cardW) / 2 : w * 0.09;
  const y = (h - cardH) / 2;
  const pad = cardW * 0.06;
  const drop = (1 - easeOutCubic(clamp(enter))) * h * 0.12;
  const fade = easeOutCubic(enter) * (1 - clamp(exit) ** 2);
  const lines = wrap(text, (cardW - pad * 2) / (tall ? 26 : 24)).slice(0, 3);
  const lineH = tall ? 36 : 33;
  const shownLikes = Math.round(likes * easeOutCubic(clamp((hold - 0.06) / 0.3)));
  const heartPop = clamp((hold - 0.16) / 0.24);
  const bubbles = [(locale === "en" ? "Great angle!" : "这个角度太好了"), (locale === "en" ? "Take me next time" : "下次带我去"), (locale === "en" ? "Saved" : "已经收藏")];
  const commentSize = tall ? 22 : 20;
  const bubbleGap = tall ? 74 : 88;
  const bubbleTop = tall ? y + cardH + 26 : y + cardH * 0.26;

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} fill={c.inkPrimary}>
      <rect width={width} height={height} fill={c.bg} />
      <g transform={`scale(${scale})`} opacity={fade}>
        <g transform={`translate(0 ${drop + easeInCubic(clamp(exit)) * h * 0.1})`}>
          <rect x={x} y={y} width={cardW} height={cardH} rx={26} fill={c.surface} stroke={c.stroke} strokeWidth={2.2} />
          <circle cx={x + pad + 26} cy={y + pad + 26} r={26} fill={c.accentSoft} stroke={c.accent} strokeWidth={2.4} />
          <text x={x + pad + 26} y={y + pad + 35} fontSize={26} fontWeight={800} fill={c.accent} textAnchor="middle">{Array.from(author)[0] ?? "·"}</text>
          <text x={x + pad + 66} y={y + pad + 20} fontSize={tall ? 27 : 25} fontWeight={800} fill={c.inkPrimary} textAnchor="start">{author}</text>
          <text x={x + pad + 66} y={y + pad + 48} fontSize={18} fill={c.inkMuted} textAnchor="start">{locale === "en" ? "3 minutes ago" : "三分钟前"}</text>
          <g opacity={easeOutCubic(clamp((hold - 0.04) / 0.22))}>
            {lines.map((line, i) => (
              <text key={i} x={x + pad} y={y + pad + 96 + lineH * i} fontSize={tall ? 26 : 24} fill={c.inkSecondary} textAnchor="start">{line}</text>
            ))}
          </g>
          <rect x={x + pad} y={y + cardH * 0.56} width={cardW - pad * 2} height={cardH * 0.3} rx={18} fill={c.surfaceAlt} />
          <circle cx={x + pad + (cardW - pad * 2) * 0.72} cy={y + cardH * 0.66} r={cardH * 0.07} fill={c.accent} opacity={0.8} />
          <path d={`M${x + pad} ${y + cardH * 0.83} L${x + pad + (cardW - pad * 2) * 0.3} ${y + cardH * 0.63} L${x + pad + (cardW - pad * 2) * 0.48} ${y + cardH * 0.73} L${x + pad + (cardW - pad * 2) * 0.66} ${y + cardH * 0.6} L${x + pad + (cardW - pad * 2)} ${y + cardH * 0.83} Z`}
            fill={c.stroke} opacity={0.55} />
          <g transform={`translate(${x + pad} ${y + cardH - 44})`}>
            <g transform={`scale(${1 + 0.28 * Math.sin(Math.PI * heartPop)})`}>
              <path d="M0 15 C-20 2 -22 -15 -8 -18 C-3 -19 0 -14 0 -11 C0 -14 3 -19 8 -18 C22 -15 20 2 0 15 Z" fill={c.accent} />
            </g>
            <text x={34} y={7} fontSize={24} fontWeight={800} fill={c.accent} textAnchor="start">{thousands(shownLikes)}</text>
            <g transform={`translate(${cardW - pad * 2 - 190} 0)`} opacity={clamp((hold - 0.3) / 0.2)}>
              <circle cx={14} cy={-4} r={22} fill={c.accentSoft} />
              <text x={14} y={4} fontSize={20} fill={c.inkSecondary} textAnchor="middle">{locale === "en" ? "Likes" : "赞"}</text>
              <circle cx={62} cy={-4} r={22} fill={c.surfaceAlt} />
              <text x={62} y={4} fontSize={20} fill={c.inkSecondary} textAnchor="middle">{locale === "en" ? "Comments" : "评"}</text>
            </g>
          </g>
        </g>
        {bubbles.map((label, i) => {
          const p = easeOutBack(clamp(staggerProgress(clamp(hold * 2.4), i, bubbles.length, 0.45)));
          const bubbleW = commentSize * (Array.from(label).length + 2.4);
          const by = bubbleTop + i * bubbleGap;
          const bx = tall ? Math.max(18, w - bubbleW - 20) : Math.min(x + cardW + 26, w - bubbleW - 20);
          return (
            <g key={i} opacity={clamp(p * 1.4) * (1 - clamp(exit) * 1.3)}
              transform={`translate(${bx + (1 - p) * 90} ${by + (1 - p) * -18})`}>
              <rect width={bubbleW} height={tall ? 56 : 50} rx={tall ? 26 : 24} fill={c.surface} stroke={c.stroke} strokeWidth={1.8} />
              <path d={`M0 ${tall ? 20 : 18} L-16 ${tall ? 26 : 23} L4 ${tall ? 34 : 30} Z`} fill={c.surface} stroke={c.stroke} strokeWidth={1.8} />
              <text x={bubbleW / 2} y={tall ? 36 : 33} fontSize={commentSize} fill={c.inkSecondary} textAnchor="middle">{label}</text>
            </g>
          );
        })}
      </g>
    </svg>
  );
}

export default Preview;