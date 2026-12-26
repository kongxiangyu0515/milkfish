import React, { useId } from "react";
import { clamp, easeOutBack, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { fit } from "../../talking-head/type-layout";
import { paramsSchema, defaultParams, type Params } from "./schema";

export function Preview({ locale, timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  // useId stays above the early return so the hook order never changes.
  const uid = "fx11gp" + useId().replace(/[^a-zA-Z0-9]/g, "");
  const { width, height, viewBox } = getViewport(aspectRatio);
  const c = palette.tokens;
  const u = Math.min(width, height);
  const { enterProgress: enter, holdProgress: hold, exitProgress: exit } =
    resolvePhaseProgress(timeMs, durationMs, timing);
  const parsed = paramsSchema.safeParse(params);
  const { title, place, coords } = parsed.success ? parsed.data : defaultParams;
  const enterK = easeOutCubic(enter) * (1 - exit ** 2);

  const plateX = width * 0.09;
  const plateY = height * 0.2;
  const plateW = width * 0.82;
  const plateH = height * 0.6;
  const pinX = plateX + plateW * 0.52;
  const pinY = plateY + plateH * 0.54;
  const drop = easeOutBack(clamp(hold * 2.2 + enter * 0.4));
  const ring = clamp(hold * 2.4 - 0.15);
  const plateIn = clamp(hold * 2.2 - 0.55);
  const clipId = uid + "-plate";

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} fill={c.inkPrimary}>
      <rect width={width} height={height} fill={c.bg} />
      <defs>
        <clipPath id={clipId}>
          <rect x={plateX} y={plateY} width={plateW} height={plateH} rx={u * 0.02} />
        </clipPath>
      </defs>
      <g opacity={enterK}>
        <rect x={plateX} y={plateY} width={plateW} height={plateH} rx={u * 0.02} fill={c.surface} stroke={c.stroke} strokeWidth={2} />
        <g clipPath={`url(#${clipId})`}>
          <rect x={plateX} y={plateY} width={plateW} height={plateH} fill={c.surfaceAlt} opacity={0.55} />
          {[1, 2, 3, 4, 5, 6, 7].map(i => (
            <line key={"v" + i} x1={plateX + (plateW * i) / 8} y1={plateY} x2={plateX + (plateW * i) / 8} y2={plateY + plateH}
              stroke={c.stroke} strokeWidth={1} strokeDasharray="4 10" opacity={0.45} />
          ))}
          {[1, 2, 3, 4, 5].map(i => (
            <line key={"h" + i} x1={plateX} y1={plateY + (plateH * i) / 6} x2={plateX + plateW} y2={plateY + (plateH * i) / 6}
              stroke={c.stroke} strokeWidth={1} strokeDasharray="4 10" opacity={0.45} />
          ))}
          <path d={`M${plateX + plateW * 0.04} ${plateY + plateH * 0.72}
            C${plateX + plateW * 0.2} ${plateY + plateH * 0.5} ${plateX + plateW * 0.3} ${plateY + plateH * 0.68}
            ${plateX + plateW * 0.44} ${plateY + plateH * 0.52}
            C${plateX + plateW * 0.58} ${plateY + plateH * 0.36} ${plateX + plateW * 0.66} ${plateY + plateH * 0.58}
            ${plateX + plateW * 0.8} ${plateY + plateH * 0.44}
            L${plateX + plateW * 0.96} ${plateY + plateH * 0.52} L${plateX + plateW * 0.96} ${plateY + plateH}
            L${plateX + plateW * 0.04} ${plateY + plateH} Z`}
            fill={c.stroke} opacity={0.16} />
          <path d={`M${plateX + plateW * 0.04} ${plateY + plateH * 0.72}
            C${plateX + plateW * 0.2} ${plateY + plateH * 0.5} ${plateX + plateW * 0.3} ${plateY + plateH * 0.68}
            ${plateX + plateW * 0.44} ${plateY + plateH * 0.52}
            C${plateX + plateW * 0.58} ${plateY + plateH * 0.36} ${plateX + plateW * 0.66} ${plateY + plateH * 0.58}
            ${plateX + plateW * 0.8} ${plateY + plateH * 0.44}
            L${plateX + plateW * 0.96} ${plateY + plateH * 0.52}`}
            fill="none" stroke={c.accentAlt} strokeWidth={2} opacity={0.55} />
          {[0, 1, 2].map(k => {
            const p = (clamp(hold) * 2.2 + k / 3) % 1;
            return <circle key={k} cx={pinX} cy={pinY} r={u * (0.055 + 0.11 * p)} fill="none" stroke={c.accent}
              strokeWidth={3 - k * 0.6} opacity={(1 - p) * 0.7} />;
          })}
          <line x1={pinX - u * 0.08} y1={pinY} x2={pinX + u * 0.08} y2={pinY} stroke={c.accent} strokeWidth={1.5}
            strokeDasharray="4 6" opacity={clamp(ring * 2)} />
          <line x1={pinX} y1={pinY - u * 0.08} x2={pinX} y2={pinY + u * 0.08} stroke={c.accent} strokeWidth={1.5}
            strokeDasharray="4 6" opacity={clamp(ring * 2)} />
        </g>
        <g transform={`translate(0 ${(1 - drop) * -u * 0.16})`} opacity={clamp(enter * 4)}>
          <path d={`M${pinX} ${pinY} c${-u * 0.035} ${-u * 0.05} ${-u * 0.05} ${-u * 0.075} ${-u * 0.05} ${-u * 0.105}
            a${u * 0.05} ${u * 0.05} 0 1 1 ${u * 0.1} 0
            c0 ${u * 0.03} ${-u * 0.015} ${u * 0.055} ${-u * 0.05} ${u * 0.105} Z`}
            fill={c.danger} stroke={c.inkPrimary} strokeWidth={2} />
          <circle cx={pinX} cy={pinY - u * 0.105} r={u * 0.02} fill={c.surface} />
        </g>
        <text x={plateX + plateW * 0.5} y={plateY - u * 0.045} textAnchor="middle"
          fontSize={fit(title, plateW * 0.7, u * 0.05)}>{title}</text>
        <g opacity={plateIn} transform={`translate(${(1 - plateIn) * u * 0.04} 0)`}>
          <rect x={plateX + plateW * 0.06} y={plateY + plateH * 0.76} width={plateW * 0.5} height={plateH * 0.18}
            rx={u * 0.016} fill={c.surface} stroke={c.accent} strokeWidth={3} />
          <text x={plateX + plateW * 0.1} y={plateY + plateH * 0.76 + plateH * 0.085} textAnchor="start"
            fontSize={fit(place, plateW * 0.4, u * 0.036)}>{place}</text>
          <text x={plateX + plateW * 0.1} y={plateY + plateH * 0.76 + plateH * 0.145} textAnchor="start"
            fontSize={fit(coords, plateW * 0.42, u * 0.024)} fill={c.inkSecondary}>{coords}</text>
        </g>
        <g opacity={plateIn}>
          <rect x={plateX + plateW * 0.72} y={plateY + plateH * 0.07} width={plateW * 0.2} height={u * 0.06}
            rx={u * 0.012} fill={c.inkPrimary} />
          <text x={plateX + plateW * 0.82} y={plateY + plateH * 0.07 + u * 0.04} textAnchor="middle"
            fontSize={u * 0.026} fill={c.bg}>{locale === "en" ? "Locate" : "定位"}</text>
        </g>
      </g>
    </svg>
  );
}

export default Preview;