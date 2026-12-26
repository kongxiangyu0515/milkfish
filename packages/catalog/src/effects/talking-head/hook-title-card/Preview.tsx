import { HostCaption } from "../../../core/HostCaption";
import React from "react";
import { clamp, easeInCubic, easeOutCubic, resolvePhaseProgress, easeOutBack } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { fit, em } from "../type-layout";
import type { Params } from "./schema";

function splitHeadline(text: string) {
  const [first, ...rest] = text.split(/\r?\n/);
  if (rest.length) return [first!, rest.join(" ")];

  const chars = Array.from(text);
  const midpoint = em(text) / 2;
  const spaced = /\s/.test(text);
  let cut = 0;
  let width = 0;
  let distance = Infinity;
  for (const [index, char] of chars.entries()) {
    if (index && (spaced ? /\s/.test(char) : /[\u3040-\u9fff]/.test(char))
      && Math.abs(width - midpoint) < distance) {
      cut = index;
      distance = Math.abs(width - midpoint);
    }
    width += em(char);
  }
  return cut ? [chars.slice(0, cut).join(""), chars.slice(cut).join("").trimStart()] : [text];
}

export function Preview({ timeMs, durationMs, timing, aspectRatio, palette, params, transparentBg, className }: EffectPreviewProps<Params>) {
  const viewport = getViewport(aspectRatio);
  const scale = Math.min(viewport.width, viewport.height) / 720;
  const w = viewport.width / scale;
  const h = viewport.height / scale;
  const c = palette.tokens;
  const phase = resolvePhaseProgress(timeMs, durationMs, timing);
  const enter = phase.enterProgress;
  const exit = easeInCubic(phase.exitProgress);
  const { headline, kicker, subheadline, align, showGuides } = params;
  if (transparentBg) return <HostCaption palette={palette} className={className} viewBox={viewport.viewBox}
    progress={easeOutCubic(enter) * (1 - exit)} title={headline} detail={subheadline} />;
  const center = align === "center";
  const width = w * 0.76;
  const rows = splitHeadline(headline);
  const size = Math.min(...rows.map(line => fit(line, width, 134)));
  const step = size * 1.22;
  const pill = Math.min(width, 48 + em(kicker) * 20);
  const rule = width * easeOutCubic(clamp((enter - 0.55) / 0.45)) * (1 - exit);
  const bottom = step * rows.length;
  const x = center ? w / 2 : w * 0.12;
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewport.viewBox} width="100%" height="100%"
      className={className} fontFamily="Arial, sans-serif" fill={c.inkPrimary}>
      <rect width="100%" height="100%" fill={c.bg} />
      <g transform={`scale(${scale})`}>
        {showGuides && [1, -1].flatMap(dx => [1, -1].map(dy => (
          <path key={dx + "/" + dy} transform={`translate(${dx > 0 ? w * 0.06 : w * 0.94} ${dy > 0 ? h * 0.06 : h * 0.94}) scale(${dx} ${dy})`}
            d="M0 32V0H32 M44 0h8 M0 44v8" fill="none" stroke={c.inkMuted} strokeWidth={2} />
        )))}
        <g transform={`translate(${x} ${(h - bottom) / 2 - 36 * exit})`} opacity={1 - exit}
          textAnchor={center ? "middle" : "start"}>
          <g transform={`translate(${center ? 0 : pill / 2} -52) scale(${easeOutBack(clamp(enter * 2))})`}>
            <rect x={-pill / 2} y={-22} width={pill} height={44} rx={22} fill={c.accentSoft} />
            <text y={7} textAnchor="middle" fontWeight={700} fontSize={fit(kicker, pill - 32, 20)}>{kicker}</text>
          </g>
          {rows.map((line, i) => {
            const rise = easeOutCubic(clamp((enter - i * 0.18) / 0.66));
            return (
              <svg key={i} x={center ? -width / 2 : 0} y={step * i} width={width} height={step} overflow="hidden">
                <text x={center ? width / 2 : 0} y={size * 0.94 + step * (1 - rise)}
                  fontSize={size} fontWeight={900}>{line}</text>
              </svg>
            );
          })}
          <rect x={center ? -width / 2 : 0} y={bottom + 15} width={rule} height={10} fill={c.accent} />
          {subheadline && <text y={bottom + 82} opacity={clamp((enter - 0.7) / 0.3)}
            fontSize={fit(subheadline, width, 34)} fill={c.inkSecondary}>{subheadline}</text>}
        </g>
      </g>
    </svg>
  );
}

export default Preview;
