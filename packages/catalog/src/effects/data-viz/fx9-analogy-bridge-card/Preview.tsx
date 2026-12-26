import React from "react";
import { clamp, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { Label } from "../Label";
import { fit } from "../../talking-head/type-layout";
import { paramsSchema, type Params } from "./schema";

export function Preview({ locale, timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const { width, height, viewBox, isPortrait: tall } = getViewport(aspectRatio);
  const scale = Math.min(width, height) / 1000;
  const w = width / scale, h = height / scale;
  const c = palette.tokens;
  const { enterProgress: enter, holdProgress: hold, exitProgress: exit } =
    resolvePhaseProgress(timeMs, durationMs, timing);
  const parsed = paramsSchema.safeParse(params);
  if (!parsed.success) return <svg viewBox={viewBox} className={className}>
    <rect width={width} height={height} fill={c.bg}/>
    <text x={width / 2} y={height / 2} textAnchor="middle" fontSize={32} fill={c.inkPrimary}>No data</text>
  </svg>;
  const { title, concept, analogy, bridge } = parsed.data;
  const span = tall ? h * .25 : w * .3;
  const cardW = tall ? w * .74 : w * .3;
  const cardH = tall ? h * .17 : h * .44;
  const gap = (1 - easeOutCubic(enter)) * span * .3;
  const cx = w / 2, cy = tall ? h * .48 : h * .55;
  const aPos = tall ? { x: cx, y: cy - span - cardH * .4 - gap } : { x: cx - span - gap, y: cy };
  const bPos = tall ? { x: cx, y: cy + span + cardH * .4 + gap } : { x: cx + span + gap, y: cy };
  const bridgeP = easeOutCubic(clamp((hold - .06) / .3));
  const grow = easeOutCubic(clamp((hold - .2) / .3));
  const lineY = tall ? 0 : 0;
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} textAnchor="middle" fill={c.inkPrimary}>
      <rect width={width} height={height} fill={c.bg}/>
      <g transform={`scale(${scale})`} opacity={easeOutCubic(enter) * (1 - exit ** 2)}>
        <rect x={w * .06} y={h * .06} width={w * .88} height={h * .88} rx={32} fill={c.surface} stroke={c.stroke}/>
        <text x={w / 2} y={h * .14} fontSize={42} fontWeight={700}>{title}</text>
        {tall ? <g>
          <line x1={cx} y1={aPos.y + cardH / 2} x2={cx} y2={bPos.y - cardH / 2} stroke={c.accent} strokeWidth={4}
            strokeDasharray="4 14" opacity={grow}/>
        </g> : <g>
          <line x1={aPos.x + cardW / 2} y1={cy + lineY} x2={bPos.x - cardW / 2} y2={cy + lineY} stroke={c.accent}
            strokeWidth={4} strokeDasharray="4 14" opacity={grow}/>
        </g>}
        {[
          { pos: aPos, tag: (locale === "en" ? "Concept" : "抽象概念"), body: concept, tone: c.accentSoft },
          { pos: bPos, tag: (locale === "en" ? "Example" : "生活场景"), body: analogy, tone: c.surfaceAlt },
        ].map(card => <g key={card.tag} transform={`translate(${card.pos.x} ${card.pos.y})`}>
          <rect x={-cardW / 2} y={-cardH / 2} width={cardW} height={cardH} rx={26} fill={card.tone}
            stroke={c.stroke} strokeWidth={2}/>
          <rect x={-cardW / 2 + 26} y={-cardH / 2 + 22} width={152} height={44} rx={22} fill={c.surface}/>
          <text x={-cardW / 2 + 102} y={-cardH / 2 + 52} fontSize={24} fill={c.inkMuted}>{card.tag}</text>
          <Label x={0} y={cardH * .12} width={cardW - 60} size={Math.min(48, cardH * .34)}>{card.body}</Label>
        </g>)}
        <g transform={`translate(${cx} ${cy}) scale(${bridgeP})`} opacity={bridgeP}>
          <circle r={74} fill={c.accent}/>
          <text y={11} fontSize={fit(bridge, 118, 36)} fontWeight={900} fill={c.bg}>{bridge}</text>
        </g>
      </g>
    </svg>
  );
}

export default Preview;