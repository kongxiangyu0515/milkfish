import React, { useId } from "react";
import { clamp, easeInOutCubic, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { Scene } from "../Scene";
import { paramsSchema, defaultParams, type Params } from "./schema";

export function Preview({ locale, timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const rawId = useId();
  const uid = "fx10mcp" + rawId.replace(/[^a-zA-Z0-9]/g, "");
  const { width, height, viewBox } = getViewport(aspectRatio);
  const scale = Math.min(width, height) / 1000;
  const w = width / scale, h = height / scale;
  const c = palette.tokens;
  const { rawProgress } = resolvePhaseProgress(timeMs, durationMs, timing);
  const parsed = paramsSchema.safeParse(params);
  if (!parsed.success) return <svg viewBox={viewBox} className={className}>
    <rect width={width} height={height} fill={c.bg} />
    <text x={width / 2} y={height / 2} textAnchor="middle" fontSize={32} fill={c.inkPrimary}>No data</text>
  </svg>;
  const { pageLabel, curlSize } = parsed.data;

  const t = clamp(rawProgress);
  const turn = easeInOutCubic(t);
  const reveal = easeOutCubic(clamp((t - 0.08) / 0.84));
  const diag = Math.hypot(w, h);
  const lift = Math.sin(Math.PI * clamp(turn));
  const q = turn;
  const cornerX = w * (1 - q);
  const cornerY = h * (1 - q);
  const flareM = diag * curlSize * 0.46 * (0.35 + 0.65 * lift);
  const aX = clamp(cornerX + flareM * 0.42, 0, w);
  const aY = clamp(cornerY - flareM * 0.42, 0, h);
  const bX = clamp(cornerX - flareM * 0.42, 0, w);
  const bY = clamp(cornerY + flareM * 0.42, 0, h);
  const pagePath = `M0 0 L${w.toFixed(1)} 0 L${aX.toFixed(1)} ${aY.toFixed(1)} L${bX.toFixed(1)} ${bY.toFixed(1)} L0 ${h.toFixed(1)} Z`;
  const flapPath = `M${aX.toFixed(1)} ${aY.toFixed(1)} Q${(cornerX + flareM * 1.3).toFixed(1)} ${(cornerY - flareM * 0.1).toFixed(1)} ${bX.toFixed(1)} ${bY.toFixed(1)} Q${(cornerX + flareM * 0.1).toFixed(1)} ${(cornerY + flareM * 0.7).toFixed(1)} ${aX.toFixed(1)} ${aY.toFixed(1)} Z`;
  const shadowPath = `M${aX.toFixed(1)} ${aY.toFixed(1)} L${(aX + flareM * 0.5).toFixed(1)} ${(aY + flareM * 0.5).toFixed(1)} L${(bX + flareM * 0.5).toFixed(1)} ${(bY + flareM * 0.5).toFixed(1)} L${bX.toFixed(1)} ${bY.toFixed(1)} Z`;
  const labelOpacity = clamp((reveal - 0.4) / 0.3) * (1 - clamp((t - 0.92) / 0.08));
  const fold = Math.sin(Math.PI * clamp((t - 0.2) / 0.6));

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} fill={c.inkPrimary}>
      <defs>
        <clipPath id={`${uid}-page`}>
          <path d={pagePath} />
        </clipPath>
      </defs>
      <rect width={width} height={height} fill={c.bg} />
      <g transform={`scale(${scale})`}>
        <rect width={w} height={h} fill={c.bg} />
        <g transform={`translate(${w * 0.03} ${h * 0.04})`}>
          <Scene w={w * 0.94} h={h * 0.92} tokens={c} incoming label="SCENE B" />
        </g>
        <g opacity={1 - clamp((reveal - 0.9) / 0.1)}>
          {shadowPath && lift > 0.02 && (
            <path d={shadowPath} fill={c.inkPrimary} opacity={0.16 * lift} />
          )}
          <g clipPath={`url(#${uid}-page)`}>
            <g transform={`translate(${w * 0.03} ${h * 0.04})`}>
              <Scene w={w * 0.94} h={h * 0.92} tokens={c} incoming={false} label="SCENE A" />
            </g>
            <rect x={w * 0.06} y={h * 0.08} width={w * 0.88} height={2} fill={c.stroke} opacity={0.4} />
            <g transform={`translate(${w * 0.06} ${h * 0.08})`}>
              <rect width={130} height={32} rx={16} fill={c.accent} />
              <text x={65} y={21} fontSize={15} fontWeight={800} letterSpacing={1.6} fill={c.bg} textAnchor="middle">FEATURE</text>
            </g>
            <rect x={w * 0.06} y={h * 0.16} width={w * 0.34} height={13} rx={6.5} fill={c.inkPrimary} opacity={0.5} />
            <rect x={w * 0.06} y={h * 0.2} width={w * 0.22} height={9} rx={4.5} fill={c.inkMuted} opacity={0.4} />
            <rect x={w * 0.06} y={h * 0.26} width={w * 0.4} height={h * 0.4} rx={14} fill={c.surfaceAlt} opacity={0.75} />
            <circle cx={w * 0.3} cy={h * 0.4} r={h * 0.06} fill={c.accent} opacity={0.5} />
            <g transform={`translate(${w * 0.7} ${h * 0.3})`}>
              <rect width={w * 0.24} height={11} rx={5.5} fill={c.stroke} opacity={0.5} />
              <rect y={24} width={w * 0.24} height={11} rx={5.5} fill={c.stroke} opacity={0.4} />
              <rect y={48} width={w * 0.2} height={11} rx={5.5} fill={c.stroke} opacity={0.3} />
            </g>
            <g transform={`translate(${w - 150} ${h - 84})`}>
              <rect width={110} height={46} rx={23} fill={c.inkPrimary} opacity={0.9} />
              <text x={55} y={30} fontSize={20} fontWeight={800} fill={c.bg} textAnchor="middle">{pageLabel}</text>
            </g>
          </g>
          {lift > 0.02 && (
            <g>
              <path d={flapPath} fill={c.surfaceAlt} opacity={0.96} />
              <path d={flapPath} fill="none" stroke={c.stroke} strokeWidth={1.8} strokeLinejoin="round" />
              <path d={`M${aX.toFixed(1)} ${aY.toFixed(1)} Q${(cornerX + flareM * 1.05).toFixed(1)} ${(cornerY + flareM * 0.1).toFixed(1)} ${bX.toFixed(1)} ${bY.toFixed(1)}`}
                fill="none" stroke={c.highlight} strokeWidth={1.6} opacity={0.5} />
            </g>
          )}
          {fold > 0.02 && (
            <rect x={w * (0.06 + 0.5 * fold)} y={h * 0.3} width={w * 0.34} height={h * 0.4} rx={14} fill={c.surfaceAlt} opacity={0.18 * fold} />
          )}
        </g>
        <g opacity={labelOpacity}>
          <rect x={w * 0.06} y={h * 0.88} width={Math.max(150, 34 + Array.from(pageLabel).length * 14)} height={34} rx={17} fill={c.accent} />
          <text x={w * 0.06 + Math.max(150, 34 + Array.from(pageLabel).length * 14) / 2} y={h * 0.88 + 23} fontSize={19} fontWeight={800}
            fill={c.bg} textAnchor="middle">{`${locale === "en" ? "Turn to" : "翻到"} ${pageLabel}`}</text>
        </g>
      </g>
    </svg>
  );
}

export default Preview;