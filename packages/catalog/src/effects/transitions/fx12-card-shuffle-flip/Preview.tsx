import React, { useId } from "react";
import { clamp, easeInOutCubic, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { Scene } from "../Scene";
import { paramsSchema, type Params } from "./schema";

export function Preview({ timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  // useId stays above the early return so the hook order never changes.
  const uid = "fx12cf" + useId().replace(/[^a-zA-Z0-9]/g, "");
  const { width, height, viewBox } = getViewport(aspectRatio);
  const scale = Math.min(width, height) / 1000;
  const w = width / scale, h = height / scale;
  const c = palette.tokens;
  const phase = resolvePhaseProgress(timeMs, durationMs, timing);
  const parsed = paramsSchema.safeParse(params);
  const cards = parsed.success ? parsed.data.cards : 3;
  const p = phase.rawProgress;
  const cardW = Math.min(w * .42, h * .5, 440);
  const cardH = cardW * 1.24;
  const cx = w / 2, cy = h / 2;
  const away = easeOutCubic(clamp((p - .9) / .1));
  const incoming = p >= .5;
  const clipId = uid + "card";
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} textAnchor="middle" fill={c.inkPrimary}>
      <defs>
        <clipPath id={clipId}>
          <rect x={0} y={0} width={cardW} height={cardH} rx={cardW * .08}/>
        </clipPath>
      </defs>
      <rect width="100%" height="100%" fill={c.bg}/>
      <g transform={`scale(${scale})`}>
        <Scene w={w} h={h} tokens={c} incoming={incoming} label={incoming ? "SCENE B" : "SCENE A"}/>
        <rect width={w} height={h} fill={c.bg} opacity={.4 + .2 * clamp(p)}/>
        {Array.from({ length: cards }, (_, i) => {
          const order = i;
          const local = clamp((p - .08 - order * .07) / .5);
          const eased = easeInOutCubic(local);
          const sx = Math.max(.04, Math.abs(Math.cos(eased * Math.PI)));
          const lift = (1 - local) * (order - (cards - 1) / 2);
          const offX = lift * cardW * .16 + Math.sign(order - (cards - 1) / 2) * away * (w * .5);
          const offY = lift * cardH * .06;
          const fade = 1 - away;
          const front = Math.cos(eased * Math.PI) < 0 && order === cards - 1;
          return <g key={"card-" + i} opacity={fade}
            transform={"translate(" + (cx + offX) + " " + (cy + offY) + ") scale(" + sx + " 1)"}>
            <g transform={"translate(" + -cardW / 2 + " " + -cardH / 2 + ")"}>
              <rect width={cardW} height={cardH} rx={cardW * .08} fill={c.surfaceAlt} stroke={c.accent} strokeWidth={4}/>
              <rect x={cardW * .08} y={cardH * .08} width={cardW * .84} height={cardH * .84} rx={cardW * .05}
                fill="none" stroke={c.stroke} strokeWidth={2} opacity={.7}/>
              <path d={"M" + cardW * .5 + " " + cardH * .18 + "l" + cardW * .18 + " " + cardH * .14 +
                "l" + -cardW * .18 + " " + cardH * .14 + "l" + -cardW * .18 + " " + -cardH * .14 + "Z"}
                fill={c.accent} opacity={.55}/>
              <rect x={cardW * .16} y={cardH * .62} width={cardW * .68} height={5} rx={2.5} fill={c.stroke} opacity={.7}/>
              <rect x={cardW * .16} y={cardH * .68} width={cardW * .44} height={5} rx={2.5} fill={c.stroke} opacity={.45}/>
              {front && <g clipPath={"url(#" + clipId + ")"}>
                <g transform={"scale(" + cardW / w + " " + cardH / h + ")"}>
                  <Scene w={w} h={h} tokens={c} incoming label="SCENE B"/>
                </g>
              </g>}
            </g>
          </g>;
        })}
        </g>
    </svg>
  );
}

export default Preview;