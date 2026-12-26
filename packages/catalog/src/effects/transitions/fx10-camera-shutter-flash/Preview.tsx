import React, { useId } from "react";
import { clamp, easeInOutCubic, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { Scene } from "../Scene";
import { paramsSchema, defaultParams, type Params } from "./schema";

export function Preview({ locale, timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const rawId = useId();
  const uid = "fx10csf" + rawId.replace(/[^a-zA-Z0-9]/g, "");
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
  const { stamp, blades } = parsed.data;

  const t = clamp(rawProgress);
  const incoming = t >= 0.5;
  const open = t < 0.5 ? 1 - easeInOutCubic(t / 0.5) : easeInOutCubic((t - 0.5) / 0.5);
  const opening = Math.max(0, Math.min(1, open));
  const cx = w / 2, cy = h / 2;
  const R = Math.hypot(w, h) * 0.62;
  const rOpen = R * clamp(opening);
  const flash = Math.max(0, 1 - Math.abs(t - 0.5) / 0.09) ** 2;
  const n = blades;
  const bladePaths = Array.from({ length: n }, (_, k) => {
    const a0 = (Math.PI * 2 * k) / n - Math.PI / 2;
    const a1 = (Math.PI * 2 * (k + 1)) / n - Math.PI / 2;
    const mid = (a0 + a1) / 2;
    const outer0 = { x: cx + Math.cos(a0) * R, y: cy + Math.sin(a0) * R };
    const outer1 = { x: cx + Math.cos(a1) * R, y: cy + Math.sin(a1) * R };
    const inner = { x: cx + Math.cos(mid) * rOpen, y: cy + Math.sin(mid) * rOpen };
    const innerMid = { x: cx + Math.cos(mid + 0.12) * rOpen * 1.18, y: cy + Math.sin(mid + 0.12) * rOpen * 1.18 };
    return `M${outer0.x.toFixed(1)} ${outer0.y.toFixed(1)} L${outer1.x.toFixed(1)} ${outer1.y.toFixed(1)} L${inner.x.toFixed(1)} ${inner.y.toFixed(1)} L${innerMid.x.toFixed(1)} ${innerMid.y.toFixed(1)} Z`;
  });
  const bracket = easeInOutCubic(clamp(t * 2)) * 26;
  const fade = easeOutCubic(clamp(t * 4)) * (1 - clamp((t - 0.96) / 0.04) * 0.4);

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} fill={c.inkPrimary}>
      <defs>
        <clipPath id={`${uid}-frame`}>
          <rect x={w * 0.04} y={h * 0.06} width={w * 0.92} height={h * 0.88} rx={26} />
        </clipPath>
      </defs>
      <rect width={width} height={height} fill={c.bg} />
      <g transform={`scale(${scale})`} opacity={fade}>
        <rect x={w * 0.04} y={h * 0.06} width={w * 0.92} height={h * 0.88} rx={26} fill={c.bg} />
        <g clipPath={`url(#${uid}-frame)`}>
          <g transform={`translate(${w * 0.04} ${h * 0.06})`}>
            <Scene w={w * 0.92} h={h * 0.88} tokens={c} incoming={incoming}
              label={incoming ? "SCENE B" : "SCENE A"} />
          </g>
        </g>
        {bladePaths.map((d, i) => (
          <path key={i} d={d} fill={i % 2 === 0 ? c.surface : c.surfaceAlt} stroke={c.stroke} strokeWidth={2.2} opacity={0.97} />
        ))}
        <g opacity={opening}>
          <circle cx={cx} cy={cy} r={rOpen * 0.92} fill={c.bg} opacity={0.92} />
          <circle cx={cx} cy={cy} r={rOpen * 0.92} fill="none" stroke={c.highlight} strokeWidth={3} opacity={0.55} />
        </g>
        <g opacity={flash}>
          <rect x={w * 0.04} y={h * 0.06} width={w * 0.92} height={h * 0.88} fill={c.highlight} rx={26} opacity={0.92} />
          <rect x={cx - w * 0.22} y={cy - 3} width={w * 0.44} height={6} rx={3} fill={c.accent} opacity={0.6} />
        </g>
        <g stroke={c.accent} strokeWidth={3.4} strokeLinecap="round" opacity={0.85}>
          <path d={`M${w * 0.06 + bracket} ${h * 0.1} H${w * 0.06} V${h * 0.1 + bracket}`} />
          <path d={`M${w * 0.94 - bracket} ${h * 0.1} H${w * 0.94} V${h * 0.1 + bracket}`} />
          <path d={`M${w * 0.06 + bracket} ${h * 0.9} H${w * 0.06} V${h * 0.9 - bracket}`} />
          <path d={`M${w * 0.94 - bracket} ${h * 0.9} H${w * 0.94} V${h * 0.9 - bracket}`} />
        </g>
        <g transform={`translate(${w * 0.06} ${h * 0.94})`} opacity={clamp((t - 0.1) / 0.2) * (1 - clamp((t - 0.85) / 0.15))}>
          <circle cx={12} cy={-20} r={8} fill={c.accent} />
          <text x={34} y={-12} fontSize={22} fontWeight={800} fill={c.inkPrimary} textAnchor="start">{stamp}</text>
          <text x={34} y={12} fontSize={18} fill={c.inkMuted} textAnchor="start">{incoming ? (locale === "en" ? "Next scene ready" : "下一幕已就位") : (locale === "en" ? "Release shutter" : "按下快门")}</text>
        </g>
        <text x={w * 0.94} y={h * 0.94} fontSize={18} fill={c.inkMuted} textAnchor="end" opacity={clamp((t - 0.1) / 0.2)}>
          {`${locale === "en" ? "Aperture" : "光圈"} ${n} ${locale === "en" ? " blades" : "叶"}`}
        </text>
      </g>
    </svg>
  );
}

export default Preview;