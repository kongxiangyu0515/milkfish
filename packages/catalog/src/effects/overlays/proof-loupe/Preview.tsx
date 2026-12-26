import React from "react";
import { clamp, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { paramsSchema, type Params } from "./schema";

export function Preview({ locale, timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const viewport = getViewport(aspectRatio);
  const scale = Math.min(viewport.width, viewport.height) / 100;
  const w = viewport.width / scale;
  const h = viewport.height / scale;
  const c = palette.tokens;
  const phase = resolvePhaseProgress(timeMs, durationMs, timing);
  const enter = phase.enterProgress;
  const exit = phase.exitProgress ** 2;
  const input = paramsSchema.safeParse(params);
  const { target, zoom } = input.success ? input.data : { target: [0.5, 0.5] as const, zoom: 1 };
  const vertical = viewport.isPortrait;
  const onRight = target[0] <= 0.5;
  const width = vertical ? 84 : w - 60;
  const height = vertical ? h - 70 : 78;
  const x = vertical || onRight ? 8 : w - width - 8;
  const y = vertical ? 10 : 11;
  const tx = x + target[0] * width;
  const ty = y + target[1] * height;
  const open = easeOutCubic(enter) * (1 - exit);
  const brush = (1 - (1 - clamp(enter / 0.9)) ** 4) * (1 - exit);
  const travel = easeOutCubic(clamp((enter - 0.35) / 0.65)) * (1 - exit);
  const brushX = clamp(tx - x - 11, 1, width - 23);
  const brushY = clamp(ty - y, 3, height - 3);
  const stroke = Array.from({ length: 26 }, (_, i) => {
    const t = i <= 12 ? i / 12 : (25 - i) / 12;
    const rough = Math.sin((i + 7) * 19) * 0.28;
    return (i ? "L" : "M") + (brushX + 22 * t * brush) + " " + (brushY + (i <= 12 ? -1.4 : 2) - t + rough);
  }).join("") + "Z";
  const lx = tx + ((vertical ? w / 2 : onRight ? w - 26 : 26) - tx) * travel;
  const ly = ty + ((vertical ? h - 30 : h / 2) - ty) * travel;

  // Reuse exactly the same geometry for the document and its magnified copy.
  const document = (
    <g transform={`translate(${x} ${y})`}>
      <rect width={width} height={height} rx={3} fill={c.surface} stroke={c.stroke} strokeWidth={0.36} />
      <rect x={4} y={4} width={width - 8} height={8} rx={1.5} fill={c.surfaceAlt} />
      {[6, 9, 12].map(cx => <circle key={cx} cx={cx} cy={8} r={0.8} fill={c.inkMuted} />)}
      <rect x={15} y={6} width={width - 22} height={4} rx={2} fill={c.surface}/>
      <path d="M17 8h6" stroke={c.inkMuted} strokeLinecap="round" strokeWidth={0.7}/>
      {Array.from({ length: 6 }, (_, i) => (
        <g key={i} transform={`translate(5 ${16 + (height - 18) * i / 6})`}>
          <rect width={5} height={5} rx={1} fill={c.accentSoft} />
          <rect x={7} width={(width - 17) * (i % 2 ? 0.58 : 0.74)} height={1.8} rx={0.8} fill={c.inkSecondary} />
          <rect x={7} y={3.5} width={(width - 17) * 0.37} height={1.2} rx={0.6} fill={c.inkMuted} />
          <path d={`M${width - 15} 1l1.5 2 3 -3`} stroke={c.accent} strokeWidth={0.7} fill="none" />
        </g>
      ))}
      {brush > 0 && <path d={stroke} fill={c.highlight} opacity={0.64} />}
    </g>
  );
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" viewBox={viewport.viewBox}
      className={className} fontFamily="Arial, sans-serif" fill={c.inkPrimary}>
      <rect width="100%" height="100%" fill={c.bg} />
      <g transform={`scale(${scale})`}>
        {document}
        {input.success && open > 0 && (
          <g stroke={c.accent} strokeWidth={0.65} fill="none">
            <circle cx={tx} cy={ty} r={5 * open} />
            <line x1={tx} y1={ty} x2={lx} y2={ly} strokeWidth={0.42} />
            {travel > 0 && (
              <g transform={`translate(${lx} ${ly}) scale(${travel})`}>
                <circle r={18} fill={c.bg} />
                <g clipPath="circle(18px at 0px 0px)" stroke="none">
                  <g transform={`scale(${zoom}) translate(${-tx} ${-ty})`}>{document}</g>
                </g>
                <circle r={18} />
                <path d="M-13 -6A14 14 0 0 1 4 -14" stroke={c.highlight} opacity={0.14} strokeWidth={2.4} />
              </g>
            )}
          </g>
        )}
        {!input.success && <text x={w / 2} y={h / 2} textAnchor="middle" fontSize={4}>{locale === "en" ? "No target" : "暂无目标"}</text>}
      </g>
    </svg>
  );
}

export default Preview;
