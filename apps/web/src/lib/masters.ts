import { V6_MASTERS, V6FactError, verifyNumbers, v6Calm, v6NumericFacts } from "@milkfish/director";
import type { StoryboardSpec } from "@milkfish/schema";

export const masters = ["auto", ...V6_MASTERS] as const;
export type Master = typeof masters[number];
export const masterLabels = {
  auto: "智能轮换",
  "freeform-wealth-canvas": "无边金融白板",
  "editorial-mark-studio": "编辑部证据窗",
  "obsidian-kpi-pro": "黑曜石数据大屏",
} as const;

export function masterOf(id: string) {
  return V6_MASTERS.find(master => master === id);
}

export function styleBoard(board: StoryboardSpec, master: Master): StoryboardSpec {
  return {
    ...board,
    paletteId: master === "auto" ? V6_MASTERS[0] : master,
    shots: board.shots.map(({ paletteOverrideId, ...shot }, i) =>
      master === "auto" ? { ...shot, paletteOverrideId: V6_MASTERS[i % V6_MASTERS.length] } : shot),
  };
}

export function isRotation(board: StoryboardSpec) {
  return board.paletteId === V6_MASTERS[0] && board.shots.length > 0 &&
    board.shots.every((s, i) => s.paletteOverrideId === V6_MASTERS[i % V6_MASTERS.length]);
}

export type ShotEdit = { source: string; numberLabel?: string; showBadge?: boolean };

export function hasNumber(value: string) {
  return /\p{N}/u.test(value.normalize("NFKC"));
}

// Letter boundaries also cover adjacent digits (MAX12%), hyphenated
// denials and mixed-language scripts, without matching "no" in "notable".
const denial = /(?:^|[^a-z])(?:no|not|non|never|cannot|[a-z]+n['’‘ʼ]t|without|neither|nor|(?:un|non)guaranteed)(?![a-z])/i;
const bound = /(?:^|[^a-z])(?:up\s+to|at\s+(?:most|least)|less\s+than|more\s+than|below|under|over|above|max(?:imum)?|min(?:imum)?|approx(?:imately)?|capped|limit(?:ed)?)(?![a-z])/i;
const caution = /(?:^|[^a-z])(?:projected|estimated|risks?|loss(?:es)?|zero|negative|decline|drop|disclaimer|illustrative|hypothetical)(?![a-z])/i;
// Keep a zero rate with its claim, without treating the end of 10% or 1.0% as zero.
const zeroRate = /(?<!\d)(?<!\d[.,])0+(?:[.,]0+)?\s*(?:%|percent\b)/i;
const zeroGuarantee = /\bguarantee(?:d|s)?\s*(?:(?:[:=]|is|of)\s*)?0+(?:[.,]0+)?(?!\d|[.,]\d)/i;
function qualified(source: string) {
  const text = source.normalize("NFKC");
  return /最高|最低|至少|至多|最多|高[达達]|低至/.test(text) ||
    denial.test(text) || bound.test(text) || caution.test(text) || zeroRate.test(text) || zeroGuarantee.test(text);
}

// NFKC turns 1² and ⑫ into 12. Reject those glyphs on both sides before
// comparison, including symbols that expand into digits and keycap marks.
function ambiguousNumber(text: string) {
  const rest = text.replace(/[0-9０-９]/g, "");
  return /[\p{N}\u20dd\u20e3]/u.test(rest) || /[0-9]/.test(rest.normalize("NFKC"));
}

export function verifyStudioText(source: string, value: string, field = "text") {
  if (ambiguousNumber(source) || ambiguousNumber(value)) throw new V6FactError(field);
  verifyNumbers(source, value, field, qualified(source));
}

export function invalidNarration(source: string | undefined, caption: string) {
  // Drafts without a snapshot use the current narration as their source.
  if (!source && !caption) return false;
  try { verifyStudioText(source?.trim() || caption, caption, "caption"); return false; }
  catch { return true; }
}

export function invalidInlineEdit(source: string, previous: string, value: string, numeric: boolean) {
  // Non-financial design copy can still be freely edited. A disclaimer in
  // the field itself must survive even if it isn't in the spoken sentence.
  if (previous === value) return false;
  try {
    if (qualified(previous) || v6Calm(previous)) verifyStudioText(previous, value);
    if (numeric || qualified(source) || v6Calm(source) || ambiguousNumber(value)) verifyStudioText(source, value);
    return false;
  } catch { return true; }
}

export function checkedLabel(source: string, value: string) {
  if (!v6NumericFacts(value.normalize("NFKC")).length || value.length > 80) throw Error("UNVERIFIED_FACT");
  verifyStudioText(source, value, "numberLabel");
  return value;
}
