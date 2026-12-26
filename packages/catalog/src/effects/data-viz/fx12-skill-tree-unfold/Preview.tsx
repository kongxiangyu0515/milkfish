import React from "react";
import { clamp, easeOutBack, easeOutCubic, lerp, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { Label } from "../Label";
import { split } from "../fields";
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
  const { title, root, branches } = parsed.data;
  const items = branches.map(branch => {
    const parts = split(branch);
    return { head: parts[0]!, leaf: parts[1]! };
  });
  const n = items.length;
  const rootW = Math.min(w * .4, 300), rootH = Math.min(h * .11, 96);
  const branchW = wide ? Math.min(w * .22, 220) : w * .34;
  const branchH = Math.min(h * .1, 80);
  const leafW = wide ? branchW * 1.02 : w * .32, leafH = 46;
  const rootAt = wide ? { x: w / 2, y: h * .26 } : { x: w * .5, y: h * .16 };
  const branchAt = (i: number) => wide
    ? { x: w * .16 + (w * .68 / Math.max(1, n - 1)) * i, y: h * .56 }
    : { x: w * .34, y: h * .3 + (h * .56 / Math.max(1, n - 1)) * i };
  const leafAt = (i: number) => wide
    ? { x: branchAt(i).x, y: h * .8 }
    : { x: w * .78, y: branchAt(i).y };
  const rootPop = easeOutCubic(clamp(enter * 1.8));
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} textAnchor="middle" fill={c.inkPrimary}>
      <rect width={width} height={height} fill={c.bg}/>
      <g transform={`scale(${scale})`} opacity={easeOutCubic(enter) * (1 - exit ** 2)}>
        <rect x={w * .05} y={h * .06} width={w * .9} height={h * .88} rx={30} fill={c.surface} stroke={c.stroke}/>
        <Label x={w / 2} y={h * .14} width={w * .7} size={36}>{title}</Label>
        {items.map((item, i) => {
          const from = branchAt(i), to = leafAt(i);
          const startX = wide ? from.x : from.x + branchW / 2;
          const startY = wide ? from.y + branchH / 2 : from.y;
          const endX = wide ? to.x : to.x - leafW / 2;
          const endY = wide ? to.y - leafH / 2 : to.y;
          const grown = easeOutCubic(clamp(hold * 2.2 - i * .14));
          return <g key={"link-" + item.head}>
            <line x1={startX} y1={startY} x2={lerp(startX, endX, grown)} y2={lerp(startY, endY, grown)}
              stroke={c.accent} strokeWidth={3} strokeLinecap="round" opacity={.8}/>
          </g>;
        })}
        <g>
          <rect x={rootAt.x - rootW / 2} y={rootAt.y - rootH / 2} width={rootW} height={rootH} rx={rootH * .28}
            fill={c.accent} stroke={c.accent} strokeWidth={2} opacity={rootPop}/>
          <text x={rootAt.x} y={rootAt.y + rootH * .12} fontSize={Math.min(34, rootW / 8)} fill={c.bg}
            fontWeight={800} opacity={rootPop}>{root}</text>
        </g>
        {items.map((item, i) => {
          const spot = branchAt(i), leaf = leafAt(i);
          const grow = easeOutCubic(clamp(hold * 2.4 - i * .14));
          const pop = easeOutBack(clamp(enter * 2 - .2 - i * .1));
          const chip = easeOutBack(clamp((hold - .38) * 2.4 - i * .16));
          return <g key={item.head}>
            <line x1={rootAt.x} y1={rootAt.y + rootH / 2} x2={lerp(rootAt.x, spot.x, grow)} y2={lerp(rootAt.y + rootH / 2, spot.y - branchH / 2, grow)}
              stroke={c.stroke} strokeWidth={4} strokeLinecap="round"/>
            <g opacity={pop}>
              <rect x={spot.x - branchW / 2} y={spot.y - branchH / 2} width={branchW} height={branchH} rx={branchH * .26}
                fill={c.surfaceAlt} stroke={c.accent} strokeWidth={2.4}/>
              <text x={spot.x} y={spot.y + branchH * .14} fontSize={Math.min(28, branchW / 7)}>{item.head}</text>
            </g>
            <g opacity={clamp(chip * 2)}>
              <rect x={leaf.x - leafW / 2} y={leaf.y - leafH / 2} width={leafW} height={leafH} rx={leafH / 2}
                fill={c.accentSoft} stroke={c.stroke} strokeWidth={1.6}/>
              <Label x={leaf.x} y={leaf.y} width={leafW * .86} size={22}>{item.leaf}</Label>
            </g>
          </g>;
        })}
      </g>
    </svg>
  );
}

export default Preview;