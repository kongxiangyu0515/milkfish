import React, { useId } from "react";
import { clamp, easeInOutCubic, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { em, fit } from "../../talking-head/type-layout";
import { paramsSchema, defaultParams, type Params } from "./schema";

export function Preview({ locale, timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  // useId stays above the early return so the hook order never changes.
  const uid = "fx11bb" + useId().replace(/[^a-zA-Z0-9]/g, "");
  const { width, height, viewBox } = getViewport(aspectRatio);
  const c = palette.tokens;
  const u = Math.min(width, height);
  const { enterProgress: enter, holdProgress: hold, exitProgress: exit } =
    resolvePhaseProgress(timeMs, durationMs, timing);
  const parsed = paramsSchema.safeParse(params);
  const { title, lines } = parsed.success ? parsed.data : defaultParams;
  const enterK = easeOutCubic(enter) * (1 - exit ** 2);

  const boardX = width * 0.08;
  const boardY = height * 0.1;
  const boardW = width * 0.84;
  const boardH = height * 0.76;
  const fontSize = u * 0.034;
  const startY = boardY + boardH * 0.26;
  const stepY = boardH * 0.17;
  const write = easeInOutCubic(clamp(hold * 1.2 + enter * 0.25));

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} textAnchor="middle" fill={c.inkPrimary}>
      <rect width={width} height={height} fill={c.bg} />
      <defs>
        {lines.map((line, i) => (
          <clipPath key={line} id={`${uid}-l${i}`}>
            <rect x={boardX + boardW * 0.5 - (em(line) * fontSize) / 2 - fontSize * 0.2}
              y={startY + i * stepY - fontSize * 1.4}
              width={(em(line) * fontSize + fontSize * 0.4) * clamp(write * lines.length - i)} height={stepY} />
          </clipPath>
        ))}
      </defs>
      <g opacity={enterK}>
        <rect x={boardX} y={boardY} width={boardW} height={boardH} rx={u * 0.015} fill={c.inkPrimary} stroke={c.stroke} strokeWidth={3} />
        <g opacity={0.18}>
          {[0, 1, 2, 3, 4, 5, 6, 7].map(i => (
            <path key={i} d={`M${boardX + boardW * 0.04 + i * boardW * 0.12} ${boardY + boardH * 0.06}
              q${u * 0.02} ${boardH * 0.28} 0 ${boardH * 0.56} t0 ${boardH * 0.3}`}
              fill="none" stroke={c.bg} strokeWidth={1} />
          ))}
        </g>
        <text x={boardX + boardW / 2} y={boardY + boardH * 0.16} fontSize={fit(title, boardW * 0.7, u * 0.042)} fill={c.bg}>
          {title}
        </text>
        <line x1={boardX + boardW * 0.3} y1={boardY + boardH * 0.2} x2={boardX + boardW * 0.7} y2={boardY + boardH * 0.2}
          stroke={c.bg} strokeWidth={2} strokeDasharray="5 7" opacity={0.6} />
        {lines.map((line, i) => (
          <g key={line} clipPath={`url(#${uid}-l${i})`}>
            <text x={boardX + boardW * 0.5} y={startY + i * stepY} fontSize={fit(line, boardW * 0.72, fontSize)}
              fill={c.bg} fontFamily="'Segoe Print', cursive" fontWeight={400}>{line}</text>
            <line x1={boardX + boardW * 0.16} y1={startY + i * stepY + u * 0.014}
              x2={boardX + boardW * 0.84} y2={startY + i * stepY + u * 0.014}
              stroke={c.bg} strokeWidth={1} strokeDasharray="8 6" opacity={0.35} />
          </g>
        ))}
        {lines.slice(1).map((_, i) => {
          const show = clamp(write * lines.length - i - 1.1);
          return <g key={"arrow-" + i} opacity={show}>
            <line x1={boardX + boardW * 0.5} y1={startY + i * stepY + u * 0.02}
              x2={boardX + boardW * 0.5} y2={startY + (i + 1) * stepY - fontSize * 1.1}
              stroke={c.bg} strokeWidth={2} strokeDasharray="4 5" opacity={0.7} />
            <path d={`M${boardX + boardW * 0.5} ${startY + (i + 1) * stepY - fontSize * 0.85}
              l${-u * 0.008} ${-u * 0.016} l${u * 0.016} 0 Z`} fill={c.bg} opacity={0.8} />
          </g>;
        })}
        <g opacity={clamp(write * 1.6 - 0.4)}>
          <circle cx={boardX + boardW * 0.84} cy={boardY + boardH * 0.84} r={u * 0.035} fill={c.accentSoft} stroke={c.accent} strokeWidth={3} />
          <text x={boardX + boardW * 0.84} y={boardY + boardH * 0.84 + u * 0.012} fontSize={u * 0.03} fill={c.accent}>{locale === "en" ? "Scenario" : "推演"}</text>
        </g>
        <rect x={boardX - u * 0.02} y={boardY + boardH} width={boardW + u * 0.04} height={u * 0.035}
          rx={u * 0.01} fill={c.surfaceAlt} stroke={c.stroke} strokeWidth={2} />
        {[0, 1, 2].map(i => (
          <rect key={i} x={boardX + boardW * (0.3 + i * 0.16)} y={boardY + boardH + u * 0.008}
            width={boardW * 0.1} height={u * 0.014} rx={u * 0.007} fill={i === 1 ? c.accent : c.stroke} opacity={0.85} />
        ))}
      </g>
    </svg>
  );
}

export default Preview;