import React from "react";
import { clamp, easeInCubic, easeOutBack, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { em } from "../../talking-head/type-layout";
import { paramsSchema, defaultParams, type Params } from "./schema";

export function Preview({ timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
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
  const { name, role } = parsed.data;

  const nameSize = Math.min(tall ? h * .034 : h * .052, 42);
  const roleSize = nameSize * .72;
  const avatarR = nameSize * .9;
  const padX = nameSize * 1.25;
  const textW = Math.max(em(name) * nameSize, em(role) * roleSize);
  const plateW = textW + avatarR * 2.3 + padX;
  const plateH = nameSize * 2.6;
  const plateX = w * .94 - plateW;
  const plateY = h * .9 - plateH;
  const enterP = easeOutBack(enter);
  const exitP = easeInCubic(exit);
  const dx = (1 - enterP) * plateW * .5 + exitP * plateW * .35;
  const dy = (1 - enterP) * plateH * .8 + exitP * plateH * .35;
  const fade = clamp(enter * 2.6) * (1 - exitP);
  const initial = Array.from(name)[0] ?? "·";
  const roleIn = easeOutCubic(clamp((hold - .12) / .34));
  const live = .45 + .55 * Math.abs(Math.sin(hold * Math.PI * 2));
  const textX = plateX + padX * .6 + avatarR * 2;

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={700} fill={c.inkPrimary} textAnchor="middle">
      <rect width={width} height={height} fill={c.bg}/>
      <g transform={`scale(${scale}) translate(${dx} ${dy})`} opacity={fade}>
        <rect x={plateX} y={plateY} width={plateW} height={plateH} rx={plateH * .28} fill={c.surface}
          stroke={c.stroke} strokeWidth={2}/>
        <rect x={plateX} y={plateY} width={plateH * .09} height={plateH} rx={plateH * .045} fill={c.accent}/>
        <circle cx={plateX + padX * .6 + avatarR} cy={plateY + plateH / 2} r={avatarR} fill={c.accentSoft}
          stroke={c.accent} strokeWidth={3}/>
        <text x={plateX + padX * .6 + avatarR} y={plateY + plateH / 2 + nameSize * .32} fontSize={nameSize * .96}
          fontWeight={900} fill={c.accent}>{initial}</text>
        <text x={textX} y={plateY + plateH * .42} fontSize={nameSize} textAnchor="start"
          fill={c.inkPrimary} fontWeight={800}>{name}</text>
        <text x={textX} y={plateY + plateH * .42 + roleSize * 1.55} fontSize={roleSize}
          textAnchor="start" fill={c.inkMuted} opacity={roleIn}>{role}</text>
        <circle cx={plateX + padX * .6 + avatarR} cy={plateY + plateH * .8} r={nameSize * .1}
          fill={c.success} opacity={live}/>
        <path d={`M${plateX + plateH * .1} ${plateY + plateH}v${nameSize * .42}h${(plateW - plateH * .1) * .5}`}
          stroke={c.stroke} strokeWidth={3} fill="none" opacity={.55}/>
      </g>
    </svg>
  );
}

export default Preview;