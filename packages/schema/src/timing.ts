import { z } from "zod";
import { fps, ms, text } from "./common";

export const StretchModeSchema = z.enum(["hold", "scale", "loop"]);
export const TimingModelSchema = z.object({
  fps, enterMs: ms, holdMs: ms, exitMs: ms,
  defaultDurationMs: ms.positive(), minDurationMs: ms.positive(), maxDurationMs: ms.positive(),
  stretchMode: StretchModeSchema, stretchNote: text,
}).strict().refine(t => t.minDurationMs <= t.defaultDurationMs && t.defaultDurationMs <= t.maxDurationMs,
  "Default duration outside min/max").refine(t => t.enterMs + t.holdMs + t.exitMs > 0,
  "At least one phase must have duration");

export const phase = z.enum(["enter", "hold", "exit"]);
const unit = z.number().min(0).max(1);
export const PhaseProgressSchema = z.object({
  phase, rawProgress: unit, enterProgress: unit, holdProgress: unit, exitProgress: unit,
  effectiveEnterMs: ms, effectiveHoldMs: ms, effectiveExitMs: ms,
}).strict();

export type StretchMode = z.infer<typeof StretchModeSchema>;
export type TimingModel = z.infer<typeof TimingModelSchema>;
export type PhaseProgress = z.infer<typeof PhaseProgressSchema>;

export const clamp = (value: number, min = 0, max = 1) => Math.max(min, Math.min(value, max));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const invLerp = (a: number, b: number, v: number) => a === b ? Number(v >= b) : (v - a) / (b - a);

export function smoothstep(edge0: number, edge1: number, x: number) {
  const t = clamp(invLerp(edge0, edge1, x));
  return t * t * (3 - 2 * t);
}

export const easeOutCubic = (t: number) => 1 - (1 - t) ** 3;
export const easeInCubic = (t: number) => t ** 3;
export const easeInOutCubic = (t: number) => t < 0.5 ? 4 * t ** 3 : 1 - 4 * (1 - t) ** 3;
export const easeOutExpo = (t: number) => t >= 1 ? 1 : 1 - 2 ** (-10 * t);
export const easeOutBack = (t: number, overshoot = 1.70158) =>
  1 + (t - 1) ** 2 * ((overshoot + 1) * (t - 1) + overshoot);
export const easeOutQuart = (t: number) => 1 - (1 - t) ** 4;

// Unit mass spring released from rest, pinned to the final keyframe.
export function springProgress(t: number, stiffness = 260, damping = 22) {
  if (t <= 0 || t >= 1) return clamp(t);
  const a = damping / 2;
  const w = Math.sqrt(Math.abs(stiffness - a * a));
  if (!w) return 1 - Math.exp(-a * t) * (1 + a * t);
  if (stiffness < a * a) {
    return 1 - ((a + w) * Math.exp((w - a) * t) - (a - w) * Math.exp(-(a + w) * t)) / (2 * w);
  }
  return 1 - Math.exp(-a * t) * (Math.cos(w * t) + a / w * Math.sin(w * t));
}

export function staggerProgress(t: number, index: number, total: number, overlap = 0.5) {
  const gap = 1 - clamp(overlap);
  return clamp(t * (1 + Math.max(0, total - 1) * gap) - index * gap);
}

export function resolvePhaseProgress(timeMs: number, durationMs: number, timing: TimingModel): PhaseProgress {
  const { enterMs, holdMs, exitMs, stretchMode } = timing;
  const duration = Math.max(0, durationMs);
  const t = clamp(timeMs, 0, duration);
  const edges = enterMs + exitMs;
  const scale = stretchMode === "scale" && edges + holdMs > 0
    ? duration / (edges + holdMs)
    : edges > duration ? duration / edges : 1;
  const enter = Math.min(duration, enterMs * scale);
  const hold = stretchMode === "scale" && edges + holdMs > 0
    ? holdMs * scale : Math.max(0, duration - edges);
  const exitStart = exitMs === 0 ? duration : Math.min(duration, enter + hold);
  const cycle = Math.max(400, holdMs);
  const inHold = t >= enter && t < exitStart;
  return {
    phase: t < enter ? "enter" : inHold ? "hold" : "exit",
    rawProgress: duration ? t / duration : 0,
    enterProgress: clamp(invLerp(0, enter, t)),
    holdProgress: inHold && stretchMode === "loop"
      ? ((t - enter) % cycle) / cycle : clamp(invLerp(enter, exitStart, t)),
    exitProgress: clamp(invLerp(exitStart, duration, t)),
    effectiveEnterMs: enter, effectiveHoldMs: hold, effectiveExitMs: exitMs * scale,
  };
}

export function formatTimecode(ms: number): string {
  const cs = Math.round(Math.max(0, ms) / 10);
  const pad = (n: number) => String(n).padStart(2, "0");
  return pad(Math.floor(cs / 6000)) + ":" + pad(Math.floor(cs / 100) % 60) + "." + pad(cs % 100);
}
