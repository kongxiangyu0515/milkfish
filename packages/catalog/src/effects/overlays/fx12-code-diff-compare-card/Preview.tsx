import React from "react";
import { clamp, easeOutBack, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { fit } from "../../../core/type-layout";
import { paramsSchema, type Params } from "./schema";

export function Preview({ locale, timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const { width, height, viewBox } = getViewport(aspectRatio);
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
  const { title, before, after } = parsed.data;
  const rows = [
    ...before.map(text => ({ text, removed: true })),
    ...after.map(text => ({ text, removed: false })),
  ];
  const cardW = Math.min(w * .9, 1000);
  const cardH = Math.min(h * .72, 640);
  const cardX = (w - cardW) / 2;
  const cardY = (h - cardH) / 2;
  const rowH = Math.min((cardH - 150) / rows.length, 62);
  const listTop = cardY + 120;
  const tally = easeOutBack(clamp((hold - .72) / .2));
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="ui-monospace, monospace" fontWeight={600} fill={c.inkPrimary}>
      <rect width={width} height={height} fill={c.bg}/>
      <g transform={`scale(${scale})`} opacity={easeOutCubic(enter) * (1 - exit ** 2)}>
        <rect x={cardX} y={cardY} width={cardW} height={cardH} rx={26} fill={c.surface} stroke={c.stroke} strokeWidth={2.5}/>
        <rect x={cardX} y={cardY} width={cardW} height={64} rx={26} fill={c.surfaceAlt}/>
        <text x={cardX + 34} y={cardY + 42} fontSize={30} fontWeight={800} textAnchor="start">{title}</text>
        <text x={cardX + cardW - 34} y={cardY + 42} fontSize={26} textAnchor="end" fill={c.inkMuted}>
          {(locale === "en" ? "Changes " : "改动 ") + rows.length}
        </text>
        {rows.map((row, i) => {
          const reveal = easeOutCubic(clamp(hold * 2.8 - i * .16));
          const tone = row.removed ? c.danger : c.success;
          const body = row.text.replace(/^[+-]\s*/, "");
          const mark = row.removed ? "−" : "+";
          return <g key={row.text} opacity={clamp(reveal * 1.4)}
            transform={"translate(" + (cardX + 28 + (1 - reveal) * -18) + " " + (listTop + rowH * i) + ")"}>
            <rect width={cardW - 56} height={rowH - 8} rx={10} fill={tone} opacity={.16}/>
            <text x={14} y={(rowH - 8) / 2 + 9} fontSize={22} fill={c.inkMuted} textAnchor="start">{String(i + 1)}</text>
            <text x={54} y={(rowH - 8) / 2 + 9} fontSize={24} fill={tone} textAnchor="start" fontWeight={800}>{mark}</text>
            <text x={88} y={(rowH - 8) / 2 + 9} fontSize={fit(body, cardW - 160, 26)}
              textAnchor="start" fill={c.inkPrimary}>{body}</text>
          </g>;
        })}
        <g opacity={clamp(tally * 1.4)} transform={"translate(" + (cardX + cardW - 34) + " " + (listTop + rowH * rows.length + 24) + ") scale(" + (.6 + .4 * tally) + ")"}>
          <rect x={-170} y={-26} width={170} height={52} rx={26} fill={c.accentSoft}/>
          <text y={9} fontSize={24} fill={c.accent} fontWeight={800} textAnchor="middle">
            {(locale === "en" ? "Added " : "增 ") + after.length + (locale === "en" ? " · Removed " : " · 删 ") + before.length}
          </text>
        </g>
      </g>
    </svg>
  );
}

export default Preview;