import type { ShotV5Directive, TableFocusStep } from "./v5-contract";
import type { CompiledShot } from "@milkfish/schema";

export interface TimingProfile {
  enterMs?: number;
  holdMs?: number;
  exitMs?: number;
  staggerMs?: number;
  preRollMs?: number;
}

export type ShotClock = Pick<CompiledShot, "startMs" | "endMs"> & { timingProfile?: TimingProfile };

export const DEFAULT_PRE_ROLL_MS = 90;
export const DEFAULT_ENTER_MS = 420;
export const DEFAULT_EXIT_MS = 680;
export const MIN_EXIT_MS = 600;
export const MAX_EXIT_MS = 750;

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const easeOutCubic = (u: number) => 1 - (1 - clamp01(u)) ** 3;
export const easeInCubic = (u: number) => clamp01(u) ** 3;
export const easeOutQuart = (u: number) => 1 - (1 - clamp01(u)) ** 4;
export const easeInQuart = (u: number) => clamp01(u) ** 4;
export const easeInOutCubic = (u: number) => {
  const t = clamp01(u);
  return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
};
export const easeOutExpo = (u: number) => {
  const t = clamp01(u);
  return t >= 1 ? 1 : 1 - 2 ** (-10 * t);
};
export const easeOutBack = (u: number, overshoot = 1.55) => {
  const t = clamp01(u);
  const c3 = overshoot + 1;
  return 1 + c3 * (t - 1) ** 3 + overshoot * (t - 1) ** 2;
};

/**
 * Pure deterministic analytical damped harmonic oscillator.
 * Produces crisp commercial overshoot and settles cleanly to 1.0.
 */
export function springProgress(ageMs: number, stiffness = 280, damping = 20): number {
  if (ageMs <= 0) return 0;
  const t = ageMs / 1000;
  const omega = Math.sqrt(Math.max(1, stiffness));
  const zeta = damping / (2 * omega);
  if (zeta < 0.999) {
    const wd = omega * Math.sqrt(1 - zeta * zeta);
    const decay = Math.exp(-zeta * omega * t);
    const val = 1 - decay * (Math.cos(wd * t) + (zeta / Math.sqrt(1 - zeta * zeta)) * Math.sin(wd * t));
    return decay < 0.0015 ? 1 : val;
  }
  const decay = Math.exp(-omega * t);
  const val = 1 - decay * (1 + omega * t);
  return decay < 0.0015 ? 1 : val;
}

/**
 * Quantizes hold-phase timestamps (default 12 fps) for Vox-style handcrafted
 * micro-motion while keeping SVG frame deduplication (linkSync) fast.
 */
export function quantizeMs(ms: number, targetFps = 12): number {
  const step = 1000 / Math.max(1, targetFps);
  return Math.floor(Math.max(0, ms) / step) * step;
}

/** Vox highlighter brush sweep: fast start, smooth brake over ~360 ms. */
export function highlighterSweep(ageMs: number, startMs = 140, durationMs = 360): number {
  if (ageMs <= startMs) return 0;
  return easeOutQuart((ageMs - startMs) / Math.max(1, durationMs));
}

export interface StampDropState {
  opacity: number;
  scale: number;
  shakeX: number;
  shakeY: number;
}

/**
 * Heavy stamp slam (2.15 -> 1.00 with easeInQuart impact + micro-bounce)
 * plus a deterministic 4-frame decaying container shake.
 */
export function stampDropState(ageMs: number, startMs = 380, durationMs = 240): StampDropState {
  const local = ageMs - startMs;
  if (local <= 0) return { opacity: 0, scale: 2.15, shakeX: 0, shakeY: 0 };
  const opacity = clamp01(local / 70);
  const slamMs = durationMs * 0.46;
  let scale = 1;
  if (local < slamMs) {
    scale = 2.15 - 1.15 * easeInQuart(local / slamMs);
  } else if (local < durationMs) {
    const b = clamp01((local - slamMs) / (durationMs - slamMs));
    scale = 1 - 0.045 * Math.sin(b * Math.PI) * (1 - b);
  }
  const shakeAge = local - slamMs;
  let shakeX = 0;
  let shakeY = 0;
  if (shakeAge >= 0 && shakeAge <= 135) {
    const k = clamp01(shakeAge / 135);
    const amp = 1 - k;
    shakeX = Number((Math.sin(k * Math.PI * 3.5) * 4.5 * amp).toFixed(2));
    shakeY = Number((Math.cos(k * Math.PI * 4.0) * 3.5 * amp).toFixed(2));
  }
  return { opacity, scale: Number(scale.toFixed(4)), shakeX, shakeY };
}

export interface OdometerSlot {
  char: string;
  isDigit: boolean;
  /** Vertical digit offset in [0..target + turns*10] for vertical strip translation. */
  scrollPos: number;
  targetDigit: number;
}

/**
 * Exponential-deceleration KPI odometer (550-700 ms).
 * Signs, decimals, and commas stay locked in place so there is zero horizontal jitter.
 */
export function odometerDigits(valueStr: string, ageMs: number, durationMs = 620): OdometerSlot[] {
  const chars = Array.from(valueStr);
  const u = easeOutExpo(clamp01(ageMs / Math.max(1, durationMs)));
  let digitIdx = 0;
  return chars.map(char => {
    if (!/^\d$/.test(char)) {
      return { char, isDigit: false, scrollPos: 0, targetDigit: 0 };
    }
    const target = Number(char);
    // Higher digits roll slightly fewer integer revolutions than trailing digits
    // so scrollPos % 10 ALWAYS locks precisely onto the target digit at u = 1.
    const turns = digitIdx === 0 ? 1 : digitIdx === 1 ? 2 : 3;
    digitIdx++;
    const totalTravel = turns * 10 + target;
    return {
      char,
      isDigit: true,
      scrollPos: Number((totalTravel * u).toFixed(4)),
      targetDigit: target,
    };
  });
}

export interface CurveDrawState {
  progress: number;
  dashOffset: number;
  areaRatio: number;
}

/** Normalized pathLength=1000 curve stroke growth with synced area clip ratio. */
export function curveDrawProgress(ageMs: number, startMs = 220, durationMs = 1100): CurveDrawState {
  const progress = ageMs <= startMs ? 0 : easeOutQuart((ageMs - startMs) / Math.max(1, durationMs));
  return {
    progress: Number(progress.toFixed(4)),
    dashOffset: Number((1000 * (1 - progress)).toFixed(2)),
    areaRatio: Number(progress.toFixed(4)),
  };
}

const bounded = (n: number | undefined, fallback: number, min: number, max: number) =>
  Number.isFinite(n) ? Math.min(max, Math.max(min, n!)) : fallback;

/**
 * V4 Cinematic Motion Clock:
 * - Visual pre-roll (-90 ms) so spring peak lands on spoken emphasis
 * - Analytical spring entrance with subtle overshoot
 * - Quantized hold-phase micro-motion (12 fps) for ambient life + fast frame dedup
 * - Graceful 600-750 ms easeOutCubic slow fade-out with gentle 12 px downward sink
 */
export function motion(shot: ShotClock, ms: number, directive?: Pick<ShotV5Directive,"rhythmTier"|"isRiskOrNegative">) {
  const tier = directive?.isRiskOrNegative ? "calm-risk" : directive?.rhythmTier;
  const [duration,k,d,sink] = tier ? ({
    "punch-kpi":[300,280,20,14], "steady-data":[320,240,24,14],
    "crisp-sticker":[220,300,20,8], "editorial-paper":[340,220,22,18],
    "calm-risk":[320,240,24,10],
  } as const)[tier] : [420,280,20,13] as const;
  const profile = shot.timingProfile;
  const preRollMs = tier === "crisp-sticker" ? 60 : bounded(profile?.preRollMs, DEFAULT_PRE_ROLL_MS, 0, 140);
  const visualStartMs = Math.max(0, shot.startMs - preRollMs);
  const totalSpan = Math.max(1, shot.endMs - visualStartMs);

  const reqEnter = tier ? duration : bounded(profile?.enterMs, DEFAULT_ENTER_MS, 280, 520);
  const reqExit = bounded(profile?.exitMs, DEFAULT_EXIT_MS, MIN_EXIT_MS, MAX_EXIT_MS);
  // Prioritize the full slow fade whenever the shot can accommodate it.
  let enterMs: number;
  let exitMs: number;
  if (totalSpan >= reqEnter + reqExit) {
    enterMs = reqEnter;
    exitMs = reqExit;
  } else if (totalSpan >= MIN_EXIT_MS + 160) {
    exitMs = Math.min(reqExit, Math.max(MIN_EXIT_MS, totalSpan - 220));
    enterMs = Math.max(160, totalSpan - exitMs);
  } else {
    exitMs = totalSpan >= MIN_EXIT_MS ? MIN_EXIT_MS : Number((totalSpan * 0.72).toFixed(2));
    enterMs = Math.max(1, totalSpan - exitMs);
  }
  const fit = clamp01(enterMs / reqEnter);
  const holdMs = Math.max(0, totalSpan - enterMs - exitMs);

  const age = ms - visualStartMs;
  const enterU = clamp01(age / Math.max(1, enterMs));
  const exitRaw = clamp01((age - (totalSpan - exitMs)) / Math.max(1, exitMs));
  const out = easeOutCubic(exitRaw);

  const spring = tier === "calm-risk" ? easeOutCubic(enterU) : tier === "crisp-sticker" ? easeOutBack(enterU,1.8) : springProgress(Math.max(0, age), k, d);
  const enterOpacity = easeOutCubic(clamp01(age / Math.max(1, enterMs * 0.48)));
  const opacity = Number((enterOpacity * (1 - out)).toFixed(4));

  const enterY = (tier ? 16 : 26) * (1 - spring);
  const sinkY = Number((sink * out).toFixed(2));
  const y = Number((enterY + sinkY).toFixed(2));

  const enterScale = 1 - (tier === "crisp-sticker" ? .2 : .06) * (1 - spring);
  const scale = Number((enterScale - (tier === "punch-kpi" ? .03 : .02) * out).toFixed(4));

  const stagger = bounded(profile?.staggerMs, 115, 80, 150) * fit;
  const beat = bounded(profile?.holdMs, 2600, 1800, 6000);
  const holdAge = Math.max(0, age - enterMs);
  const qHold = quantizeMs(holdAge, 12);
  const light = Number((0.5 - 0.5 * Math.cos((2 * Math.PI * qHold) / beat)).toFixed(3));
  const breathY = tier === "calm-risk" ? 0 : Number((Math.sin((Math.PI * qHold) / 1100) * 2.0 * (1 - out)).toFixed(2));

  const shimmer = tier === "punch-kpi" ? sweep(age-1520) : -1;

  // Reveal circular PiP once background is solid, cover gently before fade-out.
  const camIn = easeOutCubic(clamp01((age - enterMs * 0.65) / 220));
  const camOut = easeOutCubic(clamp01((totalSpan - exitMs - age) / 260));
  const camera = Number((camIn * camOut).toFixed(4));

  return {
    preRollMs,
    visualStartMs,
    enterMs,
    exitMs,
    holdMs,
    age,
    enter: enterU,
    exit: out,
    opacity,
    y,
    sinkY,
    scale,
    light,
    breathY,
    shimmer,
    camera,
    transform: (pivotY: number, extraX = 0, extraY = 0) =>
      `translate(${(490 + extraX).toFixed(2)} ${(pivotY + y + extraY).toFixed(2)}) scale(${scale}) translate(-490 ${-pivotY})`,
    item: (i: number) => {
      const itemAge = age - i * stagger;
      if (itemAge <= 0) return 0;
      return Number(easeOutCubic(clamp01(itemAge / (enterMs * 0.72))).toFixed(4));
    },
    itemSpring: (i: number) => {
      const itemAge = age - i * stagger;
      return itemAge <= 0 ? 0 : Number(springProgress(itemAge, 260, 21).toFixed(4));
    },
    highlighter: (delayMs = 140, durMs = 360) => Number(highlighterSweep(age, delayMs, durMs).toFixed(4)),
    stamp: (delayMs = 380, durMs = 240) => stampDropState(age, delayMs, durMs),
    curve: (delayMs = 220, durMs = 1100) => curveDrawProgress(age, delayMs, durMs),
  };
}

export function cameraInterval(shot: ShotClock) {
  const { visualStartMs, enterMs, exitMs } = motion(shot, shot.startMs);
  return {
    startMs: Math.round(visualStartMs + enterMs * 0.5),
    endMs: Math.max(Math.round(visualStartMs + enterMs * 0.5) + 34, Math.round(shot.endMs - exitMs * 0.85)),
  };
}

export interface PunchInterval {
  startMs: number;
  endMs: number;
  scale: number;
  anchorX?: number;
  anchorY?: number;
}

/**
 * Generates deterministic subtle camera punch-in windows (1.00 -> 1.06)
 * for live talking-head overlay shots so the footage breathes cinematically.
 */
export function punchIntervals(
  shots: readonly CompiledShot[],
  isEligible: (shot: CompiledShot) => boolean,
): PunchInterval[] {
  const intervals: PunchInterval[] = [];
  for (const shot of shots) {
    if (!isEligible(shot)) continue;
    const startMs = Math.max(0, shot.startMs - DEFAULT_PRE_ROLL_MS);
    const endMs = shot.endMs;
    if (endMs - startMs < 1400) continue;
    if (intervals.length && startMs < intervals[intervals.length - 1]!.endMs + 400) continue;
    intervals.push({ startMs, endMs, scale: 1.06 });
  }
  return intervals;
}

export const sweep = (ms: number) => ms < 0 || ms > 520 ? -1 : easeInOutCubic(ms / 520);
export const wordBounceScale = (ms:number,start:number) => {
  const u=clamp01((ms-start+30)/220);
  return 1 + .12*easeOutBack(u,1.6) + .03*Math.sin(Math.PI*u);
};
export const loupePanOffset = (age:number) => 4*easeOutCubic(age/1100);
export function tableFocusProgress(age:number, schedule:TableFocusStep[], rowCount = schedule.length) {
  let position=schedule[0]?.rowIndex ?? 0;
  for (const step of schedule) {
    if (step.atMs>age) break;
    position+=(step.rowIndex-position)*springProgress(Math.min(300,age-step.atMs),220,22);
    if(age-step.atMs>=300) position=step.rowIndex;
  }
  return Math.max(0, Math.min(rowCount - 1, position));
}
