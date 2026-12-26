import { SpeakerPanel } from "../../../core/SpeakerPanel";
import React from "react";
import { clamp, easeInCubic, easeOutCubic, resolvePhaseProgress, easeOutBack } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { fit, em } from "../type-layout";
import type { Params } from "./schema";

export function Preview({ timeMs, durationMs, timing, aspectRatio, palette, params, transparentBg, className }: EffectPreviewProps<Params>) {
  const viewport = getViewport(aspectRatio);
  const scale = Math.min(viewport.width, viewport.height) / 720;
  const w = viewport.width / scale;
  const h = viewport.height / scale;
  const c = palette.tokens;
  const phase = resolvePhaseProgress(timeMs, durationMs, timing);
  const enter = phase.enterProgress;
  const exit = easeInCubic(phase.exitProgress);
  const { leadText, keyword, annotation, badgeText, markerSkew } = params;
  if (transparentBg && aspectRatio === "9:16")
    return <SpeakerPanel palette={palette} enter={enter} exit={phase.exitProgress} heading={leadText}
      note={badgeText === leadText ? annotation : badgeText + " · " + annotation}
      content={{ mode: "keyword", text: keyword, skew: markerSkew }} />;
  const size = fit(keyword, w * 0.72, 150);
  const width = size * em(keyword) + 32;
  const badge = Math.min(w * 0.65, em(badgeText) * 20 + 52);
  const sweep = easeOutCubic(clamp((enter - 0.12) / 0.68)) * (1 - exit);
  const pop = 0.72 + 0.28 * easeOutBack(clamp((enter - 0.18) / 0.82));
  const pointer = clamp(enter * 2 - 1);
  const note = Math.min(w * 0.55, em(annotation) * 26 + 52);
  const anchor = size * 0.56;
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewport.viewBox} width="100%" height="100%"
      className={className} fontFamily="Arial, sans-serif" fill={c.inkPrimary}>
      <rect width="100%" height="100%" fill={c.bg} />
      <g transform={`scale(${scale})`}>
        <g textAnchor="middle" opacity={clamp(enter * 4) * (1 - exit)}
          transform={`translate(${w / 2} ${h / 2}) scale(${1 - exit * 0.12})`}>
          <path d={`M${-w * 0.4} -220h${w * 0.8}`} stroke={c.stroke} strokeDasharray="6 6" />
          <rect x={-badge / 2} y={-242} width={badge} height={44} rx={10} fill={c.surfaceAlt} stroke={c.stroke} />
          <text y={-213} fontWeight={700} fontSize={fit(badgeText, badge - 32, 20)}>{badgeText}</text>
          <text y={-126} fontSize={fit(leadText, w * 0.8, 46)} fill={c.inkSecondary}>{leadText}</text>
          <rect transform={`skewX(${markerSkew})`} x={-width / 2} y={-size * 0.25} width={width * sweep}
            height={size * 0.75} fill={c.highlight} fillOpacity={0.36} />
          <text transform={`scale(${pop})`} y={size * 0.32} fontWeight={900} fontSize={size}>{keyword}</text>
          <path d={`M70 170V${anchor + 46}L0 ${anchor}m4 24L0 ${anchor}l26 -3`}
            fill="none" stroke={c.accent} strokeWidth={5} strokeLinejoin="round"
            pathLength={1} strokeDasharray={1} strokeDashoffset={1 - pointer} />
          <g opacity={pointer} transform={`translate(70 ${201 + (1 - pointer) * 14})`}>
            <rect x={-note / 2} y={-31} width={note} height={62} rx={15} fill={c.surface} stroke={c.accent} strokeWidth={3} />
            <text y={9} fontWeight={700} fontSize={fit(annotation, note - 32, 26)}>{annotation}</text>
          </g>
        </g>
      </g>
    </svg>
  );
}

export default Preview;
