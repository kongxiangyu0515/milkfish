/**
 * Pure deterministic motion, formatting, and CJK-aware text layout utilities.
 * Zero Math.random(), zero Date.now(), zero browser layout measurements.
 */

export function safeNumber(value: number | undefined, fallback = 0): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

export function clamp(value: number, min = 0, max = 1): number {
  const safeVal = safeNumber(value, min);
  const lo = Math.min(safeNumber(min, 0), safeNumber(max, 1));
  const hi = Math.max(safeNumber(min, 0), safeNumber(max, 1));
  return Math.max(lo, Math.min(hi, safeVal));
}

export function lerp(a: number, b: number, t: number): number {
  const safeT = safeNumber(t, 0);
  return safeNumber(a, 0) + (safeNumber(b, 0) - safeNumber(a, 0)) * safeT;
}

export function invLerp(a: number, b: number, value: number): number {
  const sa = safeNumber(a, 0);
  const sb = safeNumber(b, 1);
  const sv = safeNumber(value, sa);
  if (sa === sb) return sv >= sb ? 1 : 0;
  return (sv - sa) / (sb - sa);
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp(invLerp(edge0, edge1, x), 0, 1);
  return t * t * (3 - 2 * t);
}

export function easeOutCubic(t: number): number {
  const u = clamp(t, 0, 1);
  return 1 - (1 - u) ** 3;
}

export function easeOutQuart(t: number): number {
  const u = clamp(t, 0, 1);
  return 1 - (1 - u) ** 4;
}

export function easeOutExpo(t: number): number {
  const u = clamp(t, 0, 1);
  return u >= 1 ? 1 : 1 - 2 ** (-10 * u);
}

export function easeOutBack(t: number, overshoot = 1.45): number {
  const u = clamp(t, 0, 1);
  const c3 = overshoot + 1;
  return 1 + c3 * (u - 1) ** 3 + overshoot * (u - 1) ** 2;
}

export function easeInCubic(t: number): number {
  const u = clamp(t, 0, 1);
  return u ** 3;
}

/**
 * Deterministic damped spring curve anchored at 0 and 1.
 */
export function springProgress(t: number, stiffness = 240, damping = 20): number {
  const u = clamp(t, 0, 1);
  if (u <= 0 || u >= 1) return u;
  const a = damping / 2;
  const disc = stiffness - a * a;
  const w = Math.sqrt(Math.abs(disc));
  if (w < 1e-6) {
    return 1 - Math.exp(-a * u) * (1 + a * u);
  }
  if (disc < 0) {
    return 1 - ((a + w) * Math.exp((w - a) * u) - (a - w) * Math.exp(-(a + w) * u)) / (2 * w);
  }
  return 1 - Math.exp(-a * u) * (Math.cos(w * u) + (a / w) * Math.sin(w * u));
}

export type OverlayPhaseMode = "enter-hold" | "enter-hold-exit";

export interface OverlayTimingInput {
  /** Direct normalized progress in [0, 1]. Takes precedence over timeMs/durationMs. */
  progress?: number;
  /** Current timestamp in milliseconds (used when progress is omitted). */
  timeMs?: number;
  /** Total duration in milliseconds (defaults to 3000 when using timeMs). */
  durationMs?: number;
  /** Whether the overlay stays visible at 1.0 or exits smoothly near the end. */
  phaseMode?: OverlayPhaseMode;
}

export interface ResolvedOverlayTimeline {
  /** Clamped overall progress in [0, 1]. */
  progress: number;
  /** Entrance curve progress in [0, 1] (0..0.28 of timeline). */
  enter: number;
  /** Hold ambient progress in [0, 1]. */
  hold: number;
  /** Exit curve progress in [0, 1] (0 when phaseMode === "enter-hold"). */
  exit: number;
  /** Master visibility envelope in [0, 1]. */
  visibility: number;
  /** Subtle deterministic breathing oscillation in [0, 1] for live polish. */
  pulse: number;
}

export function resolveOverlayTimeline(input: OverlayTimingInput): ResolvedOverlayTimeline {
  const raw =
    typeof input.progress === "number"
      ? clamp(input.progress, 0, 1)
      : clamp(
          safeNumber(input.timeMs, 0) / Math.max(1, safeNumber(input.durationMs, 3000)),
          0,
          1,
        );

  const phaseMode: OverlayPhaseMode = input.phaseMode ?? "enter-hold";
  const enterEnd = 0.28;
  const exitStart = phaseMode === "enter-hold-exit" ? 0.84 : 1;

  const enter = clamp(invLerp(0, enterEnd, raw), 0, 1);
  const hold = clamp(invLerp(enterEnd, exitStart, raw), 0, 1);
  const exit = phaseMode === "enter-hold-exit" ? clamp(invLerp(exitStart, 1, raw), 0, 1) : 0;

  const enterAlpha = easeOutCubic(clamp(enter * 1.45, 0, 1));
  const exitAlpha = 1 - easeInCubic(exit);
  const visibility = clamp(enterAlpha * exitAlpha, 0, 1);
  const pulse = 0.5 + 0.5 * Math.sin(raw * Math.PI * 4);

  return {
    progress: raw,
    enter,
    hold,
    exit,
    visibility,
    pulse,
  };
}

/**
 * Deterministic em-width estimation for mixed Chinese + Latin + numeric strings.
 * Keeps SVG typography layout stable across headless Chromium, Node SSR, and browsers.
 */
export function estimateTextEm(text: string): number {
  let width = 0;
  for (const ch of Array.from(text)) {
    if (/[ilI.,' !|:;·]/.test(ch)) {
      width += 0.36;
    } else if (/[0-9%+\-~≈¥$]/.test(ch)) {
      width += 0.66;
    } else if (/[MWmw]|[^\x00-\x7F]/.test(ch)) {
      width += 1.04;
    } else if (/[A-Z]/.test(ch)) {
      width += 0.78;
    } else {
      width += 0.6;
    }
  }
  return width;
}

export function fitFontSize(text: string, maxWidthPx: number, preferredPx: number, minPx = 14): number {
  const emWidth = Math.max(1, estimateTextEm(text));
  const fitted = Math.min(safeNumber(preferredPx, 24), safeNumber(maxWidthPx, 200) / emWidth);
  return Math.max(safeNumber(minPx, 12), Math.round(fitted * 10) / 10);
}

/**
 * Wraps Chinese and mixed-script copy into balanced lines without orphan single characters.
 */
export function wrapCjkText(text: string, maxEmPerLine: number, maxLines = 3): string[] {
  const limit = Math.max(4, safeNumber(maxEmPerLine, 12));
  const normalized = text.trim();
  if (!normalized) return [];

  const rawLines: string[] = [];
  for (const paragraph of normalized.split(/\r?\n/)) {
    let current = "";
    for (const ch of Array.from(paragraph)) {
      if (current && estimateTextEm(current + ch) > limit) {
        const lastSpace = current.lastIndexOf(" ");
        if (lastSpace > 0 && ch !== " " && estimateTextEm(current.slice(0, lastSpace)) > limit * 0.55) {
          rawLines.push(current.slice(0, lastSpace).trim());
          current = (current.slice(lastSpace + 1) + ch).trimStart();
        } else {
          rawLines.push(current.trim());
          current = ch.trimStart();
        }
      } else {
        current += ch;
      }
    }
    if (current.trim()) rawLines.push(current.trim());
  }

  // Balance a two-line split slightly if the second line is a 1-char CJK orphan.
  if (rawLines.length === 2) {
    const first = Array.from(rawLines[0] ?? "");
    const second = Array.from(rawLines[1] ?? "");
    if (second.length === 1 && first.length >= 4) {
      const moved = first.pop()!;
      rawLines[0] = first.join("");
      rawLines[1] = moved + second.join("");
    }
  }

  if (rawLines.length <= maxLines) return rawLines;
  const clipped = rawLines.slice(0, maxLines);
  const last = clipped[maxLines - 1] ?? "";
  clipped[maxLines - 1] = last.length > 1 ? `${last.slice(0, -1)}…` : `${last}…`;
  return clipped;
}

export function inferDecimalPlaces(value: number): number {
  if (!Number.isFinite(value)) return 0;
  const fixed = value.toFixed(4).replace(/0+$/, "");
  const dot = fixed.indexOf(".");
  if (dot < 0) return 0;
  return Math.min(2, fixed.length - dot - 1);
}

export function formatMetricNumber(
  value: number,
  options: {
    decimals?: number;
    signMode?: "auto" | "always" | "none";
    useGrouping?: boolean;
  } = {},
): string {
  const safeVal = safeNumber(value, 0);
  const decimals = options.decimals ?? inferDecimalPlaces(safeVal);
  const signMode = options.signMode ?? "auto";
  const abs = Math.abs(safeVal);
  const fixed = abs.toFixed(Math.max(0, Math.min(4, Math.round(decimals))));

  let formatted = fixed;
  if (options.useGrouping !== false) {
    const [intPart = "0", fracPart] = fixed.split(".");
    const grouped = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    formatted = fracPart !== undefined ? `${grouped}.${fracPart}` : grouped;
  }

  if (signMode === "none") return formatted;
  if (safeVal < 0) return `-${formatted}`;
  if (safeVal > 0 && signMode === "always") return `+${formatted}`;
  return formatted;
}

export function round2(n: number): number {
  return Math.round(safeNumber(n, 0) * 100) / 100;
}
