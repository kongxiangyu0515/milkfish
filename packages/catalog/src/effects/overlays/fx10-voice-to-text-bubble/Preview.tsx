import React, { useId } from "react";
import { clamp, easeInCubic, easeOutBack, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { wrap } from "../../talking-head/type-layout";
import { paramsSchema, defaultParams, type Params } from "./schema";

export function Preview({ locale, timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const rawId = useId();
  const uid = "fx10vtt" + rawId.replace(/[^a-zA-Z0-9]/g, "");
  const { width, height, viewBox, isPortrait: tall } = getViewport(aspectRatio);
  const scale = Math.min(width, height) / 1000;
  const w = width / scale, h = height / scale;
  const c = palette.tokens;
  const { enterProgress: enter, holdProgress: hold, exitProgress: exit } = resolvePhaseProgress(timeMs, durationMs, timing);
  const parsed = paramsSchema.safeParse(params);
  if (!parsed.success) return <svg viewBox={viewBox} className={className}>
    <rect width={width} height={height} fill={c.bg} />
    <text x={width / 2} y={height / 2} textAnchor="middle" fontSize={32} fill={c.inkPrimary}>No data</text>
  </svg>;
  const { speaker, transcript, confidence } = parsed.data;

  const micR = tall ? 74 : 66;
  const micX = tall ? w * 0.16 : w * 0.13;
  const centerY = h * 0.46;
  const bubbleX = micX + micR + (tall ? 40 : 52);
  const bubbleW = w * 0.9 - bubbleX;
  const fontSize = tall ? 28 : 26;
  const lines = wrap(transcript, (bubbleW - 64) / fontSize).slice(0, 4);
  const bubbleH = 96 + lines.length * fontSize * 1.42 + (tall ? 84 : 74);
  const bubbleY = centerY - bubbleH / 2;
  const totalChars = lines.reduce((sum, line) => sum + Array.from(line).length, 0);
  const typed = Math.round(totalChars * easeOutCubic(clamp(hold * 1.7)));
  const fade = easeOutCubic(enter) * (1 - clamp(exit) ** 2);
  const clock = clamp(timeMs, 0, durationMs) / 1000;
  const pop = easeOutBack(clamp(enter * 1.2));
  let consumed = 0;

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} fill={c.inkPrimary}>
      <defs>
        <clipPath id={`${uid}-bubble`}>
          <rect x={bubbleX} y={bubbleY} width={bubbleW} height={bubbleH} rx={26} />
        </clipPath>
      </defs>
      <rect width={width} height={height} fill={c.bg} />
      <g transform={`scale(${scale})`} opacity={fade}>
        <g transform={`translate(${micX} ${centerY}) scale(${0.6 + 0.4 * pop})`}>
          <circle r={micR} fill={c.accentSoft} stroke={c.accent} strokeWidth={3} />
          <rect x={-micR * 0.24} y={-micR * 0.5} width={micR * 0.48} height={micR * 0.62} rx={micR * 0.24} fill={c.accent} />
          <path d={`M${-micR * 0.44} ${-micR * 0.06} A${micR * 0.44} ${micR * 0.44} 0 0 0 ${micR * 0.44} ${-micR * 0.06}`}
            fill="none" stroke={c.accent} strokeWidth={5} strokeLinecap="round" />
          <path d={`M0 ${micR * 0.38} V${micR * 0.6}`} stroke={c.accent} strokeWidth={5} strokeLinecap="round" />
        </g>
        <g transform={`translate(${micX} ${centerY + micR + 34})`}>
          {[0, 1, 2, 3, 4].map(i => {
            const amp = clamp(0.25 + 0.75 * Math.abs(Math.sin(clock * 6.2 + i * 1.3)));
            const barH = (tall ? 46 : 40) * amp;
            return <rect key={i} x={(i - 2) * 18 - 5} y={-barH / 2} width={10} height={barH} rx={5} fill={c.accent} opacity={0.75} />;
          })}
        </g>
        <g transform={`translate(0 ${(1 - easeOutCubic(clamp(enter * 1.3))) * 26})`}>
          <rect x={bubbleX} y={bubbleY} width={bubbleW} height={bubbleH} rx={26} fill={c.surface} stroke={c.stroke} strokeWidth={2.2} />
          <path d={`M${bubbleX} ${bubbleY + bubbleH * 0.38} L${bubbleX - 22} ${bubbleY + bubbleH * 0.46} L${bubbleX} ${bubbleY + bubbleH * 0.54} Z`}
            fill={c.surface} stroke={c.stroke} strokeWidth={2.2} />
          <text x={bubbleX + 32} y={bubbleY + 44} fontSize={tall ? 24 : 22} fontWeight={800} fill={c.accent} textAnchor="start">{speaker}</text>
          <g clipPath={`url(#${uid}-bubble)`}>
            {lines.map((line, i) => {
              const chars = Array.from(line);
              const remaining = Math.max(0, typed - consumed);
              consumed += chars.length;
              const shown = chars.slice(0, Math.min(chars.length, remaining)).join("");
              return <text key={i} x={bubbleX + 32} y={bubbleY + 92 + i * (fontSize * 1.42)} fontSize={fontSize}
                fill={c.inkPrimary} textAnchor="start">{shown}</text>;
            })}
          </g>
          <g opacity={clamp((hold - 0.5) / 0.2)}>
            <rect x={bubbleX + 30} y={bubbleY + bubbleH - 58} width={196} height={36} rx={18} fill={c.accentSoft} />
            <circle cx={bubbleX + 52} cy={bubbleY + bubbleH - 40} r={7} fill={c.success} />
            <text x={bubbleX + 70} y={bubbleY + bubbleH - 32} fontSize={tall ? 22 : 20} fill={c.inkSecondary} textAnchor="start">
              {`${locale === "en" ? "Confidence" : "识别置信度"} ${Math.round(confidence)}%`}
            </text>
          </g>
        </g>
        <g opacity={clamp((hold - 0.62) / 0.2)}>
          <rect x={w * 0.06} y={h * 0.84} width={(w * 0.88) * easeOutCubic(clamp((hold - 0.66) / 0.3))} height={6} rx={3} fill={c.accent} opacity={0.7} />
          <text x={w * 0.06} y={h * 0.9} fontSize={tall ? 22 : 20} fill={c.inkMuted} textAnchor="start">{locale === "en" ? "Transcribed" : "语音已转成文字"}</text>
        </g>
      </g>
    </svg>
  );
}

export default Preview;