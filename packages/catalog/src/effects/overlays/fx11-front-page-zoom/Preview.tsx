import React, { useId } from "react";
import { clamp, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { fit } from "../../talking-head/type-layout";
import { paramsSchema, defaultParams, type Params } from "./schema";

export function Preview({ locale, timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  // useId stays above the early return so the hook order never changes.
  const uid = "fx11fp" + useId().replace(/[^a-zA-Z0-9]/g, "");
  const { width, height, viewBox } = getViewport(aspectRatio);
  const c = palette.tokens;
  const u = Math.min(width, height);
  const { enterProgress: enter, holdProgress: hold, exitProgress: exit } =
    resolvePhaseProgress(timeMs, durationMs, timing);
  const parsed = paramsSchema.safeParse(params);
  const { masthead, headline, kicker } = parsed.success ? parsed.data : defaultParams;
  const enterK = easeOutCubic(enter) * (1 - exit ** 2);

  const pageX = width * 0.08;
  const pageY = height * 0.1;
  const pageW = width * 0.84;
  const pageH = height * 0.8;
  const lensX = pageX + pageW * 0.5;
  const lensY = pageY + pageH * 0.35;
  const lensR = Math.min(pageW * 0.24, pageH * 0.22);
  const zoom = easeOutCubic(clamp(hold * 1.5 + enter * 0.2));
  const clipId = uid + "-lens";

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Georgia, serif" fontWeight={600} fill={c.inkPrimary}>
      <rect width={width} height={height} fill={c.bg} />
      <defs>
        <clipPath id={clipId}>
          <circle cx={lensX} cy={lensY} r={lensR * zoom} />
        </clipPath>
      </defs>
      <g opacity={enterK}>
        <rect x={pageX} y={pageY} width={pageW} height={pageH} rx={u * 0.01} fill={c.surface} stroke={c.stroke} strokeWidth={2} />
        <text x={pageX + pageW * 0.5} y={pageY + pageH * 0.075} textAnchor="middle"
          fontSize={fit(masthead, pageW * 0.7, u * 0.052)}>{masthead}</text>
        <line x1={pageX + pageW * 0.05} y1={pageY + pageH * 0.095} x2={pageX + pageW * 0.95} y2={pageY + pageH * 0.095}
          stroke={c.inkPrimary} strokeWidth={3} />
        <line x1={pageX + pageW * 0.05} y1={pageY + pageH * 0.104} x2={pageX + pageW * 0.95} y2={pageY + pageH * 0.104}
          stroke={c.inkPrimary} strokeWidth={1} />
        <g fontSize={u * 0.022} fill={c.inkMuted} fontFamily="Arial, sans-serif">
          <text x={pageX + pageW * 0.05} y={pageY + pageH * 0.128} textAnchor="start">{locale === "en" ? "Issue 1" : "第一版"}</text>
          <text x={pageX + pageW * 0.95} y={pageY + pageH * 0.128} textAnchor="end">{locale === "en" ? "Front page" : "头版"}</text>
        </g>
        <rect x={pageX + pageW * 0.06} y={pageY + pageH * 0.15} width={pageW * 0.2} height={u * 0.042}
          rx={u * 0.008} fill={c.danger} />
        <text x={pageX + pageW * 0.16} y={pageY + pageH * 0.15 + u * 0.028} textAnchor="middle"
          fontFamily="Arial, sans-serif" fontSize={fit(kicker, pageW * 0.18, u * 0.024)} fill={c.bg}>{kicker}</text>
        <text x={pageX + pageW * 0.5} y={pageY + pageH * 0.28} textAnchor="middle"
          fontSize={fit(headline, pageW * 0.82, u * 0.06)}>{headline}</text>
        <line x1={pageX + pageW * 0.08} y1={pageY + pageH * 0.32} x2={pageX + pageW * 0.92} y2={pageY + pageH * 0.32}
          stroke={c.stroke} strokeWidth={1} strokeDasharray="6 6" />
        {[0, 1, 2].map(col => (
          <g key={col}>
            {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(row => (
              <rect key={row} x={pageX + pageW * (0.06 + col * 0.31)} y={pageY + pageH * (0.38 + row * 0.05)}
                width={pageW * (0.26 - (row + col) % 3 * 0.03)} height={u * 0.009} rx={u * 0.0045}
                fill={c.surfaceAlt} stroke={c.stroke} strokeWidth={1} opacity={0.85} />
            ))}
          </g>
        ))}
        <g clipPath={`url(#${clipId})`}>
          <circle cx={lensX} cy={lensY} r={lensR} fill={c.surfaceAlt} />
          <text x={lensX} y={lensY - lensR * 0.12} textAnchor="middle" fontSize={fit(headline, lensR * 1.75, lensR * 0.42)}>
            {headline}
          </text>
          <text x={lensX} y={lensY + lensR * 0.28} textAnchor="middle" fontFamily="Arial, sans-serif"
            fontSize={lensR * 0.2} fill={c.inkSecondary}>{kicker}</text>
          {[0, 1, 2].map(row => (
            <rect key={row} x={lensX - lensR * 0.62} y={lensY + lensR * 0.46 + row * lensR * 0.16}
              width={lensR * (1.24 - row * 0.2)} height={lensR * 0.06} rx={lensR * 0.03}
              fill={c.surface} stroke={c.stroke} strokeWidth={1} />
          ))}
        </g>
        <circle cx={lensX} cy={lensY} r={Math.max(1, lensR * zoom)} fill="none" stroke={c.accent}
          strokeWidth={Math.max(2, u * 0.008)} opacity={clamp(zoom * 2)} />
        <line x1={lensX + lensR * zoom * 0.72} y1={lensY + lensR * zoom * 0.72}
          x2={lensX + lensR * zoom * 1.18} y2={lensY + lensR * zoom * 1.18}
          stroke={c.accent} strokeWidth={Math.max(3, u * 0.011)} strokeLinecap="round" opacity={clamp(zoom * 2)} />
      </g>
    </svg>
  );
}

export default Preview;