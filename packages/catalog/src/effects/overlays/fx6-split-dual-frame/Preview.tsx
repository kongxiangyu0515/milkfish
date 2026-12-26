import React, { useId } from "react";
import { clamp, easeOutBack, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { paramsSchema, defaultParams, type Params } from "./schema";

export function Preview({ timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const rawId = useId();
  const uid = "fx6sdf" + rawId.replace(/[^a-zA-Z0-9]/g, "");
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
  const { leftLabel, rightLabel, focus } = parsed.success ? parsed.data : defaultParams;

  const vertical = isPortrait;
  const margin = 44;
  const gap = 28;
  const pw = vertical ? w - margin * 2 : (w - margin * 2 - gap) / 2;
  const ph = vertical ? (h - margin * 2 - gap) / 2 : h - margin * 2;
  const slide = clamp(1 - easeOutCubic(clamp(enter / 0.86)));
  const retract = exit * exit;
  const outDist = vertical ? (ph + gap) * 0.9 : (pw + gap) * 0.9;
  const travel = (slide + retract) * outDist * 1.15;
  const leftPos = { x: margin, y: margin };
  const rightPos = vertical ? { x: margin, y: margin + ph + gap } : { x: margin + pw + gap, y: margin };
  const leftShift = vertical ? { x: 0, y: -travel } : { x: -travel, y: 0 };
  const rightShift = vertical ? { x: 0, y: travel } : { x: travel, y: 0 };
  const divider = easeOutCubic(clamp(enter / 0.72)) * (1 - clamp(exit * 1.3));
  const badge = clamp(easeOutBack(clamp((enter - 0.42) / 0.58)), 0, 1.12) * (1 - clamp(exit * 1.5));
  const breathe = 1 + 0.025 * Math.sin(hold * Math.PI * 3);

  function panel(side: "left" | "right", label: string, px: number, py: number, shift: { x: number; y: number }, emphasized: boolean) {
    const tilt = (side === "left" ? -1 : 1) * (1 - easeOutCubic(clamp(enter / 0.8))) * 0.035;
    const sx = px + shift.x + pw / 2;
    const sy = py + shift.y + ph / 2;
    const active = focus === side;
    const scaleForFocus = active ? 1.03 : focus === "balanced" ? 1 : 0.975;
    const mediaW = pw - 36;
    const mediaH = ph * 0.61;
    const rr = Math.min(mediaW, mediaH) * 0.17;
    const headY = mediaH * 0.43;
    const dim = !emphasized;
    return (
      <g key={side} opacity={clamp(enter * 3.2)} transform={`translate(${sx} ${sy}) rotate(${tilt} 0 0) scale(${scaleForFocus}) translate(${-pw / 2} ${-ph / 2})`}>
        <rect x={6} y={8} width={pw} height={ph} rx={20} fill={c.surfaceAlt} />
        <rect width={pw} height={ph} rx={20} fill={c.surface} stroke={active ? c.accent : c.stroke} strokeWidth={active ? 3.4 : 1.6} />
        <clipPath id={`${uid}-${side}`}>
          <rect x={18} y={18} width={mediaW} height={mediaH} rx={12} />
        </clipPath>
        <g clipPath={`url(#${uid}-${side})`} opacity={dim ? 0.72 : 1}>
          <rect x={18} y={18} width={mediaW} height={mediaH} rx={12} fill={side === "left" ? c.surfaceAlt : c.accentSoft} />
          <circle cx={18 + mediaW * 0.5} cy={18 + mediaH * 0.5} r={mediaH * 0.42} fill={c.bg} opacity={0.55} />
          {[0, 1, 2].map(i => (
            <line key={i} x1={18} y1={18 + mediaH * (0.25 + i * 0.25)} x2={18 + mediaW} y2={18 + mediaH * (0.25 + i * 0.25)}
              stroke={c.stroke} strokeWidth={0.8} opacity={0.35} />
          ))}
          <circle cx={18 + mediaW * 0.5} cy={headY} r={rr} fill={side === "left" ? c.inkSecondary : c.accent} />
          <path d={`M${18 + mediaW * 0.5 - rr * 1.7} ${18 + mediaH} q0 ${-mediaH * 0.44} ${rr * 1.7} ${-mediaH * 0.44} q${rr * 1.7} 0 ${rr * 1.7} ${mediaH * 0.44}Z`}
            fill={side === "left" ? c.inkSecondary : c.accent} />
          <circle cx={18 + mediaW - 26} cy={36} r={7} fill={c.danger} opacity={0.55 + 0.45 * Math.abs(Math.sin(hold * Math.PI * 4))} />
          <rect x={18} y={18} width={mediaW} height={mediaH} rx={0} fill="none" stroke={active ? c.accent : c.stroke} strokeWidth={active ? 3 : 1.2} />
        </g>
        <rect x={22} y={ph - 96} width={Math.min(pw - 44, 88 + label.length * 20)} height={46} rx={10} fill={active ? c.accent : c.inkPrimary} />
        <text x={44} y={ph - 65} fontSize={28} fontWeight={700} fill={c.bg}>{label}</text>
        <rect x={22} y={ph - 38} width={(pw - 120) * 0.72} height={9} rx={4.5} fill={c.inkSecondary} opacity={dim ? 0.55 : 0.85} />
        <rect x={22} y={ph - 22} width={(pw - 120) * 0.46} height={7} rx={3.5} fill={c.inkMuted} opacity={0.55} />
        <text x={pw - 28} y={ph - 22} textAnchor="end" fontSize={18} fontWeight={700} fill={c.inkMuted}>0{side === "left" ? 1 : 2}</text>
      </g>
    );
  }

  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" viewBox={viewBox} className={className}
      fontFamily="Arial, sans-serif" fill={c.inkPrimary}>
      <rect width="100%" height="100%" fill={c.bg} />
      <g transform={`scale(${scale})`}>
        {panel("left", leftLabel, leftPos.x, leftPos.y, leftShift, focus !== "right")}
        {panel("right", rightLabel, rightPos.x, rightPos.y, rightShift, focus !== "left")}
        {divider > 0.001 && (
          vertical
            ? <line x1={w / 2 - ((w - margin * 2) / 2) * divider} y1={h / 2} x2={w / 2 + ((w - margin * 2) / 2) * divider} y2={h / 2}
                stroke={c.stroke} strokeWidth={3} strokeLinecap="round" strokeDasharray="10 10" />
            : <line x1={w / 2} y1={h / 2 - ((h - margin * 2) / 2) * divider} x2={w / 2} y2={h / 2 + ((h - margin * 2) / 2) * divider}
                stroke={c.stroke} strokeWidth={3} strokeLinecap="round" strokeDasharray="10 10" />
        )}
        {badge > 0.001 && (
          <g transform={`translate(${w / 2} ${h / 2}) scale(${badge * breathe})`}>
            <circle r={40} fill={c.bg} opacity={0.9} />
            <circle r={34} fill={c.accent} stroke={c.bg} strokeWidth={4} />
            <text x={0} y={9} textAnchor="middle" fontSize={28} fontWeight={800} fill={c.bg}>VS</text>
          </g>
        )}
        <rect x={w / 2 - 42} y={h - 22} width={84} height={4} rx={2} fill={c.accent} opacity={0.55 * divider} />
      </g>
    </svg>
  );
}

export default Preview;
