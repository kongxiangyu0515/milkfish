import { SpeakerPanel } from "../../../core/SpeakerPanel";
import React from "react";
import { clamp, easeInCubic, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { fit, em, wrap } from "../type-layout";
import type { Params } from "./schema";

export function Preview({ timeMs, durationMs, timing, aspectRatio, palette, params, transparentBg, className }: EffectPreviewProps<Params>) {
  const viewport = getViewport(aspectRatio);
  const scale = Math.min(viewport.width, viewport.height) / 720;
  const w = viewport.width / scale;
  const h = viewport.height / scale;
  const c = palette.tokens;
  const phase = resolvePhaseProgress(timeMs, durationMs, timing);
  const enter = phase.enterProgress;
  const exit = easeInCubic(phase.exitProgress);
  const { quote, author, sourceLabel, accentBar } = params;
  if (transparentBg && aspectRatio === "9:16")
    return <SpeakerPanel palette={palette} enter={enter} exit={phase.exitProgress} heading={sourceLabel}
      note={author} content={{ mode: "quote", text: quote, accent: accentBar }} />;
  const width = Math.min(w * 0.86, 1080);
  const inner = width - 100;
  const lines = wrap(quote, inner / (viewport.isLandscape ? 58 : 46));
  const step = Math.min((h * 0.86 - 264) / lines.length, viewport.isLandscape ? 78 : 68);
  const footer = 130 + lines.length * step;
  const height = footer + 134;
  const rise = easeOutCubic(enter);
  const divider = easeOutCubic(clamp((enter - 0.6) / 0.4)) * (1 - exit);
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewport.viewBox} width="100%" height="100%"
      className={className} fontFamily="Arial, sans-serif" fill={c.inkPrimary}>
      <rect width="100%" height="100%" fill={c.bg} />
      <g transform={`scale(${scale})`}>
        <g transform={`translate(${(w - width) / 2} ${(h - height) / 2 + 28 * (1 - rise + exit)})`}
          opacity={rise * (1 - exit)}>
          <rect width={width} height={height} rx={32} stroke={c.stroke} strokeWidth={2} fill={c.surface} />
          <g transform="translate(50 0)">
            <text y={150} fontFamily="Georgia, serif" fontSize={162} fontWeight={700} fill={c.accent}>“</text>
            <path d={`M${inner - 60} 50h60m-12 -8v16`} stroke={c.inkMuted} strokeWidth={2} />
            {lines.map((line, i) => {
              const start = 0.1 + 0.35 * i / Math.max(1, lines.length - 1);
              const reveal = easeOutCubic(clamp((enter - start) / 0.46));
              return (
                <svg key={i} y={110 + i * step} width={inner} height={step} overflow="hidden">
                  <text y={step * (1.75 - reveal)} fontSize={fit(line, inner, step * 0.75)} fontWeight={700}>{line}</text>
                </svg>
              );
            })}
            <rect y={footer} width={inner * divider} height={accentBar ? 5 : 2} fill={accentBar ? c.accent : c.stroke} />
            <g opacity={clamp((enter - 0.75) * 4)}>
              <text y={footer + 54} fontWeight={700} fontSize={fit(author, inner, 32)}>{author}</text>
              <text y={footer + 91} fill={c.inkSecondary} fontSize={fit(sourceLabel, inner, 23)}>{sourceLabel}</text>
            </g>
          </g>
        </g>
      </g>
    </svg>
  );
}

export default Preview;
