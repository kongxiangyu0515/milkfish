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
  const { label, targetX, targetY, curve } = parsed.success ? parsed.data : defaultParams;

  const ox = w * (isPortrait ? 0.24 : 0.18);
  const oy = h * (isPortrait ? 0.8 : 0.78);
  const tx = (w * targetX) / 100;
  const ty = (h * targetY) / 100;
  const cardW = clamp(label.length * 15 + 92, 196, 360);
  const cardH = 66;
  const dx0 = tx - ox;
  const dy0 = ty - oy;
  const len0 = Math.max(1, Math.hypot(dx0, dy0));
  const ctrl0x = (ox + tx) / 2 + (-dy0 / len0) * curve * 1.6;
  const ctrl0y = (oy + ty) / 2 + (dx0 / len0) * curve * 1.6;
  const ux = (ctrl0x - tx) / Math.max(1, Math.hypot(ctrl0x - tx, ctrl0y - ty));
  const uy = (ctrl0y - ty) / Math.max(1, Math.hypot(ctrl0x - tx, ctrl0y - ty));
  const edge = 1 / Math.max(Math.abs(ux) / (cardW / 2 + 18), Math.abs(uy) / (cardH / 2 + 16));
  const ex = tx + ux * edge;
  const ey = ty + uy * edge;
  const dx1 = ex - ox;
  const dy1 = ey - oy;
  const len1 = Math.max(1, Math.hypot(dx1, dy1));
  const ctrlX = (ox + ex) / 2 + (-dy1 / len1) * curve * 1.6;
  const ctrlY = (oy + ey) / 2 + (dx1 / len1) * curve * 1.6;
  const arrowAngle = (Math.atan2(ey - ctrlY, ex - ctrlX) * 180) / Math.PI;
  const arcPath = `M${ox} ${oy} Q${ctrlX} ${ctrlY} ${ex} ${ey}`;
  const quad = (t: number) => ({
    x: (1 - t) ** 2 * ox + 2 * (1 - t) * t * ctrlX + t * t * ex,
    y: (1 - t) ** 2 * oy + 2 * (1 - t) * t * ctrlY + t * t * ey,
  });
  const outK = exit * exit;
  const drawK = easeOutCubic(clamp(enter / 0.8)) * (1 - outK);
  const enterK = Number(easeOutCubic(clamp(enter / 0.75)).toFixed(5));
  const headPop = clamp(easeOutBack(clamp((drawK - 0.76) / 0.24)), 0, 1.12);
  const cardOp = clamp(enter * 3) * (1 - outK);
  const cardPop = 0.86 + 0.14 * clamp(easeOutBack(clamp((enter - 0.06) / 0.72)), 0, 1.1);
  const originPop = clamp(easeOutBack(clamp(enter / 0.55)), 0, 1.08) * (1 - outK);
  const pulse = 0.5 + 0.5 * Math.sin(hold * Math.PI * 6);
  const beadK = Number((clamp((enter - 0.35) / 0.45) * (1 - clamp(exit * 2))).toFixed(4));
  const beadT = 0.06 + 0.88 * (0.5 - 0.5 * Math.cos(hold * Math.PI * 2));
  const bead = quad(beadT);
  const haloK = cardOp * (0.35 + 0.25 * pulse);

  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" viewBox={viewBox} className={className}
      fontFamily="Arial, sans-serif" fill={c.inkPrimary}>
      <rect width="100%" height="100%" fill={c.bg} />
      <g transform={`scale(${scale})`}>
        {Array.from({ length: 9 }, (_, i) => (
          <circle key={i} cx={w * (0.12 + (i % 5) * 0.19)} cy={h * (0.16 + Math.floor(i / 5) * 0.68)} r={3} fill={c.stroke} opacity={0.22} />
        ))}
        <circle cx={tx} cy={ty} r={cardW * 0.62} fill={c.accentSoft} opacity={0.3 * cardOp} />
        {cardOp > 0.001 && (
          <g opacity={cardOp} transform={`translate(${tx} ${ty}) scale(${cardPop}) translate(${-tx} ${-ty})`}>
            <rect x={tx - cardW / 2 + 7} y={ty - cardH / 2 + 9} width={cardW} height={cardH} rx={18} fill={c.surfaceAlt} />
            <rect x={tx - cardW / 2 - 10} y={ty - cardH / 2 - 10} width={cardW + 20} height={cardH + 20} rx={26} fill="none" stroke={c.accent} strokeWidth={2.4} opacity={haloK} />
            <rect x={tx - cardW / 2} y={ty - cardH / 2} width={cardW} height={cardH} rx={18} fill={c.surface} stroke={c.accent} strokeWidth={2.6} />
            <circle cx={tx - cardW / 2 + 34} cy={ty} r={11} fill={c.accent} />
            <path d={`M${tx - cardW / 2 + 34} ${ty - 5} v10 M${tx - cardW / 2 + 29} ${ty} h10`} stroke={c.bg} strokeWidth={2.6} strokeLinecap="round" />
            <text x={tx + 18} y={ty + 9} textAnchor="middle" fontSize={Math.min(28, (cardW - 92) / Math.max(label.length * 0.6, 2))} fontWeight={800} letterSpacing={0.4} fill={c.inkPrimary}>{label}</text>
          </g>
        )}
        {originPop > 0.001 && (
          <g opacity={clamp(originPop * 1.2)} transform={`translate(${ox} ${oy}) scale(${Math.max(0, originPop)})`}>
            <circle r={42 + 14 * pulse} fill="none" stroke={c.accent} strokeWidth={2.2} opacity={0.32 + 0.25 * pulse} />
            <circle cx={5} cy={7} r={38} fill={c.surfaceAlt} />
            <circle r={38} fill={c.surface} stroke={c.inkPrimary} strokeWidth={2.6} />
            <circle cx={0} cy={-8} r={13} fill={c.accent} />
            <path d="M-25 30 q0 -24 25 -24 q25 0 25 24Z" fill={c.accent} />
            <circle cx={24} cy={-22} r={9} fill={c.danger} />
            <circle cx={24} cy={-22} r={3.5} fill={c.bg} />
          </g>
        )}
        {drawK > 0.002 && (
          <g>
            <path d={arcPath} fill="none" stroke={c.inkPrimary} strokeWidth={11} strokeLinecap="round" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - drawK} opacity={0.88} />
            <path d={arcPath} fill="none" stroke={c.accent} strokeWidth={5.5} strokeLinecap="round" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - drawK} />
            <path d={arcPath} fill="none" stroke={c.highlight} strokeWidth={2} strokeLinecap="round" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - drawK} opacity={0.8} />
            {headPop > 0.001 && (
              <g transform={`translate(${ex} ${ey}) rotate(${arrowAngle}) scale(${headPop})`}>
                <polygon points="4,0 -32,-17 -23,0 -32,17" fill={c.accent} stroke={c.inkPrimary} strokeWidth={2.4} strokeLinejoin="round" />
                <path d="M-2 0 H-20" stroke={c.highlight} strokeWidth={2.5} strokeLinecap="round" opacity={0.75} />
              </g>
            )}
            {beadK > 0.001 && (
              <g opacity={beadK}>
                <circle cx={bead.x} cy={bead.y} r={12 + 5 * pulse} fill={c.highlight} opacity={0.35} />
                <circle cx={bead.x} cy={bead.y} r={7.5} fill={c.bg} stroke={c.accent} strokeWidth={3.2} />
              </g>
            )}
          </g>
        )}
        <g opacity={clamp(enter * 2.5) * (1 - outK)}>
          <line x1={ox - 72} y1={oy + 58} x2={ox - 72 + 144 * enterK} y2={oy + 58} stroke={c.stroke} strokeWidth={2} opacity={0.5} />
          <rect x={ox - 44} y={oy + 70} width={88 * enterK} height={8} rx={4} fill={c.inkMuted} opacity={0.4} />
        </g>
      </g>
    </svg>
  );
}

export default Preview;
