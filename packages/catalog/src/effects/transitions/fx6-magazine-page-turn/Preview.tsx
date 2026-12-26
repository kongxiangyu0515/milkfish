import React, { useId } from "react";
import { clamp, easeInOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { Scene } from "../Scene";
import { paramsSchema, defaultParams, type Params } from "./schema";

export function Preview({ timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const rawId = useId();
  const uid = "fx6mpt" + rawId.replace(/[^a-zA-Z0-9]/g, "");
  const { width, height, viewBox } = getViewport(aspectRatio);
  const scale = Math.min(width, height) / 1000;
  const w = width / scale;
  const h = height / scale;
  const c = palette.tokens;
  const phase = resolvePhaseProgress(timeMs, durationMs, timing);
  const parsed = paramsSchema.safeParse(params);
  const { pageLabel, sheen } = parsed.success ? parsed.data : defaultParams;

  const raw = clamp(phase.rawProgress);
  const turn = easeInOutCubic(raw);
  const lift = Math.sin(Math.PI * turn);
  const ex = w * (1 - turn);
  const bulge = 74 * lift;
  const xT = ex + bulge * 0.7;
  const xC = ex + bulge * 1.4;
  const xB = ex - bulge * 0.3;
  const samples = 16;
  const edgePts = Array.from({ length: samples + 1 }, (_, i) => {
    const t = i / samples;
    const mt = 1 - t;
    const x = mt * mt * xT + 2 * mt * t * xC + t * t * xB;
    return { x, y: t * h };
  });
  const edgePath = edgePts.map((pt, i) => `${i === 0 ? "M" : "L"}${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`).join(" ");
  const pagePath = `M0 0 L${xT.toFixed(1)} 0 Q${xC.toFixed(1)} ${h / 2} ${xB.toFixed(1)} ${h} L0 ${h} Z`;
  const curlW = 14 + 58 * lift;
  const curlInner = edgePts.map(pt => ({ x: pt.x - curlW, y: pt.y }));
  const curlPath = [
    ...edgePts.map((pt, i) => `${i === 0 ? "M" : "L"}${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`),
    ...curlInner.slice().reverse().map(pt => `L${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`),
    "Z",
  ].join(" ");
  const innerEdgePath = curlInner.map((pt, i) => `${i === 0 ? "M" : "L"}${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`).join(" ");
  const shadowW = 30 + 58 * lift;
  const shadowPath = [
    ...edgePts.map((pt, i) => `${i === 0 ? "M" : "L"}${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`),
    ...edgePts.slice().reverse().map(pt => `L${(pt.x + shadowW).toFixed(1)} ${pt.y.toFixed(1)}`),
    "Z",
  ].join(" ");
  const pageVisible = turn < 0.9995;
  const showB = turn > 0.0005;
  const shadowOp = clamp(lift * 1.2 + 0.04) * (1 - clamp((turn - 0.9) / 0.1));
  const glossOp = clamp(sheen) * Math.sin(Math.PI * turn) * 0.85;
  const gx = w * (0.86 - 0.72 * turn);
  const slant = h * 0.28;
  const glossPts = `${gx.toFixed(1)},0 ${(gx + 170).toFixed(1)},0 ${(gx + 170 - slant).toFixed(1)},${h} ${(gx - slant).toFixed(1)},${h}`;
  const labelOp = clamp(turn * 2.4) * (1 - clamp((turn - 0.82) / 0.18));

  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" viewBox={viewBox} className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} fill={c.inkPrimary}>
      <rect width="100%" height="100%" fill={c.bg} />
      <defs>
        <clipPath id={`${uid}-page`}>
          <path d={pagePath} />
        </clipPath>
        <linearGradient id={`${uid}-shadow`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={c.inkPrimary} stopOpacity="0.34" />
          <stop offset="0.55" stopColor={c.inkPrimary} stopOpacity="0.12" />
          <stop offset="1" stopColor={c.inkPrimary} stopOpacity="0" />
        </linearGradient>
        <linearGradient id={`${uid}-gloss`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={c.highlight} stopOpacity="0" />
          <stop offset="0.5" stopColor={c.highlight} stopOpacity="0.6" />
          <stop offset="1" stopColor={c.highlight} stopOpacity="0" />
        </linearGradient>
      </defs>
      <g transform={`scale(${scale})`}>
        <rect width={w} height={h} fill={c.bg} />
        {showB && <Scene w={w} h={h} tokens={c} incoming label="SCENE B" />}
        {showB && <rect x={0} y={0} width={w} height={h} fill={c.accent} opacity={0.06 * lift} />}
        {pageVisible && (
          <g>
            {shadowOp > 0.001 && <path d={shadowPath} fill={`url(#${uid}-shadow)`} opacity={shadowOp} />}
            <g clipPath={`url(#${uid}-page)`}>
              <Scene w={w} h={h} tokens={c} incoming={false} label="SCENE A" />
              <rect x={24} y={24} width={w - 48} height={h - 48} fill="none" stroke={c.bg} strokeWidth={2.4} opacity={0.55} />
              <g transform="translate(44 44)">
                <rect width={118} height={30} rx={15} fill={c.accent} />
                <text x={59} y={20} textAnchor="middle" fontSize={14} fontWeight={800} letterSpacing={1.6} fill={c.bg}>FEATURE</text>
              </g>
              <rect x={44} y={88} width={w * 0.3} height={12} rx={6} fill={c.inkPrimary} opacity={0.5} />
              <rect x={44} y={108} width={w * 0.2} height={9} rx={4.5} fill={c.inkMuted} opacity={0.4} />
              <g transform={`translate(${w - 148} ${h - 86})`}>
                <rect width={104} height={44} rx={22} fill={c.inkPrimary} opacity={0.88} />
                <text x={52} y={29} textAnchor="middle" fontSize={20} fontWeight={800} letterSpacing={1.4} fill={c.bg}>{pageLabel}</text>
              </g>
              <path d={`M44 ${h - 54} H${w * 0.34} M44 ${h - 42} H${w * 0.26}`} stroke={c.bg} strokeWidth={3} opacity={0.45} />
              {glossOp > 0.001 && <polygon points={glossPts} fill={`url(#${uid}-gloss)`} opacity={glossOp} />}
            </g>
            {lift > 0.001 && (
              <g>
                <path d={curlPath} fill={c.surface} stroke={c.stroke} strokeWidth={1.5} strokeLinejoin="round" />
                <path d={curlPath} fill={c.surfaceAlt} opacity={0.22} />
                <path d={edgePath} fill="none" stroke={c.stroke} strokeWidth={2.6} strokeLinejoin="round" />
                <path d={edgePath} fill="none" stroke={c.accent} strokeWidth={1.4} strokeLinejoin="round" opacity={0.75} />
                <path d={innerEdgePath} fill="none" stroke={c.stroke} strokeWidth={1.4} strokeLinejoin="round" opacity={0.5} />
                <path d={edgePts.map((pt, i) => `${i === 0 ? "M" : "L"}${(pt.x - curlW * 0.45).toFixed(1)} ${pt.y.toFixed(1)}`).join(" ")}
                  fill="none" stroke={c.highlight} strokeWidth={1.8} opacity={0.4} strokeLinejoin="round" />
                <g opacity={labelOp}>
                  <rect x={Math.max(12, xT - 126)} y={h - 86} width={104} height={44} rx={22} fill={c.surface} stroke={c.accent} strokeWidth={2} />
                  <text x={Math.max(12, xT - 126) + 52} y={h - 57} textAnchor="middle" fontSize={20} fontWeight={800} letterSpacing={1.4} fill={c.accent}>{pageLabel}</text>
                </g>
              </g>
            )}
          </g>
        )}
      </g>
    </svg>
  );
}

export default Preview;
