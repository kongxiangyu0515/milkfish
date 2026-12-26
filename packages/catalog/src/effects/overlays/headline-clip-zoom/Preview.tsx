import React, { useId } from "react";
import { resolvePhaseProgress, easeOutCubic, easeInCubic, lerp } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { paramsSchema, type Params } from "./schema";

export function Preview({ timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  // useId stays above the early return so the hook order never changes.
  const uid = "h" + useId().replace(/[^a-zA-Z0-9]/g, "");
  const { width: w, height: h, viewBox } = getViewport(aspectRatio);
  const c = palette.tokens;
  const { enterProgress: enter, exitProgress: exit } = resolvePhaseProgress(timeMs, durationMs, timing);
  const parsed = paramsSchema.safeParse(params);
  if (!parsed.success) return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}>
      <rect width={w} height={h} fill={c.bg} />
      <text x={w / 2} y={h / 2} textAnchor="middle" fontSize={32} fill={c.inkPrimary}>No data</text>
    </svg>
  );
  const { source, headline, subhead } = parsed.data;
  const pageX = w * 0.08;
  const pageY = h * 0.08;
  const pageW = w * 0.84;
  const pageH = h * 0.84;
  const ease = easeOutCubic(enter);
  const zoom = lerp(1, 1.35, ease);
  const frame = lerp(0.96, 0.36, ease);
  const frameW = pageW * frame;
  const frameH = pageH * lerp(0.24, 0.3, ease);
  const frameX = pageX + (pageW - frameW) / 2;
  const frameY = pageY + pageH * 0.16;
  const cx = frameX + frameW / 2;
  const hy = frameY + frameH * 0.46;
  const clipId = `headline-clip-${aspectRatio.replace(":", "-")}-${uid}`;
  const headSize = Math.min(42, pageW * 0.3 / Math.max(1, headline.length * 0.58));
  const subSize = Math.min(24, pageW * 0.22 / Math.max(1, subhead.length * 0.58));
  const scrim = `M${pageX} ${pageY}h${pageW}v${pageH}h${-pageW}Z M${frameX} ${frameY}h${frameW}v${frameH}h${-frameW}Z`;
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fill={c.inkPrimary} fontWeight={600}>
      <rect width={w} height={h} fill={c.bg} />
      <defs>
        <clipPath id={clipId}>
          <rect x={frameX} y={frameY} width={frameW} height={frameH} rx={6} />
        </clipPath>
      </defs>
      <g opacity={1 - easeInCubic(exit)}>
        <rect x={pageX} y={pageY} width={pageW} height={pageH} rx={12} fill={c.surface} stroke={c.stroke} strokeWidth={2} />
        <text x={pageX + pageW / 2} y={pageY + 26} textAnchor="middle" fontSize={18} fill={c.inkMuted} letterSpacing={2}>{source.toUpperCase()}</text>
        <path d={`M${pageX} ${pageY + 40}h${pageW}`} stroke={c.stroke} strokeWidth={3} />
        {[0, 1, 2, 3, 4, 5].map(i => (
          <g key={i} transform={`translate(${pageX + pageW * 0.08} ${pageY + pageH * (0.44 + i * 0.07)})`}>
            {[0.78, 0.62, 0.9].map((f, j) => (
              <rect key={j} y={j * 12} width={pageW * 0.84 * f} height={6} rx={3} fill={c.surfaceAlt} />
            ))}
          </g>
        ))}
        <path d={scrim} fillRule="evenodd" fill={c.bg} opacity={0.62 * ease} />
        <g clipPath={`url(#${clipId})`}>
          <rect x={frameX} y={frameY} width={frameW} height={frameH} fill={c.bg} />
          <g transform={`translate(${cx} ${hy}) scale(${zoom}) translate(${-cx} ${-hy})`}>
            <text x={cx} y={hy} textAnchor="middle" fontSize={headSize} fontWeight={800}>{headline}</text>
            <text x={cx} y={hy + Math.max(24, frameH * 0.2)} textAnchor="middle" fontSize={subSize} fill={c.inkSecondary}>{subhead}</text>
          </g>
        </g>
        <rect x={frameX} y={frameY} width={frameW} height={frameH} fill="none" stroke={c.accent} strokeWidth={4} rx={6} />
        {([[0, 0], [1, 0], [0, 1], [1, 1]] as [number, number][]).map(([sx, sy], i) => (
          <rect key={i} x={frameX + sx * frameW - 12} y={frameY + sy * frameH - 12} width={24} height={24} fill={c.surface} stroke={c.accent} strokeWidth={3} />
        ))}
      </g>
    </svg>
  );
}

export default Preview;
