import React from "react";
import { clamp, easeInCubic, easeOutBack, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { wrap } from "../../talking-head/type-layout";
import { paramsSchema, defaultParams, type Params } from "./schema";

const thousands = (value: number) => String(Math.round(value)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");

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
  const { author, comment, likes } = parsed.data;

  const dockW = tall ? w * 0.9 : w * 0.68;
  const dockX = (w - dockW) / 2;
  const dockH = tall ? h * 0.24 : h * 0.32;
  const dockY = h - dockH - h * 0.06;
  const pad = tall ? 30 : 26;
  const up = easeOutCubic(clamp(enter * 1.4));
  const fade = easeOutCubic(enter) * (1 - clamp(exit) ** 2);
  const avatarR = tall ? 32 : 28;
  const textSize = tall ? 26 : 23;
  const textX = dockX + pad + avatarR * 2 + 18;
  const lines = wrap(comment, (dockX + dockW - pad - textX) / textSize).slice(0, 2);
  const push = easeInCubic(clamp(exit)) * dockH * 0.4;
  const likeIn = easeOutBack(clamp((hold - 0.22) / 0.24));
  const replyIn = clamp((hold - 0.4) / 0.3);
  const clock = clamp(timeMs, 0, durationMs) / 1000;
  const nameY = dockY + pad + 62;
  const lineY = nameY + (tall ? 40 : 34);
  const bottomY = dockY + dockH - (tall ? 38 : 32);

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} fill={c.inkPrimary}>
      <rect width={width} height={height} fill={c.bg} />
      <g transform={`scale(${scale})`} opacity={fade}>
        <g opacity={clamp(enter * 1.4) * 0.7}>
          <rect x={w * 0.06} y={h * 0.08} width={w * 0.88} height={h * 0.44} rx={26} fill={c.surfaceAlt} />
          <circle cx={w * 0.5} cy={h * 0.3} r={h * 0.085} fill={c.accent} opacity={0.16} />
          <path d={`M${w * 0.5 - h * 0.045} ${h * 0.28} L${w * 0.5 + h * 0.055} ${h * 0.3} L${w * 0.5 - h * 0.045} ${h * 0.325} Z`} fill={c.surface} opacity={0.92} />
        </g>
        <g transform={`translate(0 ${(1 - up) * dockH + push})`}>
          <rect x={dockX} y={dockY} width={dockW} height={dockH} rx={tall ? 28 : 24} fill={c.surface} stroke={c.stroke} strokeWidth={2.2} />
          <g transform={`translate(${dockX + pad} ${dockY + pad + 8})`} opacity={clamp((enter - 0.35) * 2.2)}>
            <rect width={104} height={32} rx={16} fill={c.accent} />
            <text x={52} y={22} fontSize={tall ? 20 : 18} fontWeight={800} fill={c.bg} textAnchor="middle">{locale === "en" ? "Pinned" : "置顶评论"}</text>
          </g>
          <g transform={`translate(${dockX + pad} ${dockY + pad + (tall ? 58 : 50)})`}>
            <circle cx={avatarR} cy={avatarR} r={avatarR} fill={c.accentSoft} stroke={c.accent} strokeWidth={2.6} />
            <text x={avatarR} y={avatarR + 9} fontSize={avatarR * 0.9} fontWeight={800} fill={c.accent} textAnchor="middle">{Array.from(author)[0] ?? "·"}</text>
          </g>
          <text x={textX} y={nameY} fontSize={tall ? 26 : 23} fontWeight={800} fill={c.inkSecondary} textAnchor="start">{author}</text>
          <g opacity={easeOutCubic(clamp((hold - 0.06) / 0.24))}>
            {lines.map((line, i) => (
              <text key={i} x={textX} y={lineY + i * (tall ? 34 : 30)} fontSize={textSize} fill={c.inkPrimary} textAnchor="start">{line}</text>
            ))}
          </g>
          <rect x={dockX + pad} y={bottomY - 34} width={dockW - pad * 2} height={2} fill={c.stroke} opacity={0.22} />
          <text x={dockX + pad} y={bottomY + 6} fontSize={tall ? 21 : 19} fill={c.inkMuted} textAnchor="start">{locale === "en" ? "Just replied" : "刚刚回复"}</text>
          <g transform={`translate(${dockX + dockW - pad - 300} ${bottomY})`} opacity={clamp(replyIn * 1.6)}>
            {[0, 1, 2].map(i => (
              <circle key={i} cx={i * 18} cy={0} r={5.5} fill={c.inkMuted} opacity={0.35 + 0.4 * clamp(0.5 + 0.5 * Math.sin(clock * 3 + i * 1.2))} />
            ))}
            <text x={64} y={6} fontSize={tall ? 21 : 19} fill={c.inkMuted} textAnchor="start">{locale === "en" ? " replies" : "条回复"}</text>
          </g>
          <g transform={`translate(${dockX + dockW - pad - 96} ${bottomY}) scale(${0.7 + 0.3 * clamp(likeIn)})`} opacity={clamp(likeIn * 1.6)}>
            <g transform={`scale(${1 + 0.12 * Math.max(0, Math.sin(clock * 3.6))})`}>
              <path d="M0 15 C-20 2 -22 -15 -8 -18 C-3 -19 0 -14 0 -11 C0 -14 3 -19 8 -18 C22 -15 20 2 0 15 Z" fill={c.accent} />
            </g>
            <text x={28} y={7} fontSize={tall ? 24 : 22} fontWeight={800} fill={c.accent} textAnchor="start">{thousands(likes)}</text>
          </g>
        </g>
      </g>
    </svg>
  );
}

export default Preview;