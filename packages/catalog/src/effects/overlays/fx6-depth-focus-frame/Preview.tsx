import React, { useId } from "react";
import { clamp, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { paramsSchema, defaultParams, type Params } from "./schema";

export function Preview({ timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const rawId = useId();
  const uid = "fx6dff" + rawId.replace(/[^a-zA-Z0-9]/g, "");
  const { width, height, viewBox, isPortrait } = getViewport(aspectRatio);
  const scale = Math.min(width, height) / 1000;
  const w = width / scale;
  const h = height / scale;
  const c = palette.tokens;
  const phase = resolvePhaseProgress(timeMs, durationMs, timing);
  const enter = phase.enterProgress;
  const hold = phase.holdProgress;
  const exit = phase.exitProgress;
  const parsed = paramsSchema.safeParse(params);
  const p = parsed.success ? parsed.data : defaultParams;
  const rnd = (n: number) => {
    const v = Math.sin(n * 91.7 + 47.3) * 43758.5453;
    return v - Math.floor(v);
  };

  const settle = easeOutCubic(clamp(enter / 0.86));
  const outK = exit * exit;
  const frameK = clamp(enter * 2.4) * (1 - clamp(exit * 1.3));
  const sceneOp = clamp(enter * 3.4) * (1 - outK);
  const blurNow = Math.max(0.2, p.blur * (1.5 - 1.08 * settle + 0.8 * outK) + 0.5 * (1 + Math.sin(hold * Math.PI * 4)));
  const fx = (w * p.focusX) / 100;
  const fy = (h * p.focusY) / 100;
  const fw = p.frameWidth * 10;
  const fh = isPortrait ? fw * 1.24 : fw * 0.72;
  const x0 = fx - fw / 2;
  const y0 = fy - fh / 2;
  const gap = 16 + (1 - settle) * 46;
  const arm = Math.min(54, fw * 0.16);
  const railH = Math.min(240, fh * 0.64);
  const railX = fx + fw / 2 + 66 > w - 36 ? fx - fw / 2 - 66 : fx + fw / 2 + 66;
  const railMark = 0.5 + 0.36 * Math.sin(hold * Math.PI * 2);
  const markY = fy - railH / 2 + railH * railMark;
  const heroX = w * 0.5;
  const heroY = h * (isPortrait ? 0.38 : 0.44);
  const hr = Math.min(w, h) * 0.095;
  const ringPulse = 0.5 + 0.5 * Math.sin(hold * Math.PI * 4);
  const hole = `M${x0 + 26} ${y0} H${x0 + fw - 26} Q${x0 + fw} ${y0} ${x0 + fw} ${y0 + 26} V${y0 + fh - 26} Q${x0 + fw} ${y0 + fh} ${x0 + fw - 26} ${y0 + fh} H${x0 + 26} Q${x0} ${y0 + fh} ${x0} ${y0 + fh - 26} V${y0 + 26} Q${x0} ${y0} ${x0 + 26} ${y0}Z`;

  function scene() {
    return (
      <g>
        <rect width={w} height={h} fill={c.surfaceAlt} />
        <rect y={h * 0.58} width={w} height={h * 0.42} fill={c.surface} />
        <rect x={w * 0.06} y={h * 0.1} width={w * 0.24} height={h * 0.26} rx={20} fill={c.surface} stroke={c.stroke} strokeWidth={2} />
        <rect x={w * 0.08} y={h * 0.13} width={w * 0.09} height={14} rx={7} fill={c.accent} />
        <rect x={w * 0.08} y={h * 0.18} width={w * 0.18} height={20} rx={8} fill={c.inkPrimary} opacity={0.8} />
        <rect x={w * 0.08} y={h * 0.235} width={w * 0.14} height={11} rx={5} fill={c.inkMuted} opacity={0.55} />
        <rect x={w * 0.08} y={h * 0.275} width={w * 0.16} height={11} rx={5} fill={c.inkMuted} opacity={0.4} />
        {Array.from({ length: 14 }, (_, i) => (
          <circle key={i} cx={w * (0.06 + 0.88 * rnd(i * 3 + 1))} cy={h * (0.1 + 0.8 * rnd(i * 3 + 2))}
            r={36 + 78 * rnd(i * 3 + 3)} fill={[c.highlight, c.accentSoft, c.accentAlt, c.accent][i % 4]} opacity={0.2 + 0.22 * rnd(i + 40)} />
        ))}
        <circle cx={w * 0.84} cy={h * 0.24} r={118 + 10 * ringPulse} fill="none" stroke={c.accent} strokeWidth={12} opacity={0.34} />
        <circle cx={w * 0.84} cy={h * 0.24} r={70} fill={c.accent} opacity={0.42} />
        <rect x={w * 0.72} y={h * 0.12} width={w * 0.22} height={10} rx={5} fill={c.inkSecondary} opacity={0.45} />
        <rect x={w * 0.72} y={h * 0.16} width={w * 0.15} height={8} rx={4} fill={c.inkMuted} opacity={0.4} />
        <rect x={w * 0.08} y={h * 0.76} width={w * 0.28} height={18} rx={9} fill={c.inkPrimary} opacity={0.72} />
        <rect x={w * 0.08} y={h * 0.8} width={w * 0.2} height={11} rx={5.5} fill={c.inkMuted} opacity={0.5} />
        <rect x={w * 0.7} y={h * 0.74} width={w * 0.22} height={w * 0.14} rx={16} fill={c.surface} stroke={c.stroke} strokeWidth={2} />
        {[0, 1, 2, 3].map(i => (
          <rect key={i} x={w * 0.72 + i * w * 0.036} y={h * 0.82 - (i % 2 ? 28 : 58)} width={w * 0.022} height={i % 2 ? 28 : 58} rx={6} fill={i === 2 ? c.accent : c.accentSoft} />
        ))}
        <rect x={heroX - hr * 0.34} y={heroY + hr * 0.55} width={hr * 0.68} height={hr * 1.3} rx={hr * 0.2} fill={c.inkSecondary} />
        <circle cx={heroX} cy={heroY} r={hr} fill={c.inkSecondary} />
        <path d={`M${heroX - hr * 2.15} ${heroY + hr * 3.3} q0 ${-hr * 1.45} ${hr * 2.15} ${-hr * 1.45} q${hr * 2.15} 0 ${hr * 2.15} ${hr * 1.45}Z`} fill={c.inkSecondary} />
        <path d={`M${heroX - hr * 0.7} ${heroY - hr * 0.55} a${hr * 0.95} ${hr * 0.95} 0 0 1 ${hr * 1.25} ${-hr * 0.25}`} fill="none" stroke={c.highlight} strokeWidth={hr * 0.12} strokeLinecap="round" opacity={0.65} />
        <rect x={heroX - hr * 1.5} y={heroY + hr * 1.9} width={hr * 3} height={8} rx={4} fill={c.inkPrimary} opacity={0.24} />
      </g>
    );
  }

  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" viewBox={viewBox} className={className}
      fontFamily="Arial, sans-serif" fill={c.inkPrimary}>
      <rect width="100%" height="100%" fill={c.bg} />
      <defs>
        <filter id={`${uid}-blur`} x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation={blurNow} />
        </filter>
        <clipPath id={`${uid}-sharp`}>
          <rect x={x0} y={y0} width={fw} height={fh} rx={26} />
        </clipPath>
      </defs>
      <g transform={`scale(${scale})`}>
        <g opacity={sceneOp}>
          <g filter={`url(#${uid}-blur)`}>{scene()}</g>
          <g clipPath={`url(#${uid}-sharp)`}>{scene()}</g>
          <path fillRule="evenodd" d={`M0 0H${w}V${h}H0Z${hole}`} fill={c.inkPrimary} opacity={0.32 * settle * (1 - exit)} />
        </g>
        {frameK > 0.001 && (
          <g opacity={frameK}>
            <rect x={x0} y={y0} width={fw} height={fh} rx={26} fill="none" stroke={c.surface} strokeWidth={7} opacity={0.85} />
            <rect x={x0} y={y0} width={fw} height={fh} rx={26} fill="none" stroke={c.accent} strokeWidth={3} />
            <path d={`M${x0 - gap} ${y0 - gap + arm} V${y0 - gap} H${x0 - gap + arm}`} fill="none" stroke={c.accent} strokeWidth={5} strokeLinecap="round" />
            <path d={`M${x0 + fw + gap - arm} ${y0 - gap} H${x0 + fw + gap} V${y0 - gap + arm}`} fill="none" stroke={c.accent} strokeWidth={5} strokeLinecap="round" />
            <path d={`M${x0 - gap} ${y0 + fh + gap - arm} V${y0 + fh + gap} H${x0 - gap + arm}`} fill="none" stroke={c.accent} strokeWidth={5} strokeLinecap="round" />
            <path d={`M${x0 + fw + gap - arm} ${y0 + fh + gap} H${x0 + fw + gap} V${y0 + fh + gap - arm}`} fill="none" stroke={c.accent} strokeWidth={5} strokeLinecap="round" />
            <g transform={`translate(${x0 + 20} ${y0 + 20})`}>
              <rect width={96} height={32} rx={16} fill={c.accent} />
              <text x={48} y={22} textAnchor="middle" fontSize={15} fontWeight={800} letterSpacing={1.2} fill={c.bg}>FOCUS</text>
            </g>
            <g transform={`translate(${x0 + fw - 20} ${y0 + 20})`} opacity={0.9}>
              <rect x={-116} y={0} width={116} height={32} rx={16} fill={c.surface} stroke={c.stroke} strokeWidth={1.4} />
              <circle cx={-97} cy={16} r={5.5} fill={c.accent} />
              <text x={-22} y={22} textAnchor="middle" fontSize={15} fontWeight={800} fill={c.inkPrimary}>AF LOCK</text>
            </g>
            <g transform={`translate(${railX} ${fy})`}>
              <line x1={0} y1={-railH / 2} x2={0} y2={railH / 2} stroke={c.stroke} strokeWidth={1.6} />
              {Array.from({ length: 9 }, (_, i) => (
                <line key={i} x1={-8} y1={-railH / 2 + (railH * i) / 8} x2={8} y2={-railH / 2 + (railH * i) / 8}
                  stroke={c.inkPrimary} strokeWidth={1.4} opacity={0.62} />
              ))}
              <circle cx={0} cy={markY - fy} r={8} fill={c.accent} />
              <line x1={12} y1={markY - fy} x2={28} y2={markY - fy} stroke={c.accent} strokeWidth={3} strokeLinecap="round" />
            </g>
          </g>
        )}
      </g>
    </svg>
  );
}

export default Preview;
