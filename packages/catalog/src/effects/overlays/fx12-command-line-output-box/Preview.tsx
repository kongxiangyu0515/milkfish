import React from "react";
import { clamp, easeOutBack, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { fit } from "../../../core/type-layout";
import { paramsSchema, type Params } from "./schema";

export function Preview({ locale, timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const { width, height, viewBox } = getViewport(aspectRatio);
  const scale = Math.min(width, height) / 1000;
  const w = width / scale, h = height / scale;
  const c = palette.tokens;
  const { enterProgress: enter, holdProgress: hold, exitProgress: exit } =
    resolvePhaseProgress(timeMs, durationMs, timing);
  const parsed = paramsSchema.safeParse(params);
  if (!parsed.success) return <svg viewBox={viewBox} className={className}>
    <rect width={width} height={height} fill={c.bg}/>
    <text x={width / 2} y={height / 2} textAnchor="middle" fontSize={32} fill={c.inkPrimary}>No data</text>
  </svg>;
  const { title, command, lines } = parsed.data;
  const panelW = Math.min(w * .86, 1020);
  const panelH = Math.min(h * .72, 660);
  const px = (w - panelW) / 2;
  const py = (h - panelH) / 2;
  const chars = Array.from(command);
  const typed = Math.floor(chars.length * clamp((hold - .06) / .34));
  const caretOn = Math.sin(hold * Math.PI * 8) > -.2;
  const promptX = px + 54;
  const bodyX = px + 92;
  const textW = panelW - 150;
  const outTop = py + 210;
  const step = (panelH - 270) / Math.max(1, lines.length);
  const stamp = easeOutBack(clamp((hold - .72) / .18));
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="ui-monospace, monospace" fontWeight={600} fill={c.inkPrimary}>
      <rect width={width} height={height} fill={c.bg}/>
      <g transform={`scale(${scale})`} opacity={easeOutCubic(enter) * (1 - exit ** 2)}>
        <rect x={px} y={py} width={panelW} height={panelH} rx={22} fill={c.surface} stroke={c.stroke} strokeWidth={3}/>
        <rect x={px} y={py} width={panelW} height={56} rx={22} fill={c.surfaceAlt}/>
        <circle cx={px + 30} cy={py + 28} r={7} fill={c.danger}/>
        <circle cx={px + 56} cy={py + 28} r={7} fill={c.highlight}/>
        <circle cx={px + 82} cy={py + 28} r={7} fill={c.success}/>
        <text x={px + panelW / 2} y={py + 36} fontSize={24} fill={c.inkSecondary}>{title}</text>
        <text x={promptX} y={py + 140} fontSize={30} fill={c.accent} textAnchor="start">{">"}</text>
        <text x={bodyX} y={py + 140} fontSize={30} textAnchor="start">{chars.slice(0, typed).join("")}</text>
        {caretOn && typed < chars.length && <rect x={bodyX + typed * 17} y={py + 116} width={13} height={30} rx={2} fill={c.accent}/>}
        <line x1={px + 40} y1={py + 166} x2={px + panelW - 40} y2={py + 166} stroke={c.stroke} strokeWidth={1.5} opacity={.6}/>
        {lines.map((line, i) => {
          const reveal = easeOutCubic(clamp((hold - .34) * 3.4 - i * .2));
          return <g key={line} opacity={clamp(reveal * 1.6)}>
            <text x={promptX} y={outTop + step * i} fontSize={24} fill={c.success} textAnchor="start">{">"}</text>
            <text x={bodyX} y={outTop + step * i} fontSize={fit(line, textW, 28)} fill={c.inkSecondary} textAnchor="start">{line}</text>
          </g>;
        })}
        <g opacity={clamp(stamp * 1.4)} transform={"translate(" + (px + panelW - 40) + " " + (py + panelH - 44) + ") scale(" + (.7 + .3 * stamp) + ")"}>
          <rect x={-150} y={-28} width={150} height={56} rx={28} fill={c.success}/>
          <path d="M-116 0l9 10l19 -20" fill="none" stroke={c.bg} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round"/>
          <text x={-20} y={9} fontSize={24} fill={c.bg} fontWeight={800} textAnchor="middle">{(locale === "en" ? "Complete" : "完成")}</text>
        </g>
      </g>
    </svg>
  );
}

export default Preview;