import React, { useId } from "react";
import { clamp, easeInOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { Scene } from "../Scene";
import { paramsSchema, defaultParams, type Params } from "./schema";

export function Preview({ timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const rawId = useId();
  const uid = "fx6csw" + rawId.replace(/[^a-zA-Z0-9]/g, "");
  const { width, height, viewBox } = getViewport(aspectRatio);
  const scale = Math.min(width, height) / 1000;
  const w = width / scale;
  const h = height / scale;
  const c = palette.tokens;
  const phase = resolvePhaseProgress(timeMs, durationMs, timing);
  const parsed = paramsSchema.safeParse(params);
  const p = parsed.success ? parsed.data : defaultParams;

  const cx = (w * p.centerX) / 100;
  const cy = (h * p.centerY) / 100;
  const R = p.radius * 10;
  const coverR = Math.hypot(Math.max(cx, w - cx), Math.max(cy, h - cy)) + 50;
  const enterK = easeInOutCubic(clamp(phase.enterProgress));
  const exitK = easeInOutCubic(clamp(phase.exitProgress));
  const sweepDeg = 360 * (0.5 * enterK + 0.5 * exitK);
  const full = sweepDeg >= 359.5;
  const pt = (ang: number, radius: number) => {
    const a = (ang * Math.PI) / 180;
    return `${(cx + Math.cos(a) * radius).toFixed(1)} ${(cy + Math.sin(a) * radius).toFixed(1)}`;
  };
  const wedgeD = full
    ? `M0 0 H${w} V${h} H0 Z`
    : sweepDeg > 0.05
      ? `M${cx.toFixed(1)} ${cy.toFixed(1)} L${pt(-90, coverR)} A${coverR.toFixed(1)} ${coverR.toFixed(1)} 0 ${sweepDeg > 180 ? 1 : 0} 1 ${pt(-90 + sweepDeg, coverR)} Z`
      : "";
  const showB = wedgeD !== "";
  const showA = phase.rawProgress < 0.9999;
  const dialOp = clamp(phase.enterProgress * 3) * (1 - clamp((phase.exitProgress - 0.72) / 0.28));
  const handDeg = -90 + sweepDeg + (phase.phase === "hold" ? Math.sin(phase.holdProgress * Math.PI * 24) * 1.6 : 0);
  const trailStart = handDeg - 28;
  const trailD = sweepDeg > 5 ? `M${pt(trailStart, R * 0.92)} A${(R * 0.92).toFixed(1)} ${(R * 0.92).toFixed(1)} 0 0 1 ${pt(handDeg, R * 0.92)}` : "";
  const tickCount = p.ticks;
  const majorStep = Math.max(1, Math.round(tickCount / 12));
  const handEnd = pt(handDeg, R * 0.86);
  const handTip = pt(handDeg, R * 0.95);

  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" viewBox={viewBox} className={className}
      fontFamily="Arial, sans-serif" fontWeight={700} fill={c.inkPrimary}>
      <defs>
        <clipPath id={`${uid}-wedge`}>
          <path d={wedgeD || "M0 0H0V0H0Z"} />
        </clipPath>
      </defs>
      <rect width="100%" height="100%" fill={c.bg} />
      <g transform={`scale(${scale})`}>
        {showA && <Scene w={w} h={h} tokens={c} incoming={false} label="SCENE A" />}
        {showB && (
          <g clipPath={`url(#${uid}-wedge)`}>
            <Scene w={w} h={h} tokens={c} incoming label="SCENE B" />
          </g>
        )}
        {showB && sweepDeg < 359.5 && (
          <line x1={cx} y1={cy} x2={`${cx + Math.cos(((handDeg) * Math.PI) / 180) * coverR}`} y2={`${cy + Math.sin(((handDeg) * Math.PI) / 180) * coverR}`}
            stroke={c.highlight} strokeWidth={4} opacity={0.6 * dialOp} />
        )}
        {dialOp > 0.001 && (
          <g opacity={dialOp}>
            <circle cx={cx} cy={cy} r={R} fill={c.bg} opacity={0.16} />
            <circle cx={cx} cy={cy} r={R + 10} fill="none" stroke={c.inkPrimary} strokeWidth={6} opacity={0.82} />
            <circle cx={cx} cy={cy} r={R - 2} fill="none" stroke={c.accent} strokeWidth={3.4} />
            <circle cx={cx} cy={cy} r={R - 34} fill="none" stroke={c.stroke} strokeWidth={1.6} strokeDasharray="4 10" opacity={0.6} />
            {Array.from({ length: tickCount }, (_, i) => {
              const ang = -90 + (i * 360) / tickCount;
              const major = i % majorStep === 0;
              const a = (ang * Math.PI) / 180;
              const r0 = R - (major ? 24 : 12);
              const r1 = R - 5;
              return (
                <line key={i} x1={(cx + Math.cos(a) * r0).toFixed(1)} y1={(cy + Math.sin(a) * r0).toFixed(1)}
                  x2={(cx + Math.cos(a) * r1).toFixed(1)} y2={(cy + Math.sin(a) * r1).toFixed(1)}
                  stroke={major ? c.inkPrimary : c.stroke} strokeWidth={major ? 3.6 : 1.6} strokeLinecap="round" opacity={major ? 0.88 : 0.62} />
              );
            })}
            {[{ n: "12", a: -90 }, { n: "3", a: 0 }, { n: "6", a: 90 }, { n: "9", a: 180 }].map(({ n, a }) => {
              const rad = (a * Math.PI) / 180;
              const nx = cx + Math.cos(rad) * (R - 66);
              const ny = cy + Math.sin(rad) * (R - 66);
              return (
                <text key={n} x={nx} y={ny + 10} textAnchor="middle" fontSize={30} fontWeight={800} fill={c.inkPrimary} opacity={0.86}>{n}</text>
              );
            })}
            {trailD && <path d={trailD} fill="none" stroke={c.highlight} strokeWidth={9} strokeLinecap="round" opacity={0.42} />}
            <line x1={cx} y1={cy} x2={handEnd.split(" ")[0]} y2={handEnd.split(" ")[1]} stroke={c.highlight} strokeWidth={16} strokeLinecap="round" opacity={0.32} />
            <line x1={cx} y1={cy} x2={handEnd.split(" ")[0]} y2={handEnd.split(" ")[1]} stroke={c.accent} strokeWidth={6.5} strokeLinecap="round" />
            <polygon points={`${handTip} ${pt(handDeg + 6, R * 0.82)} ${pt(handDeg - 6, R * 0.82)}`} fill={c.accent} />
            <circle cx={cx} cy={cy} r={20} fill={c.inkPrimary} />
            <circle cx={cx} cy={cy} r={11} fill={c.accent} />
            <circle cx={cx} cy={cy} r={4.5} fill={c.bg} />
          </g>
        )}
      </g>
    </svg>
  );
}

export default Preview;
