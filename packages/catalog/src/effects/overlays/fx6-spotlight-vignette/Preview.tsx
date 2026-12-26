import React, { useId } from "react";
import { clamp, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { paramsSchema, defaultParams, type Params } from "./schema";

export function Preview({ timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const rawId = useId();
  const uid = "fx6spv" + rawId.replace(/[^a-zA-Z0-9]/g, "");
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
  const p = parsed.success ? parsed.data : defaultParams;
  const rnd = (n: number) => {
    const v = Math.sin(n * 73.1 + 21.3) * 43758.5453;
    return v - Math.floor(v);
  };

  const margin = 44;
  const heroCx = w / 2;
  const heroCy = h * (isPortrait ? 0.46 : 0.48);
  const heroR = Math.min(w, h) * 0.19;
  const fx = (w * p.focusX) / 100;
  const fy = (h * p.focusY) / 100;
  const enterK = easeOutCubic(clamp(enter / 0.82));
  const outK = exit * exit;
  const sceneOp = clamp(enter * 3.2) * (1 - outK);
  const openK = enterK * (1 - outK);
  const baseR = p.radius * 10;
  const spotR = Math.max(0, baseR * (0.14 + 0.86 * openK) * (1 + 0.035 * Math.sin(hold * Math.PI * 4)));
  const vignetteOp = p.dim * clamp((enter - 0.12) / 0.5) * (1 - clamp(exit * 1.4));
  const ringK = clamp(enter * 2.4) * (1 - clamp(exit * 1.5));
  const dashR = spotR;
  const hole = spotR > 0.5
    ? `M${fx + dashR} ${fy} A${dashR} ${dashR} 0 1 0 ${fx - dashR} ${fy} A${dashR} ${dashR} 0 1 0 ${fx + dashR} ${fy} Z`
    : "";
  const ringRot = hold * 40;
  const gaugeC = 2 * Math.PI * heroR;

  function sideCard(x: number, y: number, cw: number, ch: number, variant: number) {
    return (
      <g>
        <rect x={x} y={y} width={cw} height={ch} rx={20} fill={c.surface} stroke={c.stroke} strokeWidth={1.6} />
        <rect x={x + 22} y={y + 22} width={86} height={12} rx={6} fill={c.accent} opacity={0.82} />
        <rect x={x + 22} y={y + 46} width={cw * 0.52} height={18} rx={7} fill={c.inkPrimary} opacity={0.82} />
        <rect x={x + 22} y={y + 72} width={cw * 0.34} height={10} rx={5} fill={c.inkMuted} opacity={0.48} />
        {variant === 0
          ? [0, 1, 2, 3, 4].map(i => (
            <rect key={i} x={x + 24 + i * ((cw - 48) / 5)} y={y + ch - 26 - [34, 58, 44, 74, 52][i]!}
              width={(cw - 48) / 5 - 14} height={[34, 58, 44, 74, 52][i]!} rx={7} fill={i === 3 ? c.accent : c.accentSoft} />
          ))
          : [0, 1, 2, 3].map(i => (
            <g key={i} transform={`translate(${x + 24} ${y + ch - 104 + i * 24})`}>
              <circle cx={8} cy={0} r={6} fill={i === 0 ? c.accent : c.stroke} opacity={0.85} />
              <rect x={24} y={-5} width={cw * (0.56 - i * 0.09)} height={10} rx={5} fill={c.inkSecondary} opacity={0.5} />
              <rect x={cw - 62} y={-5} width={38} height={10} rx={5} fill={i === 0 ? c.accent : c.accentSoft} opacity={0.85} />
            </g>
          ))}
      </g>
    );
  }

  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" viewBox={viewBox} className={className}
      fontFamily="Arial, sans-serif" fill={c.inkPrimary}>
      <rect width="100%" height="100%" fill={c.bg} />
      <defs>
        <radialGradient id={`${uid}-glow`} cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor={c.highlight} stopOpacity="0.38" />
          <stop offset="0.55" stopColor={c.accent} stopOpacity="0.16" />
          <stop offset="1" stopColor={c.accent} stopOpacity="0" />
        </radialGradient>
      </defs>
      <g transform={`scale(${scale})`}>
        <g opacity={sceneOp}>
          <rect x={0} y={0} width={w} height={h} fill={c.bg} />
          <rect x={0} y={0} width={w} height={74} fill={c.surface} />
          <rect x={margin} y={25} width={96} height={26} rx={13} fill={c.accent} />
          <rect x={margin + 114} y={30} width={142} height={14} rx={7} fill={c.inkSecondary} opacity={0.45} />
          {[0, 1, 2, 3].map(i => (
            <circle key={i} cx={w - margin - 14 - i * 30} cy={37} r={8} fill={i === 0 ? c.accent : c.surfaceAlt} stroke={c.stroke} strokeWidth={1} />
          ))}
          <line x1={0} y1={74} x2={w} y2={74} stroke={c.stroke} strokeWidth={1.2} opacity={0.45} />
          <rect x={margin} y={98} width={w - margin * 2} height={h - margin - 112} rx={26} fill={c.surfaceAlt} opacity={0.5} />
          {isPortrait ? (
            <>
              {sideCard(margin + 26, 122, w - margin * 2 - 52, h * 0.17, 0)}
              {sideCard(margin + 26, heroCy + heroR + 96, w - margin * 2 - 52, h * 0.17, 1)}
            </>
          ) : (
            <>
              {sideCard(margin + 26, heroCy - 176, w * 0.235, 352, 0)}
              {sideCard(w - margin - 26 - w * 0.235, heroCy - 176, w * 0.235, 352, 1)}
            </>
          )}
          <circle cx={heroCx} cy={heroCy} r={heroR + 22} fill={c.surface} stroke={c.stroke} strokeWidth={1.6} />
          <circle cx={heroCx} cy={heroCy} r={heroR} fill="none" stroke={c.surfaceAlt} strokeWidth={26} />
          <circle cx={heroCx} cy={heroCy} r={heroR} fill="none" stroke={c.accent} strokeWidth={26} strokeLinecap="round"
            strokeDasharray={`${gaugeC * 0.74} ${gaugeC}`} transform={`rotate(-90 ${heroCx} ${heroCy})`} />
          <circle cx={heroCx} cy={heroCy} r={heroR - 30} fill={c.bg} stroke={c.highlight} strokeWidth={1.6} opacity={0.9} />
          <text x={heroCx} y={heroCy + heroR * 0.11} textAnchor="middle" fontSize={heroR * 0.38} fontWeight={800} fill={c.inkPrimary}>87.4</text>
          <text x={heroCx + heroR * 0.46} y={heroCy + heroR * 0.03} textAnchor="start" fontSize={heroR * 0.16} fontWeight={700} fill={c.accent}>%</text>
          <rect x={heroCx - heroR * 0.32} y={heroCy + heroR * 0.28} width={heroR * 0.64} height={10} rx={5} fill={c.inkMuted} opacity={0.5} />
          {[0, 1, 2, 3].map(i => (
            <rect key={i} x={heroCx - 150 + i * 80} y={heroCy + heroR + 70} width={62} height={8} rx={4} fill={i === 1 ? c.accent : c.stroke} opacity={0.6} />
          ))}
          <path d={`M${margin + 60} ${h - margin - 34} h${(w - margin * 2 - 120) * 0.62} M${margin + 60} ${h - margin - 22} h${(w - margin * 2 - 120) * 0.36}`}
            stroke={c.stroke} strokeWidth={2} opacity={0.5} />
          <circle cx={w - margin - 74} cy={h - margin - 30} r={14} fill={c.accentSoft} stroke={c.stroke} strokeWidth={1.4} />
          <circle cx={w - margin - 40} cy={h - margin - 30} r={14} fill={c.surface} stroke={c.stroke} strokeWidth={1.4} />
        </g>
        {vignetteOp > 0.001 && hole && (
          <path fillRule="evenodd" d={`M0 0H${w}V${h}H0Z${hole}`} fill={c.inkPrimary} opacity={vignetteOp} />
        )}
        {ringK > 0.001 && spotR > 1 && (
          <g>
            <circle cx={fx} cy={fy} r={spotR * 1.55} fill={`url(#${uid}-glow)`} opacity={ringK * 0.9} />
            <circle cx={fx} cy={fy} r={spotR + 4} fill="none" stroke={c.highlight} strokeWidth={2} opacity={ringK * 0.55} />
            <g transform={`rotate(${ringRot} ${fx} ${fy})`}>
              <circle cx={fx} cy={fy} r={spotR} fill="none" stroke={c.accent} strokeWidth={3.6} strokeDasharray="26 16" strokeLinecap="round" opacity={ringK} />
            </g>
            {[0, 90, 180, 270].map(deg => {
              const rad = (deg * Math.PI) / 180;
              const x1 = fx + Math.cos(rad) * (spotR + 18);
              const y1 = fy + Math.sin(rad) * (spotR + 18);
              const x2 = fx + Math.cos(rad) * (spotR + 34);
              const y2 = fy + Math.sin(rad) * (spotR + 34);
              return <line key={deg} x1={x1} y1={y1} x2={x2} y2={y2} stroke={c.highlight} strokeWidth={4} strokeLinecap="round" opacity={ringK * 0.85} />;
            })}
            {Array.from({ length: 9 }, (_, i) => {
              const ang = i * 0.72 + hold * 1.4;
              const rad = spotR * (0.28 + 0.5 * rnd(i + 3));
              const mx = fx + Math.cos(ang) * rad;
              const my = fy + Math.sin(ang) * rad * 0.85;
              const tw = 0.35 + 0.5 * Math.abs(Math.sin(hold * Math.PI * 6 + i));
              return <circle key={i} cx={mx} cy={my} r={1.8 + 2.4 * rnd(i + 11)} fill={i % 2 ? c.highlight : c.accent} opacity={tw * ringK} />;
            })}
            <g transform={`translate(${clamp(fx + spotR * 0.66, 64, w - 110)} ${clamp(fy - spotR * 0.84, 56, h - 60)})`} opacity={ringK}>
              <rect x={-54} y={-18} width={108} height={36} rx={18} fill={c.inkPrimary} />
              <text x={0} y={6} textAnchor="middle" fontSize={14} fontWeight={800} letterSpacing={1.2} fill={c.bg}>SPOTLIGHT</text>
            </g>
          </g>
        )}
      </g>
    </svg>
  );
}

export default Preview;
