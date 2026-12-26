import React, { useId } from "react";
import { clamp, easeOutCubic, resolvePhaseProgress, staggerProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { paramsSchema, defaultParams, type Params } from "./schema";

export function Preview({ timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const rawId = useId();
  const uid = "fx6tcg" + rawId.replace(/[^a-zA-Z0-9]/g, "");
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
  const { highlight, heading } = parsed.success ? parsed.data : defaultParams;

  const margin = 44;
  const gap = 24;
  const stacked = isPortrait;
  const gridY = margin + 88;
  const gridH = h - gridY - margin;
  const cw = stacked ? w - margin * 2 : (w - margin * 2 - gap * 2) / 3;
  const ch = stacked ? (gridH - gap * 2) / 3 : gridH;
  const headingK = easeOutCubic(clamp(enter / 0.72));
  const ruleK = easeOutCubic(clamp(enter / 0.9));
  const drop = exit * exit;
  const focusBreath = 1.014 + 0.007 * Math.sin(hold * Math.PI * 4);
  const positions = stacked
    ? [0, 1, 2].map(i => ({ x: margin, y: gridY + i * (ch + gap) }))
    : [0, 1, 2].map(i => ({ x: margin + i * (cw + gap), y: gridY }));

  function art(i: number, mw: number, mh: number) {
    if (i === 0) {
      return (
        <g>
          <rect width={mw} height={mh} fill={c.accentSoft} />
          <circle cx={mw * 0.72} cy={mh * 0.3} r={Math.min(mw, mh) * 0.16} fill={c.highlight} />
          <path d={`M0 ${mh * 0.78} L${mw * 0.26} ${mh * 0.44} L${mw * 0.48} ${mh * 0.68} L${mw * 0.7} ${mh * 0.38} L${mw} ${mh * 0.76} V${mh} H0Z`} fill={c.accent} />
          <path d={`M0 ${mh * 0.9} L${mw * 0.24} ${mh * 0.7} L${mw * 0.55} ${mh * 0.92} L${mw * 0.78} ${mh * 0.74} L${mw} ${mh * 0.94} V${mh} H0Z`} fill={c.inkSecondary} opacity={0.82} />
          <line x1={0} y1={mh * 0.86} x2={mw} y2={mh * 0.86} stroke={c.bg} strokeWidth={2} opacity={0.5} />
        </g>
      );
    }
    if (i === 1) {
      return (
        <g>
          <rect width={mw} height={mh} fill={c.surfaceAlt} />
          {[0, 1, 2, 3].map(k => (
            <line key={k} x1={0} y1={mh * (0.22 + k * 0.2)} x2={mw} y2={mh * (0.22 + k * 0.2)} stroke={c.stroke} strokeWidth={1} opacity={0.4} />
          ))}
          <rect x={mw * 0.22} y={mh * 0.2} width={mw * 0.56} height={mh * 0.58} rx={10} fill={c.accent} />
          <rect x={mw * 0.3} y={mh * 0.3} width={mw * 0.4} height={mh * 0.14} rx={6} fill={c.highlight} opacity={0.9} />
          <circle cx={mw * 0.66} cy={mh * 0.62} r={Math.min(mw, mh) * 0.1} fill={c.bg} opacity={0.78} />
          <rect x={mw * 0.3} y={mh * 0.6} width={mw * 0.24} height={mh * 0.06} rx={4} fill={c.bg} opacity={0.7} />
        </g>
      );
    }
    return (
      <g>
        <rect width={mw} height={mh} fill={c.accentSoft} />
        {[0, 1, 2, 3, 4].map(k => (
          <path key={k} d={`M${mw - k * mw * 0.1} 0 L${mw - k * mw * 0.1 - mw * 0.22} ${mh} H${mw - k * mw * 0.1 - mw * 0.12} L${mw - k * mw * 0.1 + mw * 0.1} 0Z`}
            fill={c.bg} opacity={0.22} />
        ))}
        <circle cx={mw * 0.46} cy={mh * 0.38} r={Math.min(mw, mh) * 0.17} fill={c.inkSecondary} />
        <path d={`M${mw * 0.46 - Math.min(mw, mh) * 0.36} ${mh} q0 ${-mh * 0.46} ${Math.min(mw, mh) * 0.36} ${-mh * 0.46} q${Math.min(mw, mh) * 0.36} 0 ${Math.min(mw, mh) * 0.36} ${mh * 0.46}Z`} fill={c.inkSecondary} />
        <rect x={mw * 0.62} y={mh * 0.13} width={mw * 0.28} height={mh * 0.16} rx={10} fill={c.accent} />
        <circle cx={mw * 0.66} cy={mh * 0.21} r={3.5} fill={c.bg} />
        <rect x={mw * 0.69} y={mh * 0.195} width={mw * 0.16} height={4} rx={2} fill={c.bg} opacity={0.8} />
      </g>
    );
  }

  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" viewBox={viewBox} className={className}
      fontFamily="Arial, sans-serif" fill={c.inkPrimary}>
      <rect width="100%" height="100%" fill={c.bg} />
      <g transform={`scale(${scale})`}>
        <g opacity={clamp(enter * 3.2)}>
          <rect x={margin} y={margin + 8} width={74} height={22} rx={11} fill={c.accent} />
          <rect x={margin + 88} y={margin + 13} width={120 * headingK} height={12} rx={6} fill={c.inkMuted} opacity={0.55} />
          <text x={margin} y={margin + 76} fontSize={40} fontWeight={800} letterSpacing={1} fill={c.inkPrimary}>{heading}</text>
          <text x={w - margin} y={margin + 74} textAnchor="end" fontSize={18} fontWeight={700} fill={c.inkMuted}>01 / 03</text>
          <line x1={margin} y1={margin + 92} x2={margin + (w - margin * 2) * ruleK} y2={margin + 92} stroke={c.accent} strokeWidth={3} />
          {[0, 1, 2].map(i => (
            <circle key={i} cx={w - margin - 18 - i * 22} cy={margin + 76} r={6} fill={i === highlight - 1 ? c.accent : c.stroke} opacity={0.9} />
          ))}
        </g>
        {positions.map((pos, i) => {
          const isFocus = i + 1 === highlight;
          const k = easeOutCubic(clamp(staggerProgress(enter, i, 3, 0.42) / 0.86));
          const rise = (1 - k) * 86 + drop * (70 + (2 - i) * 22);
          const op = clamp(k * 1.9) * (1 - clamp(drop * 1.15));
          if (op <= 0.001) return null;
          const cx = pos.x + cw / 2;
          const cy = pos.y + ch / 2 + rise;
          const focusScale = isFocus ? focusBreath : 0.985;
          const pad = 14;
          const mw = cw - pad * 2;
          const mh = ch * 0.56;
          return (
            <g key={i} opacity={op} transform={`translate(${cx} ${cy}) scale(${focusScale}) translate(${-cw / 2} ${-ch / 2})`}>
              <rect x={7} y={9} width={cw} height={ch} rx={18} fill={c.surfaceAlt} />
              <rect width={cw} height={ch} rx={18} fill={c.surface} stroke={isFocus ? c.accent : c.stroke} strokeWidth={isFocus ? 3.2 : 1.5} />
              <clipPath id={`${uid}-c${i}`}>
                <rect x={pad} y={pad} width={mw} height={mh} rx={10} />
              </clipPath>
              <g clipPath={`url(#${uid}-c${i})`}>
                <g transform={`translate(${pad} ${pad})`}>{art(i, mw, mh)}</g>
                <rect x={pad} y={pad} width={mw} height={mh} rx={10} fill="none" stroke={c.stroke} strokeWidth={1.2} opacity={0.7} />
              </g>
              <rect x={pad + 12} y={pad + 12} width={64} height={34} rx={17} fill={isFocus ? c.accent : c.inkPrimary} />
              <text x={pad + 44} y={pad + 35} textAnchor="middle" fontSize={19} fontWeight={800} fill={c.bg}>0{i + 1}</text>
              <rect x={pad + mw - 52} y={pad + 16} width={38} height={26} rx={6} fill={c.bg} opacity={0.82} />
              <rect x={pad + mw - 44} y={pad + 26} width={22} height={6} rx={3} fill={isFocus ? c.accent : c.stroke} />
              <rect x={pad} y={pad + mh + 24} width={mw * [0.68, 0.62, 0.78][i]! * k} height={22} rx={7} fill={c.inkPrimary} />
              <rect x={pad} y={pad + mh + 56} width={mw * 0.42 * k} height={11} rx={5.5} fill={c.accent} opacity={0.78} />
              <rect x={pad} y={pad + mh + 82} width={mw * 0.9 * k} height={8} rx={4} fill={c.inkMuted} opacity={0.45} />
              <rect x={pad} y={pad + mh + 100} width={mw * [0.78, 0.68, 0.56][i]! * k} height={8} rx={4} fill={c.inkMuted} opacity={0.35} />
              <line x1={pad} y1={ch - 30} x2={pad + mw} y2={ch - 30} stroke={c.stroke} strokeWidth={1} opacity={0.4} />
              <circle cx={pad + 8} cy={ch - 16} r={5} fill={isFocus ? c.accent : c.stroke} />
              <rect x={pad + 22} y={ch - 20} width={72} height={8} rx={4} fill={c.inkMuted} opacity={0.45} />
            </g>
          );
        })}
      </g>
    </svg>
  );
}

export default Preview;
