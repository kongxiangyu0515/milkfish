import React from "react";
import { clamp, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { fit } from "../../../core/type-layout";
import { paramsSchema, type Params } from "./schema";

export function Preview({ timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const { width, height, viewBox } = getViewport(aspectRatio);
  const scale = Math.min(width, height) / 1000;
  const w = width / scale, h = height / scale;
  const wide = width > height * 1.15;
  const c = palette.tokens;
  const { enterProgress: enter, holdProgress: hold, exitProgress: exit } =
    resolvePhaseProgress(timeMs, durationMs, timing);
  const parsed = paramsSchema.safeParse(params);
  if (!parsed.success) return <svg viewBox={viewBox} className={className}>
    <rect width={width} height={height} fill={c.bg}/>
    <text x={width / 2} y={height / 2} textAnchor="middle" fontSize={32} fill={c.inkPrimary}>No data</text>
  </svg>;
  const { leftName, leftTitle, rightName, rightTitle } = parsed.data;
  const panelW = wide ? w * .44 : w * .84;
  const panelH = wide ? h * .56 : h * .38;
  const panelAt = (right: boolean) => wide
    ? { x: right ? w * .52 : w * .04, y: h * .2 }
    : { x: (w - panelW) / 2, y: right ? h * .58 : h * .16 };
  const plates = [false, true].map(right => {
    const box = panelAt(right);
    const slide = easeOutCubic(clamp((hold - (right ? .06 : .12)) * 2.4));
    const seat = easeOutCubic(clamp((hold - (right ? .34 : .4)) * 2.2));
    return { box, right, slide, seat };
  });
  const divider = easeOutCubic(clamp((hold - .52) * 2.2));
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} textAnchor="middle" fill={c.inkPrimary}>
      <rect width={width} height={height} fill={c.bg}/>
      <g transform={`scale(${scale})`} opacity={easeOutCubic(enter) * (1 - exit ** 2)}>
        {plates.map(({ box, right, slide, seat }) => {
          const name = right ? rightName : leftName;
          const title = right ? rightTitle : leftTitle;
          const tone = right ? c.accentAlt : c.accent;
          const plateW = panelW * .8;
          const plateH = Math.min(78, panelH * .26);
          const plateX = (panelW - plateW) / 2;
          const plateY = panelH - plateH - 26;
          const shift = (1 - slide) * (plateW + 40) * (right ? 1 : -1);
          return <g key={right ? "right" : "left"}>
            <rect x={box.x} y={box.y} width={panelW} height={panelH} rx={26} fill={c.surface} stroke={c.stroke} strokeWidth={2.5}/>
            <circle cx={box.x + panelW / 2} cy={box.y + panelH * .34} r={Math.min(panelW * .16, panelH * .24)} fill={c.surfaceAlt} stroke={tone} strokeWidth={3}/>
            <path d={"M" + (box.x + panelW / 2 - panelW * .14) + " " + (box.y + panelH * .34) + "a" + panelW * .14 + " " + panelW * .14 + " 0 0 1 " + panelW * .28 + " 0"}
              fill="none" stroke={tone} strokeWidth={3}/>
            <path d={"M" + (box.x + panelW * .22) + " " + (box.y + panelH * .76) + "q" + panelW * .28 + " " + -panelH * .16 + " " + panelW * .56 + " 0 v" + plateH * .2 + "h" + -panelW * .56 + "Z"}
              fill={c.surfaceAlt} stroke={c.stroke} strokeWidth={2}/>
            <g transform={"translate(" + shift + " 0)"} opacity={clamp(slide * 1.5)}>
              <rect x={box.x + plateX} y={box.y + plateY} width={plateW} height={plateH} rx={plateH * .26}
                fill={tone} stroke={c.stroke} strokeWidth={2}/>
              <rect x={box.x + plateX} y={box.y + plateY} width={plateW * .02} height={plateH} fill={c.highlight} opacity={.7}/>
              <text x={box.x + plateX + plateW / 2} y={box.y + plateY + plateH * .44}
                fontSize={fit(name, plateW * .84, 32)} fill={c.bg} fontWeight={800}>{name}</text>
              <text x={box.x + plateX + plateW / 2} y={box.y + plateY + plateH * .78}
                fontSize={fit(title, plateW * .84, 22)} fill={c.bg} opacity={clamp(seat * 1.4) * .85}>{title}</text>
            </g>
          </g>;
        })}
        <line x1={wide ? w / 2 : w * .5} y1={wide ? h * .24 : h * .52} x2={wide ? w / 2 : w * .5}
          y2={wide ? h * .72 : h * .56 + divider * h * .0} stroke={c.accent} strokeWidth={4}
          opacity={divider} strokeLinecap="round"/>
        <g transform={"translate(" + (wide ? w / 2 : w * .5) + " " + (wide ? h * .48 : h * .545) + ")"} opacity={divider}>
          <rect x={-11} y={-11} width={22} height={22} rx={4} fill={c.highlight} transform="rotate(45)"/>
        </g>
      </g>
    </svg>
  );
}

export default Preview;