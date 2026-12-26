import React from "react";
import { clamp, easeInCubic, easeOutBack, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { em, fit } from "../../talking-head/type-layout";
import { paramsSchema, defaultParams, type Params } from "./schema";

export function Preview({ timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const { width, height, viewBox, isPortrait: tall, isSquare } = getViewport(aspectRatio);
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
  const { title, action } = parsed.data;

  const cardW = tall ? w * .78 : isSquare ? w * .68 : w * .54;
  const cardH = tall ? h * .28 : h * .46;
  const x = (w - cardW) / 2, y = (h - cardH) / 2;
  const rise = (1 - easeOutBack(enter)) * h * .12;
  const fade = clamp(enter * 2.4) * (1 - easeInCubic(exit));
  const pulse = .5 + .5 * Math.sin(hold * Math.PI * 3);
  const bellR = cardH * .115;
  const bellY = y + cardH * .29;
  const titleSize = fit(title, cardW * .76, Math.min(cardH * .19, 82));
  const actionSize = Math.min(cardH * .105, 42);
  const actionW = em(action) * actionSize + actionSize * 3.2;
  const actionIn = easeOutCubic(clamp((hold - .14) / .34));
  const ringIn = easeOutCubic(enter);

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={800} textAnchor="middle" fill={c.inkPrimary}>
      <rect width={width} height={height} fill={c.bg}/>
      <g transform={`scale(${scale}) translate(0 ${rise})`} opacity={fade}>
        <rect x={x} y={y} width={cardW} height={cardH} rx={cardH * .1} fill={c.surface} stroke={c.stroke}
          strokeWidth={2}/>
        <rect x={x + cardH * .1} y={y} width={cardW - cardH * .2} height={cardH * .028} rx={cardH * .014}
          fill={c.accent}/>
        <g transform={`translate(${w / 2} ${bellY})`} opacity={ringIn}>
          <circle r={bellR * (1.85 + .22 * pulse)} fill={c.accentSoft} opacity={.4 - .2 * pulse}/>
          <circle r={bellR * (1.35 + .1 * pulse)} fill="none" stroke={c.accent} strokeWidth={3}
            opacity={.85 - .4 * pulse}/>
          <path d={`M0 ${-bellR * .92}C${-bellR * .84} ${-bellR * .92} ${-bellR * .96} ${-bellR * .32} ${-bellR * 1.04} ${bellR * .24}L${-bellR * 1.2} ${bellR * .48}H${bellR * 1.2}L${bellR * 1.04} ${bellR * .24}C${bellR * .96} ${-bellR * .32} ${bellR * .84} ${-bellR * .92} 0 ${-bellR * .92}Z`}
            fill={c.accent}/>
          <rect x={-bellR * 1.32} y={-bellR * 1.06} width={bellR * 2.64} height={bellR * .24} rx={bellR * .12}
            fill={c.accent}/>
          <circle cy={bellR * .74} r={bellR * .2} fill={c.accent}/>
        </g>
        <text x={w / 2} y={y + cardH * .56} fontSize={titleSize} fill={c.inkPrimary}
          opacity={clamp((enter - .12) / .5)}>{title}</text>
        <g opacity={actionIn}>
          <rect x={w / 2 - actionW / 2} y={y + cardH * .66} width={actionW} height={actionSize * 1.9}
            rx={actionSize * .95} fill={c.accent}/>
          <text x={w / 2 - actionSize * .4} y={y + cardH * .66 + actionSize * 1.26} fontSize={actionSize}
            fill={c.bg}>{action}</text>
          <path d={`M${w / 2 + actionW * .28} ${y + cardH * .66 + actionSize * .95}l${actionSize * .5} ${-actionSize * .5}l${-actionSize * .5} ${-actionSize * .5}`}
            stroke={c.bg} strokeWidth={actionSize * .16} fill="none" strokeLinecap="round"
            strokeLinejoin="round"/>
        </g>
        <g opacity={clamp((hold - .4) / .3)} fill={c.inkMuted}>
          <circle cx={x + cardW * .16} cy={y + cardH * .9} r={4}/>
          <circle cx={x + cardW * .16 + 22} cy={y + cardH * .9} r={4} opacity={.6}/>
          <circle cx={x + cardW * .16 + 44} cy={y + cardH * .9} r={4} opacity={.3}/>
        </g>
      </g>
    </svg>
  );
}

export default Preview;