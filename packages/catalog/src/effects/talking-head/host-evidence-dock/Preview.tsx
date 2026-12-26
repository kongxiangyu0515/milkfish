import { HostCaption } from "../../../core/HostCaption";
import React from "react";
import { clamp, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { paramsSchema, type Params } from "./schema";
import { fit } from "../type-layout";

export function Preview({ timeMs, durationMs, timing, aspectRatio, palette, params, transparentBg, className }: EffectPreviewProps<Params>) {
  const viewport = getViewport(aspectRatio);
  const scale = Math.min(viewport.width, viewport.height) / 100;
  const w = viewport.width / scale;
  const h = viewport.height / scale;
  const c = palette.tokens;
  const phase = resolvePhaseProgress(timeMs, durationMs, timing);
  const enter = phase.enterProgress;
  const exit = phase.exitProgress ** 2;
  const input = paramsSchema.safeParse(params);
  const { side, evidenceLabel } = input.success ? input.data : { side: "right", evidenceLabel: "" };
  if (transparentBg) return <HostCaption palette={palette} className={className} viewBox={viewport.viewBox}
    progress={easeOutCubic(enter) * (1 - exit)} title={evidenceLabel} />;
  const vertical = viewport.isPortrait;
  const left = !vertical && side === "left";
  const width = w * 0.88;
  const height = h * 0.8;
  const shrink = easeOutCubic(enter) * (1 - clamp(exit * 2 - 1));
  const reveal = easeOutCubic(clamp(enter * 2 - 1)) * (1 - clamp(exit * 2));
  const hostW = width * (vertical ? 1 : 1 - 0.44 * shrink);
  const hostH = height * (vertical ? 1 - 0.44 * shrink : 1);
  const r = Math.min(hostW / 5, hostH / 5);
  const ew = width * (vertical ? 1 : 0.4);
  const eh = height * (vertical ? 0.4 : 1);
  const ex = left ? 0 : width - ew;
  const hidden = (vertical ? eh : ew) * (1 - reveal);
  const crop = vertical ? `inset(0 0 ${hidden}px 0) fill-box`
    : left ? `inset(0 0 0 ${hidden}px) fill-box` : `inset(0 ${hidden}px 0 0) fill-box`;
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" viewBox={viewport.viewBox}
      className={className} fontFamily="Arial, sans-serif" fill={c.inkPrimary}>
      <rect width="100%" height="100%" fill={c.bg} />
      <g transform={`scale(${scale})`}>
        <g transform={`translate(${w * 0.06} ${h * 0.1})`}>
          <g transform={`translate(${left ? width - hostW : 0} 0)`}>
            <rect width={hostW} height={hostH} rx={4} fill={c.surface} stroke={c.stroke} strokeWidth={0.4} />
            <g transform={`translate(${hostW / 2} ${hostH / 2}) scale(${r})`}
              stroke={c.inkSecondary} strokeWidth={0.045} fill={c.surfaceAlt}>
              <circle cy={-0.75} r={1} />
              <path d="M-1.96 1.9Q-1.96 0.45 0 0.45T1.96 1.9Z" />
            </g>
          </g>
          {reveal > 0 && (
            <g transform={`translate(${ex} ${height - eh})`} clipPath={reveal < 1 ? crop : undefined}>
              <rect width={ew} height={eh} rx={4} fill={c.surfaceAlt} stroke={c.stroke} strokeWidth={0.4} />
              <path d={`M4 4L${ew - 4} ${eh - 4}M4 ${eh - 4}L${ew - 4} 4`} stroke={c.stroke} strokeWidth={0.35} />
              {evidenceLabel && <g opacity={reveal}>
                <rect x={3} y={3} width={ew - 6} height={9} rx={2} fill={c.accent} />
                <text x={ew / 2} y={9.2} fontWeight={700} fontSize={fit(evidenceLabel, ew - 10, 4.3)}
                  textAnchor="middle" fill={c.bg}>{evidenceLabel}</text>
              </g>}
            </g>
          )}
        </g>
      </g>
    </svg>
  );
}

export default Preview;
