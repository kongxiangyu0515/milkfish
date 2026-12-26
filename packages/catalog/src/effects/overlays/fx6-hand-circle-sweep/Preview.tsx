import React from "react";
import { clamp, easeOutBack, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { paramsSchema, defaultParams, type Params } from "./schema";

export function Preview({ timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const { width, height, viewBox, isPortrait } = getViewport(aspectRatio);
  const scale = Math.min(width, height) / 1000;
  const w = width / scale;
  const h = height / scale;
  const c = palette.tokens;
  const phase = resolvePhaseProgress(timeMs, durationMs, timing);
  const enter = phase.enterProgress;
  const hold = phase.holdProgress;
  const exit = phase.exitProgress;
  const parsed = paramsSchema.safeParse(params);
  const { keyword, thickness } = parsed.success ? parsed.data : defaultParams;

  const cx = w / 2;
  const cy = h * (isPortrait ? 0.5 : 0.52);
  const cardW = Math.min(w - 110, isPortrait ? 860 : 780);
  const cardH = isPortrait ? 420 : 360;
  const cardX = cx - cardW / 2;
  const cardY = cy - cardH / 2;
  const ky = cy - (isPortrait ? 24 : 10);
  const textSize = clamp((cardW - 140) / Math.max(keyword.length * 0.62, 3), 28, 82);
  const rx = clamp(keyword.length * textSize * 0.31 + 58, 142, cardW / 2 - 26);
  const ry = textSize * 0.86 + 44;
  const drawK = easeOutCubic(clamp(enter / 0.9)) * (1 - exit * exit);
  const cardK = easeOutCubic(clamp(enter / 0.72));
  const outK = exit * exit;
  const cardOp = clamp(enter * 3) * (1 - outK);
  const cardShift = (1 - cardK) * 42 + outK * 30;
  const wobble = Math.sin(hold * Math.PI * 4) * 1.1 * (1 - outK);
  const tickK = clamp((drawK - 0.78) / 0.18) * (1 - outK);
  const points = 76;
  const startAngle = -2.42;
  const totalAngle = Math.PI * 2 * 1.09;
  const pathPts: string[] = [];
  for (let i = 0; i < points; i += 1) {
    const a = startAngle + (totalAngle * i) / (points - 1);
    const wob = 1 + 0.038 * Math.sin(i * 0.73 + 0.4) + 0.018 * Math.sin(i * 0.31);
    const px = cx + Math.cos(a) * rx * wob;
    const py = ky + Math.sin(a) * ry * wob;
    pathPts.push(`${i === 0 ? "M" : "L"}${px.toFixed(1)} ${py.toFixed(1)}`);
  }
  const circlePath = pathPts.join(" ");
  const tipA = startAngle + totalAngle * clamp(drawK);
  const tipX = cx + Math.cos(tipA) * rx;
  const tipY = ky + Math.sin(tipA) * ry;
  const tipRot = (Math.atan2(Math.cos(tipA) * ry, -Math.sin(tipA) * rx) * 180) / Math.PI + 90;
  const nibPop = clamp(easeOutBack(clamp(drawK / 0.25))) * (drawK > 0.002 ? 1 : 0);
  const textOp = clamp(enter * 2.8) * (1 - outK);
  const cyText = ky + textSize * 0.24;
  const wobbleTransform = `rotate(${wobble} ${cx} ${ky})`;

  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" viewBox={viewBox} className={className}
      fontFamily="Arial, sans-serif" fill={c.inkPrimary}>
      <rect width="100%" height="100%" fill={c.bg} />
      <g transform={`scale(${scale})`}>
        <g opacity={cardOp} transform={`translate(0 ${cardShift})`}>
          <rect x={cardX + 10} y={cardY + 13} width={cardW} height={cardH} rx={26} fill={c.surfaceAlt} />
          <rect x={cardX} y={cardY} width={cardW} height={cardH} rx={26} fill={c.surface} stroke={c.stroke} strokeWidth={1.8} />
          <rect x={cardX + 22} y={cardY + 22} width={cardW - 44} height={cardH - 44} rx={18} fill="none" stroke={c.stroke} strokeWidth={1} opacity={0.45} />
          <g transform={`translate(${cardX + 44} ${cardY + 42})`}>
            <rect width={84} height={26} rx={13} fill={c.accent} />
            <text x={42} y={18} textAnchor="middle" fontSize={13} fontWeight={800} letterSpacing={1.4} fill={c.bg}>CALLOUT</text>
            <rect x={98} y={8} width={128} height={10} rx={5} fill={c.inkMuted} opacity={0.42} />
          </g>
          <circle cx={cardX + cardW - 52} cy={cardY + 54} r={11} fill={c.danger} opacity={0.85} />
          <text x={cx} y={cyText} textAnchor="middle" fontSize={textSize} fontWeight={800} letterSpacing={0.6} fill={c.inkPrimary} opacity={textOp}>{keyword}</text>
          <g opacity={textOp * 0.9}>
            <rect x={cx - 120} y={ky + ry + 38} width={240} height={11} rx={5.5} fill={c.inkSecondary} opacity={0.55} />
            <rect x={cx - 78} y={ky + ry + 60} width={156} height={9} rx={4.5} fill={c.inkMuted} opacity={0.42} />
          </g>
          <g transform={`translate(${cardX + cardW - 46} ${cardY + cardH - 46})`} opacity={textOp * 0.8}>
            <line x1={0} y1={-20} x2={0} y2={0} stroke={c.accent} strokeWidth={2.5} />
            <line x1={-20} y1={0} x2={0} y2={0} stroke={c.accent} strokeWidth={2.5} />
          </g>
        </g>
        {drawK > 0.002 && (
          <g transform={wobbleTransform}>
            <path d={circlePath} fill="none" stroke={c.danger} strokeWidth={thickness * 1.7} strokeLinecap="round" strokeLinejoin="round"
              pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - drawK} />
            <path d={circlePath} fill="none" stroke={c.danger} strokeWidth={thickness * 0.55} strokeLinecap="round" strokeLinejoin="round"
              pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - drawK} opacity={0.5} />
            {tickK > 0.001 && (
              <g opacity={tickK}>
                <line x1={cx + rx + 20} y1={ky - ry - 8} x2={cx + rx + 44} y2={ky - ry - 26} stroke={c.accent} strokeWidth={5} strokeLinecap="round" />
                <line x1={cx + rx + 30} y1={ky - ry + 26} x2={cx + rx + 58} y2={ky - ry + 22} stroke={c.accent} strokeWidth={4} strokeLinecap="round" />
                <line x1={cx - rx - 22} y1={ky + ry + 4} x2={cx - rx - 48} y2={ky + ry + 18} stroke={c.accent} strokeWidth={4} strokeLinecap="round" />
              </g>
            )}
          </g>
        )}
        {nibPop > 0.001 && (
          <g transform={`translate(${tipX} ${tipY}) rotate(${tipRot}) scale(${nibPop})`} opacity={clamp(drawK * 6) * (1 - outK)}>
            <path d="M0 -30 L10 2 L0 16 L-10 2Z" fill={c.inkPrimary} stroke={c.bg} strokeWidth={2.4} strokeLinejoin="round" />
            <path d="M0 6 L5 2 L0 -6 L-5 2Z" fill={c.danger} />
            <circle cx={0} cy={-20} r={3} fill={c.bg} opacity={0.65} />
          </g>
        )}
      </g>
    </svg>
  );
}

export default Preview;
