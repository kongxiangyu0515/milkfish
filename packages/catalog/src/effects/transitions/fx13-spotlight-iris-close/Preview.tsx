import React, { useId } from "react";
import { clamp, easeInOutCubic, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { Scene } from "../Scene";
import { paramsSchema, defaultParams, type Params } from "./schema";

export function Preview({ locale, timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  // useId stays above the early return so the hook order never changes.
  const uid = "s" + useId().replace(/[^a-zA-Z0-9]/g, "");
  const { width, height, viewBox } = getViewport(aspectRatio);
  const scale = Math.min(width, height) / 1000;
  const w = width / scale, h = height / scale;
  const c = palette.tokens;
  const { enterProgress: enter, holdProgress: hold, exitProgress: exit } =
    resolvePhaseProgress(timeMs, durationMs, timing);
  const parsed = paramsSchema.safeParse(params);
  const { anchorX, anchorY } = parsed.success ? parsed.data : defaultParams;

  const x = w * anchorX / 100, y = h * anchorY / 100;
  const rFull = Math.max(Math.hypot(x, y), Math.hypot(w - x, y), Math.hypot(x, h - y), Math.hypot(w - x, h - y)) + 60;
  const rSmall = Math.min(w, h) * .055;
  const r = enter < 1
    ? rFull - (rFull - rSmall) * easeInOutCubic(enter)
    : rSmall + (rFull - rSmall) * easeInOutCubic(exit);
  const vigId = `iris-vignette-${uid}`;
  const glowId = `iris-glow-${uid}`;
  const ring = clamp(Math.sin(Math.PI * clamp(r / rFull)) * 1.4) * clamp((1 - exit) * 2);
  const glowP = clamp(1 - r / (rFull * .8));

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} textAnchor="middle" fill={c.inkPrimary}>
      <defs>
        <radialGradient id={vigId} gradientUnits="userSpaceOnUse" cx={x} cy={y} r={Math.max(1, r)}>
          <stop offset="92%" stopColor={c.bg} stopOpacity={0}/>
          <stop offset="100%" stopColor={c.bg} stopOpacity={.86}/>
        </radialGradient>
        <radialGradient id={glowId} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={c.highlight} stopOpacity={.5}/>
          <stop offset="55%" stopColor={c.accent} stopOpacity={.18}/>
          <stop offset="100%" stopColor={c.accent} stopOpacity={0}/>
        </radialGradient>
      </defs>
      <rect width={width} height={height} fill={c.bg}/>
      <g transform={`scale(${scale})`}>
        <Scene w={w} h={h} tokens={c} incoming={false} label={locale === "en" ? "Previous" : "前一镜"}/>
        <g clipPath={`circle(${r}px at ${x}px ${y}px)`}>
          <Scene w={w} h={h} tokens={c} incoming={exit > 0} label={exit > 0 ? (locale === "en" ? "Next" : "后一镜") : (locale === "en" ? "Previous" : "前一镜")}/>
        </g>
        <rect width={w} height={h} fill={`url(#${vigId})`} opacity={clamp(1 - exit * 1.2)}/>
        <circle cx={x} cy={y} r={r * 1.9} fill={`url(#${glowId})`} opacity={.55 * glowP}/>
        <circle cx={x} cy={y} r={Math.max(1, r)} fill="none" stroke={c.highlight} strokeWidth={5}
          opacity={ring}/>
        <circle cx={x} cy={y} r={Math.max(1, r - 12)} fill="none" stroke={c.accent} strokeWidth={2}
          strokeDasharray="4 14" opacity={ring * .8}
          transform={`rotate(${hold * 180} ${x} ${y})`}/>
        <g transform={`translate(${x} ${y})`} opacity={clamp(1 - r / (rFull * .6)) * .9}>
          <path d={`M-30 0H-8M8 0H30M0 -30V-8M0 8V30`} stroke={c.accent} strokeWidth={3} fill="none"/>
          <circle r={5} fill={c.highlight}/>
        </g>
        <g opacity={clamp(.35 + ring * .6)} fill="none" stroke={c.stroke} strokeWidth={2}>
          <path d={`M${w * .07} ${h * .1}v${h * .07}h${w * .05}`}/>
          <path d={`M${w * .93} ${h * .9}v${-h * .07}h${-w * .05}`}/>
        </g>
        <text x={w / 2} y={h - h * .05} fontSize={20} fill={c.inkMuted} opacity={clamp(1 - r / (rFull * .5)) * .8}
          letterSpacing={5}>{locale === "en" ? "SPOTLIGHT" : "聚 光 收 放"}</text>
      </g>
    </svg>
  );
}

export default Preview;