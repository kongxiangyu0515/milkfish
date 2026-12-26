import React from "react";
import { clamp, easeInCubic, easeOutBack, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { paramsSchema, defaultParams, type Params } from "./schema";

const price = (value: number) => String(Math.round(value)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");

export function Preview({ locale, timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const { width, height, viewBox, isPortrait: tall } = getViewport(aspectRatio);
  const scale = Math.min(width, height) / 1000;
  const w = width / scale, h = height / scale;
  const c = palette.tokens;
  const { enterProgress: enter, holdProgress: hold, exitProgress: exit } =
    resolvePhaseProgress(timeMs, durationMs, timing);
  const parsed = paramsSchema.safeParse(params);
  if (!parsed.success) return <svg viewBox={viewBox} className={className}>
    <rect width={width} height={height} fill={c.bg} />
    <text x={width / 2} y={height / 2} textAnchor="middle" fontSize={32} fill={c.inkPrimary}>No data</text>
  </svg>;
  const { label, originalPrice, currentPrice } = parsed.data;

  const saved = Math.max(0, originalPrice - currentPrice);
  const off = originalPrice > 0 ? Math.round((saved / originalPrice) * 100) : 0;
  const plateW = tall ? w * 0.84 : w * 0.62;
  const plateH = tall ? h * 0.4 : h * 0.44;
  const x = (w - plateW) / 2, y = (h - plateH) / 2;
  const headH = tall ? 92 : 80;
  const fade = easeOutCubic(enter) * (1 - clamp(exit) ** 2);
  const press = 1 - 0.14 * (1 - easeOutCubic(clamp(enter)));
  const strike = easeOutCubic(clamp((hold - 0.02) / 0.22));
  const dealPop = easeOutBack(clamp((hold - 0.14) / 0.24));
  const badge = easeOutBack(clamp((hold - 0.3) / 0.2));
  const anchorSize = tall ? 44 : 40;
  const dealSize = tall ? 132 : 118;
  const anchorY = y + headH + (plateH - headH) * 0.22;
  const dealY = y + headH + (plateH - headH) * 0.58;
  const anchorText = `${locale === "en" ? "List price" : "原价"} ${price(originalPrice)}`;
  const anchorW = anchorSize * (anchorText.length + 1) * 0.56;
  const dealText = price(currentPrice);
  const dealW = dealText.length * dealSize * 0.62;

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} fill={c.inkPrimary}>
      <rect width={width} height={height} fill={c.bg} />
      <g transform={`scale(${scale})`} opacity={fade}>
        <g transform={`translate(0 ${(1 - press) * -18})`}>
          <rect x={x} y={y} width={plateW} height={plateH} rx={30} fill={c.surface} stroke={c.stroke} strokeWidth={2.2} />
          <path d={`M${x} ${y + headH} V${y + 30} A30 30 0 0 1 ${x + 30} ${y} H${x + plateW - 30} A30 30 0 0 1 ${x + plateW} ${y + 30} V${y + headH} Z`} fill={c.accent} />
          <text x={x + 34} y={y + headH * 0.63} fontSize={tall ? 27 : 24} fontWeight={800} fill={c.bg} textAnchor="start">{label}</text>
          <g opacity={clamp((hold - 0.42) / 0.22)}>
            <rect x={x + plateW - 138} y={y + headH * 0.24} width={108} height={tall ? 40 : 36} rx={tall ? 20 : 18} fill={c.bg} opacity={0.22} />
            <text x={x + plateW - 84} y={y + headH * 0.24 + (tall ? 27 : 24)} fontSize={tall ? 22 : 20} fontWeight={800} fill={c.bg} textAnchor="middle">
              {`${locale === "en" ? "Discount" : "优惠"} ${off}%`}
            </text>
          </g>
          <g opacity={clamp(enter * 1.5)}>
            <text x={x + plateW / 2} y={anchorY} fontSize={anchorSize} fill={c.inkMuted} textAnchor="middle">{anchorText}</text>
            <rect x={x + plateW / 2 - anchorW / 2} y={anchorY - anchorSize * 0.32} width={anchorW * strike} height={4} rx={2} fill={c.danger} />
          </g>
          <text x={x + plateW / 2} y={dealY - dealSize * 0.86} fontSize={tall ? 26 : 23} fontWeight={800} fill={c.accent} textAnchor="middle"
            opacity={clamp(dealPop * 1.4)}>{locale === "en" ? "Final price" : "到手价"}</text>
          <g transform={`translate(${x + plateW / 2} ${dealY}) scale(${0.72 + 0.28 * clamp(dealPop)})`} opacity={clamp(dealPop * 2)}>
            <text y={0} fontSize={dealSize} fontWeight={900} fill={c.accent} textAnchor="middle">{dealText}</text>
          </g>
          <g transform={`translate(${x + plateW - 30} ${y + plateH - 30}) scale(${clamp(badge)})`} opacity={clamp(badge * 1.6)}>
            <rect x={-150} y={-28} width={150} height={56} rx={28} fill={c.accentAlt} />
            <text x={-75} y={8} fontSize={tall ? 25 : 23} fontWeight={800} fill={c.bg} textAnchor="middle">
              {saved > 0 ? `${locale === "en" ? "Save" : "立省"} ${price(saved)}` : (locale === "en" ? "Price comparison" : "价差对比")}
            </text>
          </g>
          <g opacity={clamp((hold - 0.5) / 0.25)}>
            <line x1={x + 34} y1={y + plateH - 52} x2={x + plateW - 210} y2={y + plateH - 52} stroke={c.stroke} strokeWidth={1.4} opacity={0.3} />
            <text x={x + 34} y={y + plateH - 24} fontSize={tall ? 21 : 19} fill={c.inkMuted} textAnchor="start">
              {locale === "en" ? "List price for reference" : "划线原价仅作对比"}
            </text>
          </g>
        </g>
      </g>
    </svg>
  );
}

export default Preview;