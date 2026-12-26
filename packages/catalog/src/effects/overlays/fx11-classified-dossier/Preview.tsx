import React, { useId } from "react";
import { clamp, easeOutBack, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { fit } from "../../talking-head/type-layout";
import { paramsSchema, defaultParams, type Params } from "./schema";

export function Preview({ locale, timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  // useId stays above the early return so the hook order never changes.
  const uid = "fx11cd" + useId().replace(/[^a-zA-Z0-9]/g, "");
  const { width, height, viewBox } = getViewport(aspectRatio);
  const c = palette.tokens;
  const u = Math.min(width, height);
  const { enterProgress: enter, holdProgress: hold, exitProgress: exit } =
    resolvePhaseProgress(timeMs, durationMs, timing);
  const parsed = paramsSchema.safeParse(params);
  const { title, code, lines } = parsed.success ? parsed.data : defaultParams;
  const enterK = easeOutCubic(enter) * (1 - exit ** 2);

  const folderX = width * 0.12;
  const folderY = height * 0.24;
  const folderW = width * 0.76;
  const folderH = height * 0.56;
  const paperX = folderX + folderW * 0.06;
  const paperW = folderW * 0.88;
  const paperH = folderH * 0.94;
  const rise = easeOutCubic(clamp(hold * 1.3 + enter * 0.2));
  const paperY = folderY + folderH * 0.03 - rise * folderH * 0.3;
  const stamp = easeOutBack(clamp(hold * 2.6 - 0.75));
  const unseal = easeOutCubic(clamp(hold * 1.6 - 0.6));
  const clipId = uid + "-folder";

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} fill={c.inkPrimary}>
      <rect width={width} height={height} fill={c.bg} />
      <defs>
        <clipPath id={clipId}>
          <rect x={folderX} y={folderY - folderH * 0.34} width={folderW} height={folderH * 1.44} rx={u * 0.018} />
        </clipPath>
      </defs>
      <g opacity={enterK}>
        <rect x={folderX} y={folderY} width={folderW} height={folderH} rx={u * 0.018} fill={c.surfaceAlt} stroke={c.stroke} strokeWidth={2} />
        <path d={`M${folderX + u * 0.02} ${folderY} L${folderX + u * 0.02} ${folderY - u * 0.05}
          L${folderX + folderW * 0.3} ${folderY - u * 0.05} L${folderX + folderW * 0.32} ${folderY} Z`}
          fill={c.surfaceAlt} stroke={c.stroke} strokeWidth={2} />
        <text x={folderX + u * 0.03 + folderW * 0.14} y={folderY - u * 0.015} textAnchor="middle"
          fontSize={u * 0.024} fill={c.inkSecondary}>{locale === "en" ? "File" : "档案"}</text>
        <g clipPath={`url(#${clipId})`}>
          <rect x={paperX} y={paperY} width={paperW} height={paperH} rx={u * 0.008} fill={c.surface} stroke={c.stroke} strokeWidth={2} />
          <text x={paperX + paperW * 0.5} y={paperY + paperH * 0.13} textAnchor="middle"
            fontSize={fit(title, paperW * 0.8, u * 0.046)}>{title}</text>
          <text x={paperX + paperW * 0.08} y={paperY + paperH * 0.2} textAnchor="start"
            fontSize={u * 0.024} fill={c.inkMuted}>{code}</text>
          <line x1={paperX + paperW * 0.08} y1={paperY + paperH * 0.23} x2={paperX + paperW * 0.92} y2={paperY + paperH * 0.23}
            stroke={c.stroke} strokeWidth={2} />
          {lines.map((line, i) => (
            <g key={line}>
              <text x={paperX + paperW * 0.08} y={paperY + paperH * (0.34 + i * 0.15)} textAnchor="start"
                fontSize={fit(line, paperW * 0.78, u * 0.031)} fill={c.inkSecondary}>{line}</text>
              <rect key={line + "-redact"} x={paperX + paperW * (0.06 - 0.95 * unseal)} y={paperY + paperH * (0.34 + i * 0.15) - u * 0.038}
                width={paperW * 0.6} height={u * 0.048} rx={u * 0.006} fill={c.inkPrimary} opacity={0.92} />
            </g>
          ))}
        </g>
        <path d={`M${folderX} ${folderY + folderH * 0.34} L${folderX + folderW * 0.5} ${folderY + folderH * 0.5}
          L${folderX + folderW} ${folderY + folderH * 0.34} L${folderX + folderW} ${folderY + folderH}
          L${folderX} ${folderY + folderH} Z`}
          fill={c.surfaceAlt} stroke={c.stroke} strokeWidth={2} />
        <g opacity={clamp(stamp * 1.1)} transform={`translate(${folderX + folderW * 0.74} ${folderY + folderH * 0.6})
          rotate(-13) scale(${0.8 + 0.2 * stamp})`}>
          <rect x={-u * 0.1} y={-u * 0.042} width={u * 0.2} height={u * 0.084} rx={u * 0.012} fill={c.surface}
            stroke={c.danger} strokeWidth={4} />
          <text x={0} y={u * 0.013} textAnchor="middle" fontSize={u * 0.042} fill={c.danger}>{locale === "en" ? "Confidential" : "机密"}</text>
        </g>
        <g opacity={clamp(stamp * 1.1)} transform={`translate(${folderX + folderW * 0.2} ${folderY + folderH * 0.6})
          rotate(9) scale(${0.8 + 0.2 * stamp})`}>
          <circle r={u * 0.05} fill="none" stroke={c.danger} strokeWidth={3} />
          <circle r={u * 0.036} fill="none" stroke={c.danger} strokeWidth={1.5} strokeDasharray="4 4" />
          <text y={u * 0.009} textAnchor="middle" fontSize={u * 0.02} fill={c.danger}>{locale === "en" ? "Sealed" : "封存"}</text>
        </g>
        <rect x={folderX + folderW * 0.34} y={folderY + folderH * 0.8} width={folderW * 0.32} height={folderH * 0.1}
          rx={u * 0.012} fill={c.surface} stroke={c.stroke} strokeWidth={2} />
        <text x={folderX + folderW * 0.5} y={folderY + folderH * 0.865} textAnchor="middle"
          fontSize={u * 0.026} fill={c.inkSecondary}>{locale === "en" ? "Declassified" : "保密期限已到"}</text>
        <text x={width / 2} y={height * 0.88} textAnchor="middle" fontSize={u * 0.024} fill={c.inkMuted}>{locale === "en" ? "File revealed" : "遮挡条移开 · 档案现形"}</text>
      </g>
    </svg>
  );
}

export default Preview;