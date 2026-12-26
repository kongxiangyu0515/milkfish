import React from "react";
import { clamp, easeInOutCubic, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { fit } from "../../talking-head/type-layout";
import { split } from "../fields";
import { paramsSchema, defaultParams, type Params } from "./schema";

export function Preview({ locale, timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const { width, height, viewBox } = getViewport(aspectRatio);
  const c = palette.tokens;
  const u = Math.min(width, height);
  const { enterProgress: enter, holdProgress: hold, exitProgress: exit } =
    resolvePhaseProgress(timeMs, durationMs, timing);
  const parsed = paramsSchema.safeParse(params);
  const { title, flows } = parsed.success ? parsed.data : defaultParams;
  const enterK = easeOutCubic(enter) * (1 - exit ** 2);

  const routes = flows.map(row => {
    const [from, to, amount] = split(row);
    return { from: from!, to: to!, amount: Number(amount) };
  });
  const origins = [...new Set(routes.map(r => r.from))];
  const targets = [...new Set(routes.map(r => r.to))];
  const leftX = width * 0.24;
  const rightX = width * 0.76;
  const top = height * 0.28;
  const bottom = height * 0.8;
  const yOf = (index: number, total: number) => total === 1 ? (top + bottom) / 2 : top + ((bottom - top) * index) / (total - 1);
  const maxAmount = Math.max(1, ...routes.map(r => r.amount));
  const travel = easeInOutCubic(clamp(hold * 1.08));

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fontWeight={600} fill={c.inkPrimary}>
      <rect width={width} height={height} fill={c.bg} />
      <g opacity={enterK}>
        <rect x={width * 0.05} y={height * 0.06} width={width * 0.9} height={height * 0.88} rx={u * 0.03}
          fill={c.surface} stroke={c.stroke} strokeWidth={2} />
        <text x={width / 2} y={height * 0.145} textAnchor="middle" fontSize={fit(title, width * 0.66, u * 0.055)}>{title}</text>
        <text x={leftX} y={height * 0.215} textAnchor="middle" fontSize={u * 0.026} fill={c.inkMuted}>{locale === "en" ? "Sources" : "资金来源"}</text>
        <text x={rightX} y={height * 0.215} textAnchor="middle" fontSize={u * 0.026} fill={c.inkMuted}>{locale === "en" ? "Uses" : "资金去向"}</text>
        {origins.map((name, i) => {
          const y = yOf(i, origins.length);
          return <g key={name}>
            <circle cx={leftX} cy={y} r={u * 0.03} fill={c.accentSoft} stroke={c.accent} strokeWidth={3} />
            <text x={leftX - u * 0.045} y={y + u * 0.011} textAnchor="end" fontSize={fit(name, width * 0.14, u * 0.03)}>{name}</text>
          </g>;
        })}
        {targets.map((name, i) => {
          const y = yOf(i, targets.length);
          return <g key={name}>
            <circle cx={rightX} cy={y} r={u * 0.03} fill={c.surfaceAlt} stroke={c.accentAlt} strokeWidth={3} />
            <text x={rightX + u * 0.045} y={y + u * 0.011} textAnchor="start" fontSize={fit(name, width * 0.14, u * 0.03)}>{name}</text>
          </g>;
        })}
        {routes.map((route, i) => {
          const y1 = yOf(origins.indexOf(route.from), origins.length);
          const y2 = yOf(targets.indexOf(route.to), targets.length);
          const c1x = leftX + (rightX - leftX) * 0.45;
          const c2x = leftX + (rightX - leftX) * 0.55;
          const d = `M${leftX} ${y1} C${c1x} ${y1} ${c2x} ${y2} ${rightX} ${y2}`;
          const thickness = 6 + (u * 0.024 * route.amount) / maxAmount;
          const grow = clamp(travel * 1.6 - i * 0.18);
          const pulseT = ((clamp(hold) * 2.4 + i * 0.27) % 1);
          const pt = (t: number) => {
            const mt = 1 - t;
            const x = mt ** 3 * leftX + 3 * mt ** 2 * t * c1x + 3 * mt * t ** 2 * c2x + t ** 3 * rightX;
            const y = mt ** 3 * y1 + 3 * mt ** 2 * t * y1 + 3 * mt * t ** 2 * y2 + t ** 3 * y2;
            return [x, y] as const;
          };
          const [px, py] = pt(pulseT);
          return <g key={route.from + route.to + i}>
            <path d={d} fill="none" stroke={i % 2 ? c.accentAlt : c.accent} strokeWidth={thickness}
              strokeOpacity={0.45} strokeLinecap="round" pathLength={1000} strokeDasharray="1000 1000"
              strokeDashoffset={1000 * (1 - grow)} />
            <path d={d} fill="none" stroke={i % 2 ? c.accentAlt : c.accent} strokeWidth={2}
              strokeDasharray="4 10" strokeOpacity={0.75} pathLength={1000} strokeDashoffset={-clamp(hold) * 320} />
            {grow > 0.98 && <circle cx={px} cy={py} r={thickness * 0.42} fill={c.highlight} stroke={c.accent} strokeWidth={2} />}
            <g opacity={clamp(grow * 2 - 0.8)}>
              <circle cx={(leftX + rightX) / 2} cy={(y1 + y2) / 2 - u * 0.036} r={u * 0.032}
                fill={c.surface} stroke={c.inkSecondary} strokeWidth={2} />
              <text x={(leftX + rightX) / 2} y={(y1 + y2) / 2 - u * 0.036 + u * 0.01} textAnchor="middle"
                fontSize={u * 0.026}>{route.amount}</text>
            </g>
          </g>;
        })}
        <text x={width / 2} y={height * 0.895} textAnchor="middle" fontSize={u * 0.024} fill={c.inkMuted}>{locale === "en" ? "Width represents volume" : "带宽随规模加粗 · 光点沿弧线流动"}</text>
      </g>
    </svg>
  );
}

export default Preview;