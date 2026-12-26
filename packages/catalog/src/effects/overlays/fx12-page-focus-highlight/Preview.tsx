import React from "react";
import { clamp, easeInOutCubic, easeOutBack, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { fit } from "../../../core/type-layout";
import { paramsSchema, type Params } from "./schema";

export function Preview({ timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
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
  const { title, note, x, y, width: boxW, height: boxH } = parsed.data;
  const fx = w * x / 100, fy = h * y / 100, fw = w * boxW / 100, fh = h * boxH / 100;
  const dim = easeOutCubic(clamp(enter * 1.4 + hold * 2));
  const close = easeInOutCubic(clamp((hold - .04) / .34));
  const gap = Math.max(0, 30 * (1 - close));
  const frame = easeOutCubic(clamp((hold - .34) / .22));
  const notePop = easeOutBack(clamp((hold - .6) / .2));
  const pageX = w * .06, pageY = h * .08, pageW = w * .88, pageH = h * .84;
  const bracket = (px: number, py: number, dx: number, dy: number) =>
    "M" + (px + dx * gap) + " " + (py + dy * gap) + "L" + (px + dx * gap) + " " + py + "L" + px + " " + py +
    "L" + px + " " + (py + dy * gap);
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} textAnchor="middle" fill={c.inkPrimary}>
      <rect width={width} height={height} fill={c.bg}/>
      <g transform={`scale(${scale})`} opacity={easeOutCubic(enter) * (1 - exit ** 2)}>
        <rect x={pageX} y={pageY} width={pageW} height={pageH} rx={24} fill={c.surface} stroke={c.stroke} strokeWidth={2}/>
        <rect x={pageX + 34} y={pageY + 30} width={pageW * .3} height={26} rx={13} fill={c.surfaceAlt}/>
        <rect x={pageX + 34} y={pageY + 78} width={pageW * .58} height={14} rx={7} fill={c.surfaceAlt}/>
        <rect x={pageX + 34} y={pageY + 104} width={pageW * .44} height={14} rx={7} fill={c.surfaceAlt}/>
        <rect x={pageX + 34} y={pageY + 150} width={pageW * .4} height={pageH * .42} rx={16} fill={c.surfaceAlt}/>
        {[0, 1, 2, 3, 4].map(i => (
          <rect key={i} x={pageX + pageW * .52} y={pageY + 158 + i * 34} width={pageW * (.3 + (i % 3) * .04)} height={12}
            rx={6} fill={c.surfaceAlt}/>
        ))}
        <path fillRule="evenodd" fill={c.bg} opacity={.68 * dim}
          d={"M0 0H" + w + "V" + h + "H0Z M" + fx + " " + fy + "H" + (fx + fw) + "V" + (fy + fh) + "H" + fx + "Z"}/>
        <path d={bracket(fx, fy, 1, 1) + bracket(fx + fw, fy, -1, 1) + bracket(fx, fy + fh, 1, -1) + bracket(fx + fw, fy + fh, -1, -1)}
          fill="none" stroke={c.accent} strokeWidth={5} strokeLinecap="round" opacity={.4 + .6 * close}/>
        <rect x={fx} y={fy} width={fw} height={fh} rx={4} fill={c.highlight} opacity={.12 * frame}/>
        <rect x={fx} y={fy} width={fw} height={fh} rx={4} fill="none" stroke={c.accent} strokeWidth={3}
          opacity={frame} strokeDasharray="10 8"/>
        <g opacity={clamp(notePop * 1.4)} transform={"translate(" + fx + " " + Math.max(8, fy - 74 + (1 - notePop) * 22) + ") scale(" + (.8 + .2 * notePop) + ")"}>
          <rect width={Math.min(fw, 420)} height={62} rx={16} fill={c.accent}/>
          <text x={20} y={27} fontSize={fit(title, Math.min(fw, 420) - 40, 22)} fill={c.bg} textAnchor="start" fontWeight={800}>{title}</text>
          <text x={20} y={51} fontSize={fit(note, Math.min(fw, 420) - 40, 20)} fill={c.bg} textAnchor="start" opacity={.85}>{note}</text>
        </g>
      </g>
    </svg>
  );
}

export default Preview;