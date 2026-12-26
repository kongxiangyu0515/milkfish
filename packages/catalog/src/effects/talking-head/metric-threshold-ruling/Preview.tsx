import React from "react";
import { clamp, easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import { paramsSchema, type Params } from "./schema";
import { fit } from "../type-layout";
import { host, label } from "../diagram";

// Align the displayed decimal inputs before subtracting. Binary subtraction
// alone can put 30.1 − 30 just outside an inclusive tolerance of 0.1.
function compareReadings(actual: number, reference: number, tolerance: number) {
  function decimal(value: number) {
    const [digits, exponent = "0"] = value.toString().split("e");
    const fraction = digits!.split(".")[1] ?? "";
    return { coefficient: BigInt(digits!.replace(".", "")), power: Number(exponent) - fraction.length };
  }
  const a = decimal(actual), b = decimal(reference), t = decimal(tolerance);
  const power = Math.min(a.power, b.power, t.power);
  const align = (n: ReturnType<typeof decimal>) => n.coefficient * BigInt(10) ** BigInt(n.power - power);
  const delta = align(a) - align(b);
  const absolute = delta < 0 ? -delta : delta;
  return { delta, tie: absolute <= align(t), magnitude: Number(`${absolute}e${power}`) };
}

export function Preview({ locale, timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const viewport = getViewport(aspectRatio);
  const scale = Math.min(viewport.width, viewport.height) / 1000;
  const W = viewport.width * 0.88 / scale;
  const H = viewport.height * 0.88 / scale;
  const { isPortrait: tall, isLandscape: wide, isSquare: square } = viewport;
  const c = palette.tokens;
  const phase = resolvePhaseProgress(timeMs, durationMs, timing);
  const enter = easeOutCubic(phase.enterProgress);
  const hold = phase.holdProgress;
  const exit = phase.exitProgress ** 2;
  const input = paramsSchema.safeParse(params);
  if (!input.success) {
    return <svg viewBox={viewport.viewBox} className={className}>
      <text x="50%" y="50%" textAnchor="middle" fill={c.inkSecondary} fontSize={32}>{locale === "en" ? "Invalid input" : "参数无效"}</text>
    </svg>;
  }
  const { metric, actual, reference, unit, better, tolerance } = input.data;
  const { delta, magnitude, tie } = compareReadings(actual, reference, tolerance);
  const favorable = (delta > 0) === (better === "higher");
  const verdict = tie ? (locale === "en" ? "≈ On par" : "≈ 持平") : favorable ? (locale === "en" ? "✓ Above target" : "✓ 优于基准") : (locale === "en" ? "× Below target" : "× 弱于基准");
  const color = tie ? c.inkSecondary : favorable ? c.success : c.danger;
  const difference = (delta > 0 ? "+" : delta < 0 ? "−" : "") +
    (Number.isFinite(magnitude) ? magnitude : (locale === "en" ? "Out of range" : "超出范围")) + (unit === "%" ? (locale === "en" ? " pp" : " 个百分点") : unit);
  const bracket = clamp(hold / 0.35);
  const bracketLength = square ? 472 + 2 * 28 : 232 + 2 * 38;
  const stamp = clamp((hold - 0.35) / 0.15);
  const left = wide ? W - 878 : 2;
  const top = square ? 682 : tall ? H - 424 : 292;
  const sx = square ? 650 : 680;
  const sy = square ? -214 : 210;
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" viewBox={viewport.viewBox}
      className={className} fontFamily="Arial, sans-serif" textAnchor="middle" fill={c.inkPrimary}>
      <rect width="100%" height="100%" fill={c.bg} />
      <g transform={`translate(${viewport.width * 0.06} ${viewport.height * 0.06}) scale(${scale})`}>
        {host(c, wide ? 308 : square ? 198 : W / 2, square ? 532 : tall ? H - 556 : H, wide ? 580 : square ? 388 : 740)}
        <g transform={`translate(${left} ${top})`} opacity={enter * (1 - exit)}>
          {label(metric, 202, square ? -94 : -72, 390, 42)}
          <path d={square ? "M202 -8 v-28 h472 v28" : "M412 94 h38 v232 h-38"}
            stroke={c.accent} strokeWidth={6} fill="none" strokeDasharray={bracketLength}
            strokeDashoffset={bracketLength * (1 - bracket)} />
          {[actual, reference].map((value, i) => (
            <g key={i} transform={`translate(${square ? i * 472 : 0} ${square ? 0 : i * 232})`}>
              <rect width={404} height={188} rx={26} fill={c.surface} stroke={c.stroke} strokeWidth={4} />
              <text x={202} y={54} fill={c.inkSecondary} fontSize={32}>{i ? (locale === "en" ? "Benchmark" : "基准") : (locale === "en" ? "Actual" : "实际")}</text>
              <text x={202} y={144} fontSize={fit(value + unit, 364, 78)} fontWeight={700}>{value}{unit}</text>
            </g>
          ))}
          <g opacity={stamp} transform={`translate(${sx} ${sy}) scale(${1.15 - 0.15 * stamp})`} fill={color}>
            <rect x={-168} y={-110} width={336} height={220} rx={36} fill={c.surface} stroke={color} strokeWidth={6} />
            <text y={-18} fontWeight={700} fontSize={48}>{verdict}</text>
            <text y={58} fontSize={fit(difference, 310, 42)}>{difference}</text>
          </g>
        </g>
      </g>
    </svg>
  );
}

export default Preview;
