import React from "react";
import { clamp, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { paramsSchema, type Params } from "./schema";
import { fit } from "../../talking-head/type-layout";

export function Preview({ locale, timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const viewport = getViewport(aspectRatio);
  const scale = Math.min(viewport.width, viewport.height) / 1000;
  const W = viewport.width * 0.88 / scale;
  const H = viewport.height * 0.88 / scale;
  const { isPortrait: tall, isSquare: square } = viewport;
  const c = palette.tokens;
  const phase = resolvePhaseProgress(timeMs, durationMs, timing);
  const enter = easeOutCubic(phase.enterProgress);
  const hold = phase.holdProgress;
  const input = paramsSchema.safeParse(params);
  if (!input.success) {
    return <svg viewBox={viewport.viewBox} className={className}>
      <text x="50%" y="50%" textAnchor="middle" fill={c.inkSecondary} fontSize={32}>{locale === "en" ? "Invalid input" : "参数无效"}</text>
    </svg>;
  }
  const { url, label, x, y, w, h } = input.data;
  const chars = Array.from(url);
  const address = tall && chars.length > 22 ? chars.slice(0, 10).join("") + "…" + chars.slice(-10).join("") : url;
  const top = square ? 212 : 122;
  const width = W - 16;
  const height = H - top - 12;
  const side = tall ? 94 : square ? 162 : 320;
  const tx = x * width, ty = y * height;
  const tw = w * width, th = h * height;
  const cx = tx + tw / 2, cy = ty + th / 2;
  const move = easeOutCubic(clamp(hold / 0.35));
  const pointerScale = Math.min(1, (width - cx) / 66, (height - cy) / 72);
  const light = clamp((hold - 0.35) / 0.15) * (1 - clamp(phase.exitProgress * 2));
  const gaps = [tx, width - tx - tw, ty, height - ty - th];
  const best = gaps.indexOf(Math.max(...gaps));
  const horizontal = best < 2;
  const inHeader = square || (horizontal ? gaps[best]! < 216 : gaps[best]! < 86);
  const lx = inHeader ? width - 112 : clamp(horizontal ? tx + (best ? tw + 112 : -112) : cx, 104, width - 104);
  const ly = inHeader ? (square ? -48 : -62) : clamp(horizontal ? cy : ty + (best === 2 ? -46 : th + 46), 38, height - 38);
  const addressWidth = width - (inHeader && !square ? 464 : 240);
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" viewBox={viewport.viewBox}
      className={className} fontFamily="Arial, sans-serif" textAnchor="middle" fill={c.inkPrimary}>
      <rect width="100%" height="100%" fill={c.bg} />
      <g transform={`translate(${viewport.width * 0.06} ${viewport.height * 0.06}) scale(${scale})`}>
        <g opacity={enter * (1 - clamp(2 * phase.exitProgress - 1) ** 2)}>
          <rect x={3} y={3} width={W - 6} height={H - 6} rx={28} fill={c.surface} stroke={c.stroke} strokeWidth={5} />
          {[48, 88, 128].map(x => <circle key={x} cx={x} cy={60} r={12} fill={c.inkMuted} />)}
          <rect x={192} y={24} width={addressWidth} height={72} rx={36} fill={c.surfaceAlt} />
          <text x={192 + addressWidth / 2} y={70} fontSize={fit(address, addressWidth - 40, 32)}>{address}</text>
          <g transform={`translate(8 ${top})`}>
            <rect width={side} height={height} fill={c.surfaceAlt} />
            {[0, 1, 2, 3, 4].map(i => (
              <g key={i} transform={`translate(26 ${40 + i * 94})`}>
                <rect width={40} height={40} rx={10} fill={i ? c.inkMuted : c.accent} />
                {!tall && <rect x={58} y={12} width={side - 110} height={16} rx={8} fill={c.inkSecondary} />}
              </g>
            ))}
            {Array.from({ length: tall ? 10 : 5 }, (_, i) => (
              <g key={i} transform={`translate(${side + 38} ${48 + i * height / (tall ? 10 : 5)})`}>
                <rect width={(width - side) * (i % 2 ? 0.38 : 0.51)} height={20} rx={10} fill={c.inkSecondary} />
                <rect y={40} width={(width - side) * 0.3} height={12} rx={6} fill={c.inkMuted} />
                <rect x={width - side - 222} width={148} height={52} rx={24} fill={c.accentSoft} />
              </g>
            ))}
            <g transform={`translate(${cx} ${cy}) scale(${Math.min(1, tw / 240, th / 100)})`}>
              <rect x={-100} y={-38} width={200} height={76} rx={20} fill={c.accentSoft} stroke={c.stroke} strokeWidth={3} />
              <path d="M-68 -14 H-32 M-68 0 H-32 M-68 14 H-32 M-12 0 H62"
                stroke={c.inkSecondary} strokeWidth={7} strokeLinecap="round" />
            </g>
            <g opacity={light}>
              <path d={`M0 0H${width}V${height}H0Z M${tx} ${ty}h${tw}v${th}h${-tw}Z`} fillRule="evenodd" fill={c.bg} opacity={0.65} />
              <rect x={tx} y={ty} width={tw} height={th} stroke={c.accent} strokeWidth={6} fill="none" />
              <rect x={lx - 100} y={ly - 34} width={200} height={68} rx={18} fill={c.accentSoft} />
              <text x={lx} y={ly} dominantBaseline="central" fontSize={fit(label, 178, 34)}>{label}</text>
            </g>
            <path transform={`translate(${28 + (cx - 28) * move} ${(height - 80) * (1 - move) + cy * move}) scale(${pointerScale})`}
              d="M0 0 L18 62 L30 44 L48 68 L60 58 L40 34 L62 30 Z" fill={c.inkPrimary} stroke={c.surface} strokeWidth={4} />
          </g>
        </g>
      </g>
    </svg>
  );
}

export default Preview;
