import React from "react";
import { clamp, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { paramsSchema, type Params } from "./schema";

// Budget one em per code point so export and live preview share the same layout.
function fitted(text: string, size: number, space: number) {
  return Math.min(size, space / Array.from(text).length);
}

export function Preview({ locale, timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const { width, height, viewBox, isPortrait: tall, isLandscape: wide } = getViewport(aspectRatio);
  const scale = Math.min(width,height)/1000;
  const w = width/scale, h = height/scale;
  const c = palette.tokens;
  const { enterProgress: enter, holdProgress: hold, exitProgress: exit } =
    resolvePhaseProgress(timeMs,durationMs,timing);
  const parsed = paramsSchema.safeParse(params);
  if (!parsed.success) return <svg viewBox={viewBox} className={className}>
    <rect width={width} height={height} fill={c.bg}/>
    <text x={width/2} y={height/2} textAnchor="middle" fontSize={32} fill={c.inkPrimary}>No data</text>
  </svg>;
  const { title, tiers, prices, features, included, recommended } = parsed.data;
  const cw = tall ? w*.88 : w*.29, ch = tall ? h*.235 : 700;
  const center = tall ? cw*.25 : cw/2;
  const pulse = Math.sin(Math.PI*clamp(hold*4));
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} textAnchor="middle" fill={c.inkPrimary}>
      <rect width={width} height={height} fill={c.bg}/>
      <g transform={`scale(${scale})`} opacity={1-exit**2}>
        <text x={w/2} y={h*.105} fontSize={48} opacity={easeOutCubic(enter)}>{title}</text>
        {tiers.map((tier,i) => {
          const p = easeOutCubic(clamp((enter-i*.2)/.6));
          const x = tall ? w*.06 : w*(.045+.31*i);
          const y = (tall ? h*(.16+.27*i) : 200)+32*(1-p);
          const selected = recommended === i+1;
          const price = prices[i]!;
          const budget = tall ? cw*.43 : cw*.86;
          const color = selected ? c.accent : c.inkPrimary;
          return <g key={tier} opacity={p} transform={`translate(${x} ${y})`}>
            <rect width={cw} height={ch} rx={26} fill={c.surface}
              stroke={selected ? c.accent : c.stroke} strokeWidth={selected ? 6 : 2}/>
            {selected && <g>
              <rect x={center-74} y={-24} width={148} height={48} rx={24} fill={c.accentSoft} stroke={c.accent} strokeWidth={2}/>
              <text x={center} y={9} fontSize={26} fill={c.accent}>{locale === "en" ? "Pick" : "推荐"}</text>
            </g>}
            <text x={center} y={ch*(tall ? .34 : .16)} fontSize={fitted(tier,wide ? 42 : 36,budget)}>{tier}</text>
            <rect x={center-budget/2} y={ch*(tall ? .47 : .235)} width={budget} height={ch*(tall ? .32 : .19)}
              rx={18} fill={selected ? c.accentSoft : c.surfaceAlt}/>
            <text x={center} y={ch*(tall ? .63 : .33)} dominantBaseline="central" fill={color}
              fontSize={selected ? fitted(price,84,budget-24)*(.86+.14*pulse) : fitted(price,60,budget-24)}>{price}</text>
            <path d={tall ? `M${cw/2} 54V${ch-54}` : `M24 ${ch*.5}H${cw-24}`} stroke={c.stroke} strokeWidth={2}/>
            {features.map((feature,j) => {
              const enabled = included[i]![j] === "1";
              const row = ch*(tall ? .26+.24*j : .61+.135*j);
              return <g key={feature} dominantBaseline="central">
                <text x={cw*(tall ? .58 : .14)} y={row} fontSize={34}
                  fill={enabled ? c.success : c.inkMuted}>{enabled ? "✓" : "—"}</text>
                <text x={cw*(tall ? .65 : .26)} y={row} textAnchor="start" fill={enabled ? c.inkPrimary : c.inkMuted}
                  fontSize={fitted(feature,wide || tall ? 32 : 26,cw*(tall ? .31 : .68))}>{feature}</text>
              </g>;
            })}
          </g>;
        })}
      </g>
    </svg>
  );
}

export default Preview;
