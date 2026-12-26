import React from "react";
import { clamp, easeOutCubic, lerp, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { Label } from "../Label";
import { paramsSchema, type Params } from "./schema";

export function Preview({ timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const { width, height, viewBox, isPortrait: tall } = getViewport(aspectRatio);
  const scale = Math.min(width, height) / 1000;
  const w = width / scale, h = height / scale;
  const c = palette.tokens;
  const { enterProgress: enter, holdProgress: hold, exitProgress: exit } =
    resolvePhaseProgress(timeMs, durationMs, timing);
  const parsed = paramsSchema.safeParse(params);
  if (!parsed.success) return <svg viewBox={viewBox} className={className}>
    <rect width={width} height={height} fill={c.bg}/>
    <text x={width / 2} y={height / 2} textAnchor="middle" fontSize={32} fill={c.inkPrimary}>No data</text>
  </svg>;
  const { title, center, related } = parsed.data;
  const n = related.length;
  const cx = w / 2;
  const cy = tall ? h * .5 : h * .55;
  const base = Math.min(w * .3, h * .3);
  const hub = Math.min(w * .16, h * .17);
  const opened = easeOutCubic(clamp(enter * 1.3));
  const spots = related.map((_, i) => {
    const angle = -Math.PI / 2 + (i * Math.PI * 2) / n + (i % 2 ? .2 : -.08);
    const reach = base * (i % 2 ? 1.5 : 1.28) * opened;
    return { x: cx + Math.cos(angle) * reach, y: cy + Math.sin(angle) * reach };
  });
  const dash = -hold * 140;
  const ring = (k: number) => clamp(hold * 1.5 - k * .18);
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} textAnchor="middle" fill={c.inkPrimary}>
      <rect width={width} height={height} fill={c.bg}/>
      <g transform={`scale(${scale})`} opacity={easeOutCubic(enter) * (1 - exit ** 2)}>
        <rect x={w * .05} y={h * .06} width={w * .9} height={h * .88} rx={30} fill={c.surface} stroke={c.stroke}/>
        <Label x={cx} y={h * .13} width={w * .7} size={36}>{title}</Label>
        {related.map((name, i) => {
          const spot = spots[i]!;
          const arrive = easeOutCubic(clamp(hold * 2 - i * .14));
          const lit = clamp((hold * 2 - i * .14 - .5) * 4);
          const pulse = clamp(hold * 2 - i * .14);
          return <g key={name}>
            <line x1={cx} y1={cy} x2={spot.x} y2={spot.y} stroke={c.stroke} strokeWidth={2.4}
              strokeDasharray="7 9" strokeDashoffset={dash}/>
            <line x1={cx} y1={cy} x2={lerp(cx, spot.x, arrive)} y2={lerp(cy, spot.y, arrive)}
              stroke={c.accent} strokeWidth={3} opacity={.55}/>
            <circle cx={spot.x} cy={spot.y} r={Math.min(w * .062, h * .066)}
              fill={lit > .5 ? c.accentSoft : c.surfaceAlt} stroke={lit > .5 ? c.accent : c.stroke} strokeWidth={2.6}/>
            <Label x={spot.x} y={spot.y + Math.min(w * .062, h * .066) + 26}
              width={tall ? w * .3 : w * .18} size={24}>{name}</Label>
            {pulse > 0 && pulse < 1 && <circle cx={lerp(cx, spot.x, easeOutCubic(pulse))} cy={lerp(cy, spot.y, easeOutCubic(pulse))}
              r={9} fill={c.highlight} stroke={c.inkPrimary} strokeWidth={2}/>}
          </g>;
        })}
        {[0, 1, 2].map(k => {
          const step = ring(k);
          return <circle key={k} cx={cx} cy={cy} r={hub * .62 + base * .42 * step} fill="none"
            stroke={c.accent} strokeWidth={2} opacity={.38 * (1 - step)}/>;
        })}
        <circle cx={cx} cy={cy} r={hub * .62} fill={c.accent} stroke={c.highlight} strokeWidth={4}/>
        <Label x={cx} y={cy} width={hub * 1.1} size={26}>{center}</Label>
      </g>
    </svg>
  );
}

export default Preview;