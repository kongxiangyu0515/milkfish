import React from "react";
import { easeInCubic, easeOutBack, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { fit, wrap } from "../../talking-head/type-layout";
import { paramsSchema, defaultParams, type Params } from "./schema";

export function Preview({ timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const { width, height, viewBox } = getViewport(aspectRatio);
  const scale = Math.min(width, height) / 1000;
  const W = width / scale, H = height / scale;
  const c = palette.tokens;
  const phase = resolvePhaseProgress(timeMs, durationMs, timing);
  const slide = easeOutBack(phase.enterProgress);
  const exit = easeInCubic(phase.exitProgress);
  const input = paramsSchema.safeParse(params);
  const { app, message } = input.success ? input.data : defaultParams;
  const bannerW = Math.min(W * 0.94, 620);
  const bannerH = 128;
  const startY = -(bannerH + 18);
  const y = startY + (16 - startY) * slide * (1 - exit);
  const opacity = phase.enterProgress * (1 - exit);
  const textW = bannerW - 150;
  let messageSize = 24;
  let messageLines = wrap(message, textW / messageSize);
  while (messageLines.length > 2 && messageSize > 18) {
    messageSize -= 2;
    messageLines = wrap(message, textW / messageSize);
  }
  if (messageLines.length > 2) messageLines = messageLines.slice(0, 2);
  const lineH = Math.round(messageSize * 1.28);
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} className={className} fontFamily="Arial, sans-serif">
      <rect width={W} height={H} fill={c.bg} />
      <g transform={`scale(${scale})`}>
        <g transform={`translate(${(W - bannerW) / 2} ${y})`} opacity={opacity}>
          <rect x={0} y={6} width={bannerW} height={bannerH} rx={30} fill={c.inkMuted} opacity={0.16} />
          <rect width={bannerW} height={bannerH} rx={30} fill={c.surface} stroke={c.stroke} strokeWidth={3} />
          <rect x={0} y={0} width={12} height={bannerH} rx={6} fill={c.accent} />
          <circle cx={72} cy={bannerH / 2} r={32} fill={c.accentSoft} stroke={c.accent} strokeWidth={3} />
          <text x={72} y={bannerH / 2} textAnchor="middle" dominantBaseline="central" fontSize={32} fontWeight={700}
            fill={c.accent}>{Array.from(app)[0]}</text>
          <text x={124} y={44} fontSize={fit(app, textW, 28)} fontWeight={700} fill={c.inkPrimary}>{app}</text>
          <text x={124} y={78} fontSize={messageSize} fill={c.inkSecondary}>
            {messageLines.map((line, i) => (
              <tspan key={i} x={124} dy={i === 0 ? 0 : lineH}>{line}</tspan>
            ))}
          </text>
        </g>
      </g>
    </svg>
  );
}

export default Preview;
