import React from "react";
import { clamp, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { paramsSchema, type Params } from "./schema";
import { fit } from "../../talking-head/type-layout";

export function Preview({ timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const { width, height, viewBox, isPortrait: tall } = getViewport(aspectRatio);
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
  const { title, command, output } = parsed.data;
  const panelW = tall ? w * .9 : w * .8;
  const panelH = tall ? h * .66 : h * .72;
  const chars = Array.from(command);
  const typed = Math.floor(chars.length * clamp((hold - .08) / .38));
  const cursorOn = Math.sin(Math.PI * hold * 2) > 0;
  const promptX = panelW * .05, bodyX = panelW * .16;
  const rowStep = Math.min(64, (panelH - 200) / Math.max(1, output.length));
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="ui-monospace, monospace" fontWeight={600} fill={c.inkPrimary}>
      <rect width={width} height={height} fill={c.bg}/>
      <g transform={`scale(${scale})`}>
        <g opacity={easeOutCubic(enter) * (1 - exit ** 2)} transform={`translate(${(w - panelW) / 2} ${h * .17})`}>
          <rect width={panelW} height={panelH} rx={20} fill={c.surface} stroke={c.stroke} strokeWidth={3}/>
          <rect width={panelW} height={52} rx={20} fill={c.surfaceAlt}/>
          <circle cx={30} cy={26} r={7} fill={c.danger}/>
          <circle cx={56} cy={26} r={7} fill={c.highlight}/>
          <circle cx={82} cy={26} r={7} fill={c.success}/>
          <text x={panelW / 2} y={34} fontSize={24} fill={c.inkSecondary}>{title}</text>
          <g transform={`translate(0 ${120})`}>
            <text x={promptX} y={0} fontSize={30} fill={c.accent} textAnchor="start">$</text>
            <text x={bodyX} y={0} fontSize={30} textAnchor="start">{chars.slice(0, typed).join("")}</text>
            {cursorOn && <rect x={bodyX + typed * 18} y={-24} width={13} height={30} rx={2} fill={c.accent}/>}
            {output.map((line, i) => {
              const p = clamp((hold - .46) * output.length - i);
              return <text key={i} x={bodyX} y={96 + rowStep * (i + .6)} fontSize={fit(line, panelW - bodyX - 30, 28)}
                fill={c.inkSecondary} opacity={clamp(p * 4)} textAnchor="start">{line}</text>;
            })}
          </g>
        </g>
      </g>
    </svg>
  );
}

export default Preview;
