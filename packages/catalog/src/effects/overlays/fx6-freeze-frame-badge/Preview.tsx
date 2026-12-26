import React, { useId } from "react";
import { clamp, easeOutBack, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { paramsSchema, defaultParams, type Params } from "./schema";

export function Preview({ timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const rawId = useId();
  const uid = "fx6ffb" + rawId.replace(/[^a-zA-Z0-9]/g, "");
  const { width, height, viewBox } = getViewport(aspectRatio);
  const scale = Math.min(width, height) / 1000;
  const w = width / scale;
  const h = height / scale;
  const c = palette.tokens;
  const phase = resolvePhaseProgress(timeMs, durationMs, timing);
  const enter = phase.enterProgress;
  const hold = phase.holdProgress;
  const exit = phase.exitProgress;
  const parsed = paramsSchema.safeParse(params);
  const { label, timecode, tilt } = parsed.success ? parsed.data : defaultParams;
  const rnd = (n: number) => {
    const v = Math.sin(n * 57.3 + 29.1) * 43758.5453;
    return v - Math.floor(v);
  };

  const margin = 28;
  const frameX = margin;
  const frameY = margin;
  const frameW = w - margin * 2;
  const frameH = h - margin * 2;
  const barH = 64;
  const cx = frameX + frameW / 2;
  const cy = frameY + frameH * 0.46;
  const enterK = easeOutCubic(clamp(enter / 0.8));
  const outK = exit * exit;
  const containerOp = clamp(enter * 3.6) * (1 - clamp(exit * 1.15));
  const containerShift = outK * 26;
  const shake = (1 - enterK) * Math.sin(enter * Math.PI * 6) * 10 * (1 - outK);
  const photoScale = 1.16 - 0.16 * enterK + 0.045 * outK + 0.004 * Math.sin(hold * Math.PI * 4);
  const flash = clamp(enter * 8) * (1 - clamp((enter - 0.05) / 0.26)) * (1 - outK);
  const markK = easeOutCubic(clamp((enter - 0.12) / 0.62)) * (1 - clamp(exit * 1.4));
  const markGap = 16 + (1 - clamp((enter - 0.12) / 0.62)) * 26;
  const badgeRaw = clamp(easeOutBack(clamp((enter - 0.3) / 0.7), 2.1), 0, 1.2);
  const badgeOp = clamp((enter - 0.26) / 0.2) * (1 - clamp(exit * 1.6));
  const badgeScale = Math.max(0.01, badgeRaw) * (1 - 0.08 * outK);
  const badgeW = clamp(label.length * 26 + 132, 300, frameW - 150);
  const badgeH = 96;
  const badgeCx = frameX + 42 + badgeW / 2;
  const badgeCy = frameY + frameH - barH - 34 - badgeH / 2;
  const tcW = timecode.length * 12 + 62;
  const labelSize = Math.min(38, (badgeW - 124) / Math.max(label.length * 0.6, 2));
  const recOn = Math.sin(hold * Math.PI * 18) > -0.3;
  const hr = Math.min(w, h) * 0.095;

  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" viewBox={viewBox} className={className}
      fontFamily="Arial, sans-serif" fill={c.inkPrimary}>
      <rect width="100%" height="100%" fill={c.bg} />
      <defs>
        <clipPath id={`${uid}-photo`}>
          <rect x={frameX} y={frameY} width={frameW} height={frameH} rx={12} />
        </clipPath>
      </defs>
      <g transform={`scale(${scale})`}>
        <g opacity={containerOp} transform={`translate(${shake} ${containerShift})`}>
          <rect x={frameX + 8} y={frameY + 10} width={frameW} height={frameH} rx={12} fill={c.surfaceAlt} />
          <g clipPath={`url(#${uid}-photo)`}>
            <g transform={`translate(${cx} ${cy}) scale(${photoScale}) translate(${-cx} ${-cy})`}>
              <rect x={frameX} y={frameY} width={frameW} height={frameH} fill={c.surfaceAlt} />
              <rect x={frameX} y={cy} width={frameW} height={frameH} fill={c.accentSoft} opacity={0.75} />
              {Array.from({ length: 12 }, (_, i) => (
                <circle key={i} cx={frameX + frameW * rnd(i * 3 + 1)} cy={frameY + frameH * (0.12 + 0.6 * rnd(i * 3 + 2))}
                  r={22 + 70 * rnd(i * 3 + 3)} fill={i % 3 === 0 ? c.highlight : i % 3 === 1 ? c.accentSoft : c.accent} opacity={0.22 + 0.2 * rnd(i + 20)} />
              ))}
              <path d={`M${frameX} ${frameY + frameH * 0.74} L${frameX + frameW * 0.36} ${frameY + frameH * 0.52} L${frameX + frameW * 0.66} ${frameY + frameH * 0.7} L${frameX + frameW} ${frameY + frameH * 0.44} V${frameY + frameH} H${frameX}Z`}
                fill={c.inkSecondary} opacity={0.38} />
              <circle cx={cx + 20} cy={cy} r={hr * 2.4} fill="none" stroke={c.accent} strokeWidth={12} opacity={0.36} />
              <circle cx={cx + 20} cy={cy} r={hr * 2.1} fill={c.highlight} opacity={0.55} />
              {[0, 1, 2, 3, 4].map(i => (
                <line key={i} x1={cx - hr * 4.2 - i * 26} y1={cy - hr * 0.4 + i * 34} x2={cx - hr * 2.3 - i * 12} y2={cy - hr * 0.4 + i * 34}
                  stroke={c.accent} strokeWidth={5} strokeLinecap="round" opacity={0.55} />
              ))}
              {[0, 1, 2, 3].map(i => (
                <line key={i} x1={cx + hr * 2.4 + i * 16} y1={cy - hr * 0.3 + i * 36} x2={cx + hr * 3.5 + i * 22} y2={cy - hr * 0.3 + i * 36}
                  stroke={c.highlight} strokeWidth={5} strokeLinecap="round" opacity={0.65} />
              ))}
              <circle cx={cx + 16} cy={cy - hr * 0.9} r={hr} fill={c.inkPrimary} />
              <path d={`M${cx + 16 - hr * 0.34} ${cy - hr * 0.55} h${hr * 0.68} v${hr * 1.1} h-${hr * 0.68}Z`} fill={c.inkPrimary} />
              <path d={`M${cx + 16 - hr * 2.25} ${cy + hr * 4.4} q0 ${-hr * 2.4} ${hr * 2.25} ${-hr * 2.4} q${hr * 2.25} 0 ${hr * 2.25} ${hr * 2.4}Z`} fill={c.inkPrimary} />
              <path d={`M${cx + 16 - hr * 1.9} ${cy + hr * 2.9} L${cx + 16 + hr * 1.9} ${cy + hr * 2.2} L${cx + 16 + hr * 2.0} ${cy + hr * 2.75} L${cx + 16 - hr * 1.8} ${cy + hr * 3.45}Z`} fill={c.accent} />
              {Array.from({ length: 5 }, (_, row) => Array.from({ length: 8 }, (_, col) => (
                <circle key={`${row}-${col}`} cx={frameX + frameW - 30 - col * 16} cy={frameY + barH + 24 + row * 16} r={2.4} fill={c.surface} opacity={0.4} />
              )))}
            </g>
            <rect x={frameX} y={frameY} width={frameW} height={barH} fill={c.inkPrimary} />
            <rect x={frameX} y={frameY + frameH - barH} width={frameW} height={barH} fill={c.inkPrimary} />
            <circle cx={frameX + 34} cy={frameY + 32} r={7} fill={c.danger} opacity={recOn ? 0.95 : 0.35} />
            <text x={frameX + 50} y={frameY + 38} fontSize={18} fontWeight={800} letterSpacing={2} fill={c.bg}>REC</text>
            <text x={frameX + frameW - 26} y={frameY + 38} textAnchor="end" fontSize={16} fontWeight={700} letterSpacing={2} fill={c.bg} opacity={0.72}>FRAME LOCK</text>
            <text x={frameX + 28} y={frameY + frameH - 22} fontSize={24} fontWeight={700} fontFamily="Consolas, monospace" letterSpacing={1.6} fill={c.bg}>{timecode}</text>
            <text x={frameX + frameW - 26} y={frameY + frameH - 23} textAnchor="end" fontSize={15} fontWeight={700} letterSpacing={2} fill={c.highlight} opacity={0.82}>ISO 400 · 1/250</text>
            {flash > 0.001 && <rect x={frameX} y={frameY} width={frameW} height={frameH} fill={c.highlight} opacity={0.88 * flash} />}
          </g>
          <rect x={frameX} y={frameY} width={frameW} height={frameH} rx={12} fill="none" stroke={c.stroke} strokeWidth={2.4} />
          {markK > 0.001 && (
            <g opacity={markK} fill="none" stroke={c.accent} strokeWidth={4.6} strokeLinecap="round">
              <path d={`M${frameX + markGap} ${frameY + markGap + 44} V${frameY + markGap} H${frameX + markGap + 44}`} />
              <path d={`M${frameX + frameW - markGap - 44} ${frameY + markGap} H${frameX + frameW - markGap} V${frameY + markGap + 44}`} />
              <path d={`M${frameX + markGap} ${frameY + frameH - markGap - 44} V${frameY + frameH - markGap} H${frameX + markGap + 44}`} />
              <path d={`M${frameX + frameW - markGap - 44} ${frameY + frameH - markGap} H${frameX + frameW - markGap} V${frameY + frameH - markGap - 44}`} />
            </g>
          )}
          {badgeOp > 0.001 && (
            <g opacity={badgeOp} transform={`translate(${badgeCx} ${badgeCy}) rotate(${tilt}) scale(${badgeScale}) translate(${-badgeW / 2} ${-badgeH / 2})`}>
              <rect x={7} y={9} width={badgeW} height={badgeH} rx={14} fill={c.inkPrimary} opacity={0.34} />
              <g transform="translate(10 -52)">
                <rect width={tcW} height={38} rx={10} fill={c.inkPrimary} stroke={c.accent} strokeWidth={2.4} />
                <circle cx={19} cy={19} r={6.5} fill={c.danger} opacity={recOn ? 0.95 : 0.4} />
                <text x={34} y={25} fontSize={18} fontWeight={700} fontFamily="Consolas, monospace" letterSpacing={1} fill={c.bg}>{timecode}</text>
              </g>
              <rect width={badgeW} height={badgeH} rx={14} fill={c.accent} stroke={c.bg} strokeWidth={4} />
              <rect x={8} y={8} width={badgeW - 16} height={badgeH - 16} rx={9} fill="none" stroke={c.bg} strokeWidth={2} strokeDasharray="12 7" opacity={0.55} />
              <rect x={28} y={badgeH / 2 - 20} width={12} height={40} rx={3} fill={c.bg} />
              <rect x={48} y={badgeH / 2 - 20} width={12} height={40} rx={3} fill={c.bg} />
              <text x={84} y={badgeH / 2 + labelSize * 0.34} fontSize={labelSize} fontWeight={800} letterSpacing={1.4} fill={c.bg}>{label}</text>
              <circle cx={badgeW - 34} cy={badgeH / 2} r={9} fill={c.bg} opacity={0.9} />
              <circle cx={badgeW - 34} cy={badgeH / 2} r={4} fill={c.accent} />
            </g>
          )}
        </g>
      </g>
    </svg>
  );
}

export default Preview;
