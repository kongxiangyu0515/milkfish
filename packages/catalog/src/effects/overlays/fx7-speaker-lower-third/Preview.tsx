import React from "react";
import { easeInCubic, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { fit } from "../../../core/type-layout";
import type { Params } from "./schema";

export function Preview({ timeMs, durationMs, timing, aspectRatio, palette, params, transparentBg, className }: EffectPreviewProps<Params>) {
  const { width: w, height: h, viewBox } = getViewport(aspectRatio);
  const c = palette.tokens;
  const { enterProgress, exitProgress } = resolvePhaseProgress(timeMs, durationMs, timing);
  const enter = easeOutCubic(enterProgress);
  const exit = easeInCubic(exitProgress);
  const { name, role, org, showOrg } = params;

  const cardW = Math.min(w * 0.62, 780);
  const cardH = showOrg ? 150 : 108;
  const x = w * 0.08;
  const y = h * 0.84 - cardH;
  const lift = 48 * (1 - enter) + 48 * exit;

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%"
      className={className} fontFamily="Arial, sans-serif" fill={c.inkPrimary} fontWeight={600}>
      {!transparentBg && <rect width={w} height={h} fill={c.bg} />}
      <g transform={`translate(${x} ${y + lift})`} opacity={enter * (1 - exit)}>
        <rect width={cardW} height={cardH} rx={18} fill={c.surface} stroke={c.stroke} strokeWidth={2} />
        <rect x={0} y={0} width={10} height={cardH} rx={5} fill={c.accent} />
        <text x={40} y={showOrg ? 52 : 62} fontSize={fit(name, cardW * 0.42, 46)} fontWeight={800}>{name}</text>
        <text x={40 + cardW * 0.42 + 24} y={showOrg ? 52 : 62} fontSize={fit(role, cardW * 0.4, 28)}
          fill={c.inkSecondary}>{role}</text>
        {showOrg && (
          <text x={40} y={112} fontSize={fit(org, cardW * 0.82, 26)} fill={c.inkMuted}>{org}</text>
        )}
      </g>
    </svg>
  );
}

export default Preview;
