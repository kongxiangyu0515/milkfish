import { assertTimeline } from "./asr";

export const V6_MASTERS = ["freeform-wealth-canvas", "editorial-mark-studio", "obsidian-kpi-pro"] as const;
export interface V6Layout {
  master: typeof V6_MASTERS[number];
  presenterForm: "full" | "circle-pip" | "soft-background" | "absent";
  containerKind: "canvas" | "evidence-window" | "terminal" | "glass-split" | "capsule" | "none";
  cardType: "diagram" | "excerpt" | "metric" | "comparison" | "keyword" | "none";
  anchor: "left" | "center" | "right";
  framing: "wide" | "medium" | "close";
}

interface Window { startMs: number; endMs: number; demoteAtMs: number }
export type V6LayoutShot = V6Layout & Window;
type Diagnostic = { severity: "blocking"; index: number; code: string };

// Retain the full-film cap for sparse timelines. Once four actual cards
// appear, presenter-only footage cannot dilute a repeated card type.
function cardLimit(total: number, cards: number) {
  return total < 4 ? Infinity : Math.floor((cards >= 4 ? cards : total) / 3);
}

// demoteAtMs is the first clean frame, not the start of an exit animation.
// Gaps and the unoccupied tail are full-frame presenter footage.
export function auditV6Layouts(shots: readonly V6LayoutShot[], durationMs: number) {
  const blocking: Diagnostic[] = [];
  const fail = (index: number, code: string) => blocking.push({ severity: "blocking", index, code });
  const counts = new Map<string, number>();
  const limit = cardLimit(shots.length, shots.filter(s => s.cardType !== "none").length);
  let occupied = 0;
  if (!Number.isSafeInteger(durationMs) || durationMs <= 0) fail(-1, "duration");
  try { assertTimeline(shots); } catch { fail(-1, "timeline"); }
  shots.forEach((s, i) => {
    const prev = shots[i - 1];
    if (s.endMs > durationMs || !Number.isSafeInteger(s.demoteAtMs) ||
        s.demoteAtMs < s.startMs || s.demoteAtMs > s.endMs) fail(i, "demotion");
    occupied += s.demoteAtMs - s.startMs;
    if (prev && (s.master === prev.master || s.anchor === prev.anchor || s.framing === prev.framing))
      fail(i, "adjacent");
    if (s.cardType === "none") {
      if (s.presenterForm !== "full" || s.containerKind !== "none" || s.demoteAtMs !== s.startMs)
        fail(i, "dirty-presenter");
      return;
    }
    if (s.containerKind === "none" || s.demoteAtMs === s.startMs) fail(i, "missing-card");
    if (prev && prev.cardType !== "none" && (prev.containerKind === s.containerKind ||
        prev.cardType === s.cardType || prev.presenterForm === s.presenterForm)) fail(i, "adjacent-card");
    if (shots.slice(Math.max(0, i - 2), i).some(p =>
      p.presenterForm === s.presenterForm && p.containerKind === s.containerKind)) fail(i, "repeat-layout");
    const n = (counts.get(s.cardType) ?? 0) + 1;
    counts.set(s.cardType, n);
    if (n > limit) fail(i, "card-share");
  });
  const cleanTalkingHeadRatio = durationMs > 0 ? (durationMs - occupied) / durationMs : 0;
  if (cleanTalkingHeadRatio < .3) fail(-1, "clean-time");
  return { blocking, cleanTalkingHeadRatio };
}

const variants = [
  ["canvas", "diagram", "soft-background"],
  ["evidence-window", "excerpt", "circle-pip"],
  ["terminal", "metric", "absent"],
  ["glass-split", "comparison", "circle-pip"],
  ["capsule", "keyword", "full"],
] as const;

export interface V6LayoutRequest {
  startMs: number;
  endMs: number;
  preferredCard?: V6Layout["cardType"];
  allowedContainers?: readonly V6Layout["containerKind"][];
}

export function balanceV6Layouts(requests: readonly V6LayoutRequest[], durationMs: number) {
  const total = requests.reduce((sum, r) => sum + (r.preferredCard === "none" ? 0 : r.endMs - r.startMs), 0);
  const fraction = total ? Math.min(1, durationMs * .7 / total) : 0;
  const spans = requests.map(r => r.preferredCard === "none" ? 0 : Math.floor((r.endMs - r.startMs) * fraction));
  const limit = cardLimit(requests.length, spans.filter(span => span > 0).length);
  const shots: V6LayoutShot[] = [];
  const counts = new Map<string, number>();
  const issues: Diagnostic[] = [];
  requests.forEach(({ startMs, endMs, preferredCard, allowedContainers }, index) => {
    const slot = index % 3;
    const base = { startMs, endMs, master: V6_MASTERS[slot]!,
      anchor: (["left", "right", "center"] as const)[slot]!,
      framing: (["wide", "close", "medium"] as const)[slot]! };
    const span = spans[index]!;
    const eligible = variants.filter(([kind, card]) =>
      (!allowedContainers || allowedContainers.includes(kind)) &&
      !shots.slice(-2).some(p => p.containerKind === kind) &&
      (counts.get(card) ?? 0) < limit);
    const variant = eligible.find(v => v[1] === preferredCard) ?? eligible[0];
    if (preferredCard === "none" || !span || !variant) {
      if (preferredCard !== "none" && span && !variant)
        issues.push({ severity: "blocking", index, code: "no-alternative" });
      shots.push({ ...base, presenterForm: "full", containerKind: "none", cardType: "none", demoteAtMs: startMs });
      return;
    }
    const [containerKind, cardType, defaultForm] = variant;
    const prev = shots.at(-1);
    // Evidence and comparison both prefer PiP. Preserve the requested
    // container while rotating the presenter even on constrained timelines.
    const presenterForm = prev && prev.cardType !== "none" && prev.presenterForm === defaultForm
      ? (defaultForm === "absent" ? "soft-background" : "absent") : defaultForm;
    counts.set(cardType, (counts.get(cardType) ?? 0) + 1);
    shots.push({ ...base, presenterForm, containerKind, cardType, demoteAtMs: startMs + span });
  });
  const audit = auditV6Layouts(shots, durationMs);
  return { shots, ...audit, blocking: [...issues, ...audit.blocking] };
}
