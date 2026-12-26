import { SpeakerPanel } from "../../../core/SpeakerPanel";
import React from "react";
import { resolvePhaseProgress, easeOutCubic, easeInCubic, clamp } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import type { Params } from "./schema";

export function Preview({ timeMs, durationMs, timing, palette, params, aspectRatio, transparentBg, className }: EffectPreviewProps<Params>) {
  const { width: w, height: h, viewBox, isLandscape: wide } = getViewport(aspectRatio);
  const c = palette.tokens;
  const { enterProgress: enter, exitProgress: exit } = resolvePhaseProgress(timeMs, durationMs, timing);
  const { heading, steps, highlightActiveStep } = params;
  if (transparentBg && aspectRatio === "9:16")
    return <SpeakerPanel palette={palette} enter={enter} exit={exit} heading={heading}
      content={{ mode: "steps", steps, active: highlightActiveStep }} />;
  const n = steps.length;
  const gap = wide ? 76 : 66;
  const width = wide ? (w*0.88-gap*(n-1))/n : w*0.78;
  const height = wide ? 240 : (h*0.72-gap*(n-1))/n;
  const slot = enter*(2*n-1);
  const active = Math.floor(slot/2);
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fill={c.inkPrimary} fontWeight={600}>
      <rect width={w} height={h} fill={c.bg} />
      <g opacity={1 - easeInCubic(exit)}>
        <text x={w/2} y={wide ? 186 : h*0.12} textAnchor="middle"
          fontSize={Math.min(48,w*0.86/Math.max(1,heading.length))}>{heading}</text>
        {steps.map((step,i) => {
          const show = easeOutCubic(clamp(slot-2*i));
          const draw = easeOutCubic(clamp(slot-2*i-1));
          const length = (gap-24)*draw;
          const selected = highlightActiveStep && active === i;
          const x = wide ? w*0.06+i*(width+gap) : (w-width)/2;
          const y = wide ? 284 : h*0.18+i*(height+gap);
          return (
            <g key={i} transform={`translate(${x} ${y})`} opacity={show}>
              <rect width={width} height={height} rx={22} fill={c.surface}
                stroke={selected ? c.accent : c.stroke} strokeWidth={selected ? 4 : 2} />
              <g transform={wide ? `translate(${width/2} 82)` : `translate(70 ${height/2})`}>
                <circle r={40} fill={c.accentSoft} />
                <text textAnchor="middle" y={11} fontSize={32}>0{i+1}</text>
              </g>
              <text x={wide ? width/2 : 142} y={wide ? 184 : height/2+11} textAnchor={wide ? "middle" : "start"}
                fontSize={Math.min(34,(width-(wide ? 32 : 168))/step.length)}>{step}</text>
              {i < n-1 && (
                <g transform={wide ? `translate(${width+12} ${height/2})` : `translate(${width/2} ${height+12}) rotate(90)`}
                  opacity={draw} stroke={c.accent} strokeWidth={4} fill="none" strokeLinecap="round">
                  <path d={`M0 0H${length}m-10 -9l10 9 -10 9`} />
                </g>
              )}
            </g>
          );
        })}
      </g>
    </svg>
  );
}

export default Preview;
