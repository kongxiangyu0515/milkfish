import React, { useId } from "react";
import { clamp, easeInOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { Scene } from "../Scene";
import { paramsSchema, defaultParams, type Params } from "./schema";

export function Preview({ timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const rawId = useId();
  const uid = "fx6ptw" + rawId.replace(/[^a-zA-Z0-9]/g, "");
  const { width, height, viewBox } = getViewport(aspectRatio);
  const scale = Math.min(width, height) / 1000;
  const w = width / scale;
  const h = height / scale;
  const c = palette.tokens;
  const phase = resolvePhaseProgress(timeMs, durationMs, timing);
  const enterK = easeInOutCubic(phase.enterProgress);
  const exitK = easeInOutCubic(phase.exitProgress);
  const incoming = phase.enterProgress >= 1;
  const parsed = paramsSchema.safeParse(params);
  const { tilt, fiber } = parsed.success ? parsed.data : defaultParams;

  const tiltPx = Math.tan((tilt * Math.PI) / 180) * h;
  const rollW = w + Math.abs(tiltPx) * 2 + 150;
  const paperStart = -(rollW + Math.abs(tiltPx) + 90);
  const paperEnd = w + Math.abs(tiltPx) + 90;
  const paperX = Number((paperStart * (1 - enterK) + paperEnd * exitK).toFixed(2));
  const paperOn = paperX > paperStart + 0.5 && paperX < paperEnd - 0.5;
  const N = 27;
  const jag = (seed: number, i: number) => Math.sin(i * 1.9 + seed) * 11 + Math.sin(i * 4.3 + seed * 1.7) * 6;
  const leftX: number[] = [];
  const rightX: number[] = [];
  for (let i = 0; i < N; i += 1) {
    const t = i / (N - 1);
    leftX.push(paperX + t * tiltPx + jag(1.3, i));
    rightX.push(paperX + rollW + t * tiltPx + jag(4.7, i));
  }
  const paperPoints = [
    ...leftX.map((x, i) => `${x.toFixed(1)},${((i / (N - 1)) * h).toFixed(1)}`),
    ...rightX.map((x, i) => `${x.toFixed(1)},${(((N - 1 - i) / (N - 1)) * h).toFixed(1)}`),
  ].join(" ");
  const revealPoints = [
    "0,0",
    ...leftX.map((x, i) => `${x.toFixed(1)},${((i / (N - 1)) * h).toFixed(1)}`),
    `0,${h.toFixed(1)}`,
  ].join(" ");
  const leftEdgePath = leftX.map((x, i) => `${i === 0 ? "M" : "L"}${x.toFixed(1)} ${((i / (N - 1)) * h).toFixed(1)}`).join(" ");
  const decklePoints = [
    ...leftX.map((x, i) => `${x.toFixed(1)},${((i / (N - 1)) * h).toFixed(1)}`),
    ...leftX.map((x, i) => `${(x + 30).toFixed(1)},${((i / (N - 1)) * h).toFixed(1)}`).reverse(),
  ].join(" ");
  const showB = phase.exitProgress > 0.0001;
  const showA = phase.rawProgress < 0.9999;

  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" viewBox={viewBox} className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} fill={c.inkPrimary}>
      <rect width="100%" height="100%" fill={c.bg} />
      <defs>
        <clipPath id={`${uid}-reveal`}>
          <polygon points={revealPoints} />
        </clipPath>
      </defs>
      <g transform={`scale(${scale})`}>
        {showA && <Scene w={w} h={h} tokens={c} incoming={incoming && phase.exitProgress > 0} label="SCENE A" />}
        {showB && (
          <g clipPath={`url(#${uid}-reveal)`}>
            <Scene w={w} h={h} tokens={c} incoming label="SCENE B" />
          </g>
        )}
        {showB && (
          <path d={leftEdgePath} fill="none" stroke={c.accent} strokeWidth={3} opacity={0.55} />
        )}
        {paperOn && (
          <g>
            <polygon points={paperPoints} fill={c.surface} />
            <polygon points={decklePoints} fill={c.surfaceAlt} />
            <g opacity={fiber}>
              {Array.from({ length: 13 }, (_, k) => {
                const y = h * ((k + 0.55) / 13);
                const t = y / h;
                const base = paperX + t * tiltPx + jag(1.3, t * (N - 1));
                const len = Math.min(rollW * 0.45, 190 + 240 * Math.abs(Math.sin(k * 2.1 + 0.6)));
                return (
                  <line key={k} x1={base + 46} y1={y} x2={base + 46 + len} y2={y} stroke={c.inkMuted} strokeWidth={1.4}
                    strokeLinecap="round" opacity={0.24} />
                );
              })}
              <g transform={`translate(${paperX + rollW * 0.32} 0)`}>
                <rect x={0} y={h * 0.26} width={rollW * 0.3} height={h * 0.16} rx={12} fill={c.accentSoft} opacity={0.55} />
                <rect x={rollW * 0.03} y={h * 0.31} width={rollW * 0.17} height={18} rx={9} fill={c.accent} opacity={0.55} />
                <rect x={rollW * 0.03} y={h * 0.345} width={rollW * 0.12} height={12} rx={6} fill={c.inkMuted} opacity={0.4} />
                <rect x={0} y={h * 0.52} width={rollW * 0.24} height={12} rx={6} fill={c.inkSecondary} opacity={0.3} />
                <rect x={0} y={h * 0.55} width={rollW * 0.2} height={12} rx={6} fill={c.inkSecondary} opacity={0.24} />
                <rect x={0} y={h * 0.58} width={rollW * 0.15} height={12} rx={6} fill={c.inkSecondary} opacity={0.18} />
              </g>
            </g>
            <polygon points={paperPoints} fill="none" stroke={c.stroke} strokeWidth={2} opacity={0.5} />
            <path d={leftEdgePath} fill="none" stroke={c.accent} strokeWidth={3.4} opacity={0.7} strokeLinejoin="round" />
            <path d={leftEdgePath} fill="none" stroke={c.inkPrimary} strokeWidth={1.1} opacity={0.35} strokeLinejoin="round" />
          </g>
        )}
      </g>
    </svg>
  );
}

export default Preview;
