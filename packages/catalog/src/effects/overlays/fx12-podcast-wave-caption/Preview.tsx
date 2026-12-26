import React from "react";
import { clamp, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { fit } from "../../../core/type-layout";
import { paramsSchema, type Params } from "./schema";

const WAVES = 9;

export function Preview({ timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const { width, height, viewBox } = getViewport(aspectRatio);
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
  const { speaker, line, progress } = parsed.data;
  const barW = Math.min(w * .94, 1180);
  const barH = Math.min(h * .2, 190);
  const bx = (w - barW) / 2;
  const by = h * .75;
  const rise = easeOutCubic(clamp(enter * 1.4));
  const chipW = Math.min(barW * .2, 210);
  const chipH = barH * .3;
  const wavesW = barW * .17;
  const leftWaveX = bx + chipW + 56;
  const rightWaveX = bx + barW - wavesW - 34;
  const textX = bx + barW * .52;
  const textW = rightWaveX - (leftWaveX + wavesW) - 40;
  const chars = Array.from(line);
  const typed = Math.floor(chars.length * clamp((hold - .08) / .45));
  const sink = exit * barH * .5;
  const wave = (i: number, side: number) => .26 + .74 * Math.abs(Math.sin(hold * Math.PI * 4 + i * .62 + side * 1.7));
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} textAnchor="middle" fill={c.inkPrimary}>
      <rect width={width} height={height} fill={c.bg}/>
      <g transform={`scale(${scale})`} opacity={1 - exit ** 2}>
        <g transform={"translate(" + (w - barW) / 2 + " " + (by + (1 - rise) * barH * .8 + sink) + ")"}>
          <rect width={barW} height={barH} rx={barH * .22} fill={c.surface} stroke={c.stroke} strokeWidth={2.5}/>
          <rect x={22} y={barH * .2} width={chipW} height={chipH} rx={chipH / 2} fill={c.accent}/>
          <text x={22 + chipW / 2} y={barH * .2 + chipH * .64} fontSize={Math.min(26, chipW / 6)}
            fill={c.bg} fontWeight={800}>{speaker}</text>
          {[0, 1].map(side => Array.from({ length: WAVES }, (_, i) => {
            const amp = wave(i, side);
            const x = (side === 0 ? leftWaveX : rightWaveX) + (wavesW / WAVES) * i;
            const full = barH * .46;
            return <rect key={side + "-" + i} x={x} y={barH * .48 - full * amp / 2} width={wavesW / WAVES * .5}
              height={full * amp} rx={wavesW / WAVES * .25} fill={side === 0 ? c.accent : c.accentAlt}
              opacity={side === 0 ? .85 : .6}/>;
          }))}
          <text x={textX} y={barH * .56} fontSize={fit(line, textW, 34)} textAnchor="middle" fill={c.inkPrimary}>
            {chars.slice(0, typed).join("")}
          </text>
          <rect x={24} y={barH - 14} width={barW - 48} height={6} rx={3} fill={c.surfaceAlt}/>
          <rect x={24} y={barH - 14} width={(barW - 48) * clamp(progress / 100) * rise} height={6} rx={3} fill={c.accent}/>
          <circle cx={24 + (barW - 48) * clamp(progress / 100) * rise} cy={barH - 11} r={7} fill={c.highlight}/>
        </g>
      </g>
    </svg>
  );
}

export default Preview;