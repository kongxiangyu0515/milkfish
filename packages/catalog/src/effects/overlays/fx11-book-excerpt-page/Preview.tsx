import React, { useId } from "react";
import { clamp, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { fit, wrap } from "../../talking-head/type-layout";
import { paramsSchema, defaultParams, type Params } from "./schema";

export function Preview({ timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  // useId stays above the early return so the hook order never changes.
  const uid = "fx11bp" + useId().replace(/[^a-zA-Z0-9]/g, "");
  const { width, height, viewBox } = getViewport(aspectRatio);
  const c = palette.tokens;
  const u = Math.min(width, height);
  const { enterProgress: enter, holdProgress: hold, exitProgress: exit } =
    resolvePhaseProgress(timeMs, durationMs, timing);
  const parsed = paramsSchema.safeParse(params);
  const { title, quote, source } = parsed.success ? parsed.data : defaultParams;
  const enterK = easeOutCubic(enter) * (1 - exit ** 2);

  const pageW = width * 0.78;
  const pageH = height * 0.74;
  const pageX = (width - pageW) / 2;
  const pageY = height * 0.13;
  const spineX = width / 2;
  const quoteX = spineX + pageW * 0.055;
  const quoteW = pageW * 0.34;
  const fontSize = u * 0.034;
  const lines = wrap(quote, quoteW / fontSize);
  const lineH = fontSize * 1.75;
  const quoteTop = pageY + pageH * 0.3;
  const reveal = easeOutCubic(clamp(hold * 1.15));
  const maskH = Math.max(0, lines.length * lineH * reveal + fontSize * 0.4);
  const clipId = uid + "-quote";

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Georgia, serif" fontWeight={600} fill={c.inkPrimary}>
      <rect width={width} height={height} fill={c.bg} />
      <defs>
        <clipPath id={clipId}>
          <rect x={quoteX - fontSize * 0.4} y={quoteTop - fontSize} width={quoteW + fontSize}
            height={maskH} />
        </clipPath>
      </defs>
      <g opacity={enterK}>
        <rect x={pageX} y={pageY} width={pageW} height={pageH} rx={u * 0.012} fill={c.surface} stroke={c.stroke} strokeWidth={2} />
        <path d={`M${pageX} ${pageY + pageH * 0.5} L${pageX + pageW * 0.5} ${pageY + pageH * 0.48}
          L${pageX + pageW * 0.5} ${pageY + pageH * 0.52} L${pageX} ${pageY + pageH * 0.5} Z`}
          fill={c.surfaceAlt} opacity={0.35} />
        <line x1={spineX} y1={pageY} x2={spineX} y2={pageY + pageH} stroke={c.stroke} strokeWidth={3} />
        <line x1={spineX - u * 0.008} y1={pageY} x2={spineX - u * 0.008} y2={pageY + pageH} stroke={c.stroke} strokeWidth={1} opacity={0.5} />
        <line x1={spineX + u * 0.008} y1={pageY} x2={spineX + u * 0.008} y2={pageY + pageH} stroke={c.stroke} strokeWidth={1} opacity={0.5} />
        <text x={pageX + pageW * 0.24} y={pageY + pageH * 0.14} textAnchor="middle" fontFamily="Arial, sans-serif"
          fontSize={fit(title, pageW * 0.3, u * 0.036)} fill={c.inkSecondary}>{title}</text>
        <line x1={pageX + pageW * 0.08} y1={pageY + pageH * 0.17} x2={pageX + pageW * 0.4} y2={pageY + pageH * 0.17}
          stroke={c.stroke} strokeWidth={2} />
        {[0, 1, 2, 3, 4, 5].map(i => (
          <rect key={i} x={pageX + pageW * 0.08} y={pageY + pageH * (0.24 + i * 0.06)}
            width={pageW * (0.34 - (i % 3) * 0.04)} height={u * 0.012} rx={u * 0.006}
            fill={c.surfaceAlt} stroke={c.stroke} strokeWidth={1} opacity={0.8} />
        ))}
        <text x={spineX + pageW * 0.055} y={pageY + pageH * 0.16} fontFamily="Georgia, serif"
          fontSize={u * 0.14} fill={c.accent} opacity={0.8}>“</text>
        <g clipPath={`url(#${clipId})`}>
          {lines.map((line, i) => (
            <text key={i} x={quoteX} y={quoteTop + i * lineH} fontSize={fontSize} fill={c.inkPrimary}>{line}</text>
          ))}
        </g>
        <line x1={quoteX} y1={pageY + pageH * 0.86} x2={quoteX + quoteW * (0.5 + 0.5 * reveal)}
          y2={pageY + pageH * 0.86} stroke={c.accent} strokeWidth={3} />
        <g opacity={clamp(reveal * 2 - 0.6)}>
          <text x={quoteX} y={pageY + pageH * 0.92} fontFamily="Arial, sans-serif"
            fontSize={fit(source, quoteW * 0.9, u * 0.028)} fill={c.inkSecondary}>{source}</text>
          <rect x={quoteX - u * 0.024} y={pageY + pageH * 0.905} width={u * 0.008} height={u * 0.028} rx={u * 0.004} fill={c.accent} />
        </g>
        <g opacity={0.55}>
          {[0, 1, 2, 3, 4, 5, 6, 7].map(i => (
            <rect key={i} x={pageX + pageW * 0.08 + (i % 2) * pageW * 0.17} y={pageY + pageH * 0.64 + Math.floor(i / 2) * u * 0.028}
              width={pageW * 0.13} height={u * 0.008} rx={u * 0.004} fill={c.surfaceAlt} stroke={c.stroke} strokeWidth={1} />
          ))}
        </g>
        <rect x={pageX + pageW * 0.5 - u * 0.014} y={pageY - u * 0.02} width={u * 0.028} height={u * 0.04}
          rx={u * 0.01} fill={c.accent} />
      </g>
    </svg>
  );
}

export default Preview;