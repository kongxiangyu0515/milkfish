import { describe, expect, it } from "vitest";
import { FANCY_FAMILY_KEYS, PALETTE_TOKEN_KEYS } from "@milkfish/schema";
import { REGISTRY } from "../index";

// Pack 27: career growth, civil-service / postgraduate exam prep, language
// learning, mental models and efficiency note-taking.
const TYPOGRAPHY_IDS = [
  "ft16-interview-must-ask-question", "ft16-interview-answer-structure", "ft16-resume-red-line-mark",
  "ft16-resume-keyword-hit", "ft16-salary-anchor-quote", "ft16-upward-quote-gold",
  "ft16-report-conclusion-first", "ft16-weekly-report-template", "ft16-boss-question-response",
  "ft16-promotion-case-line", "ft16-exam-highlight-glow", "ft16-exam-countdown-sprint",
  "ft16-wrong-answer-review", "ft16-civil-policy-term", "ft16-essay-framework-outline",
  "ft16-words-root-split", "ft16-shadowing-sentence", "ft16-listening-signal-word",
  "ft16-speaking-output-check", "ft16-mental-model-frame", "ft16-first-principle-breakdown",
  "ft16-cognition-breakthrough-big", "ft16-inversion-thinking-line", "ft16-system-loop-note",
  "ft16-time-four-quadrant", "ft16-review-three-questions", "ft16-habit-streak-progress",
  "ft16-quick-note-takeaway",
] as const;
const STICKER_IDS = [
  "st16-keypoint-red-star", "st16-wrongbook-sticky", "st16-interview-pass-stamp",
  "st16-career-ladder-mark", "st16-mindmap-node-mark", "st16-review-check-badge",
  "st16-timer-tomato-sticker", "st16-notebook-clip-mark", "st16-recite-highlight-tab",
  "st16-cognition-break-bolt", "st16-checkin-full-badge", "st16-knowledge-pouch-label",
] as const;

const CJK = /[\u3400-\u9fff]/;
const LATIN = /[A-Za-z]/;
const SFX = ["impact-boom", "pop", "whoosh", "ding"];
const TOKENS = new Set<string>(PALETTE_TOKEN_KEYS);
const FINANCIAL_PROMISE = /保本保息|稳赚不赔|保证收益|guaranteed returns?|guaranteed-return/i;
const typography = REGISTRY.assets!.typography;
const stickers = REGISTRY.assets!.stickers;
const zhOnly = (value: string) => {
  expect(value).toMatch(CJK);
  expect(value).not.toMatch(LATIN);
};
const checkDirection = (item: { nameZh: string; descriptionZh: string; scenario: string; tags: string[];
  family: string; sfxHint: string; recommendedDurationMs: number; slots: Record<string, string> }) => {
  zhOnly(item.nameZh);
  zhOnly(item.descriptionZh);
  zhOnly(item.scenario);
  for (const tag of item.tags) {
    expect(tag.trim().length).toBeGreaterThan(0);
    expect(tag).not.toMatch(LATIN);
  }
  expect(FANCY_FAMILY_KEYS).toContain(item.family as (typeof FANCY_FAMILY_KEYS)[number]);
  expect(SFX).toContain(item.sfxHint);
  expect(item.recommendedDurationMs).toBeGreaterThanOrEqual(1200);
  expect(Object.keys(item.slots).length).toBeGreaterThan(0);
  // Slot hints may name palette tokens (`accent`, `danger` …), so they only
  // need Chinese guidance text, not a Latin-free string.
  for (const value of Object.values(item.slots)) {
    expect(value.trim().length).toBeGreaterThan(0);
    expect(value).toMatch(CJK);
  }
};

describe("Pack 27 career, exam and growth assets", () => {
  it("registers 28 typography and 12 stickers under the ft16 / st16 prefixes only", () => {
    expect(new Set(TYPOGRAPHY_IDS).size).toBe(28);
    expect(new Set(STICKER_IDS).size).toBe(12);
    for (const id of TYPOGRAPHY_IDS) expect(typography.some(item => item.id === id), id).toBe(true);
    for (const id of STICKER_IDS) expect(stickers.some(item => item.id === id), id).toBe(true);
    expect(typography.filter(item => item.id.startsWith("ft16-")).map(item => item.id).sort())
      .toEqual([...TYPOGRAPHY_IDS].sort());
    expect(stickers.filter(item => item.id.startsWith("st16-")).map(item => item.id).sort())
      .toEqual([...STICKER_IDS].sort());
  });

  it.each(TYPOGRAPHY_IDS)("%s keeps pure Chinese copy and token-only styling", id => {
    const item = typography.find(entry => entry.id === id)!;
    checkDirection(item);
    zhOnly(item.sample);
    expect(item.nameZh.length).toBeLessThanOrEqual(14);
    expect(item.group === "headline" || item.group === "caption").toBe(true);
    for (const key of ["fill", "background", "accent"] as const) expect(TOKENS.has(item.textStyle[key])).toBe(true);
    const copy = JSON.stringify(item);
    expect(copy).not.toMatch(/#[0-9a-f]{3,8}|rgba?\(|hsla?\(/i);
    expect(copy).not.toMatch(FINANCIAL_PROMISE);
  });

  it.each(STICKER_IDS)("%s stays a focus or pointer vector sticker with pure Chinese copy", id => {
    const item = stickers.find(entry => entry.id === id)!;
    checkDirection(item);
    expect(item.group === "focus" || item.group === "pointer").toBe(true);
    expect(["arrow", "ring", "corners", "frame", "flag"]).toContain(item.vector.shape);
    expect(TOKENS.has(item.vector.stroke)).toBe(true);
    expect(TOKENS.has(item.vector.highlight)).toBe(true);
    const copy = JSON.stringify(item);
    expect(copy).not.toMatch(/#[0-9a-f]{3,8}|rgba?\(|hsla?\(/i);
    expect(copy).not.toMatch(FINANCIAL_PROMISE);
  });

  it("exposes every new preset through the semantic index", () => {
    for (const [domain, ids] of [["typography", TYPOGRAPHY_IDS], ["stickers", STICKER_IDS]] as const) {
      for (const id of ids) {
        expect(REGISTRY.assets!.semanticIndex.some(entry => entry.domain === domain && entry.id === id), id).toBe(true);
      }
    }
  });
});