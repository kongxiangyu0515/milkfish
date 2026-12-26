import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PaletteSpecSchema, StickerSchema, TypographySchema } from "@milkfish/schema";
import { REGISTRY, OverlayArt } from "../index";
import neutral from "../palettes/wireframe-neutral.json";
import dark from "../palettes/tech-obsidian.json";

// Pack 19 adds variety-show, plot-twist, interview, history, and book-breakdown
// fancy text plus its sticker set. The registry schema already validates shape;
// this suite locks the pack's editorial contract: exact ids, pure Chinese copy,
// explicit selection-dictionary fields, and palette-token-only paints.

const TYPOGRAPHY_IDS = [
  "ft11-ancient-quote-vertical", "ft11-archive-dossier-reveal", "ft11-audience-vote-result",
  "ft11-book-keypoint-numbered", "ft11-book-original-excerpt", "ft11-book-quote-highlighter",
  "ft11-case-clue-dossier-strip", "ft11-catchphrase-bounce-pop", "ft11-chapter-story-transition",
  "ft11-character-relation-label", "ft11-danmaku-roast-flood", "ft11-duo-dialogue-split",
  "ft11-dynasty-change-seal", "ft11-ending-reflection-blank", "ft11-golden-quote-signature",
  "ft11-guest-nameplate-intro", "ft11-history-era-year", "ft11-hype-moment-warning",
  "ft11-inner-monologue-brackets", "ft11-interview-answer-key", "ft11-interview-big-question",
  "ft11-laugh-track-caption", "ft11-plot-twist-blackout", "ft11-segment-break-card",
  "ft11-story-timeline-narration", "ft11-trivia-curious-question", "ft11-variety-corner-bug",
  "ft11-variety-roast-burst",
];

const STICKER_IDS = [
  "st11-behind-scenes-note", "st11-bookmark-tassel", "st11-bulb-inspiration",
  "st11-chapter-scroll-corner", "st11-dialogue-speech-bubble", "st11-era-postage-stamp",
  "st11-high-energy-red-card", "st11-key-point-red-star", "st11-loupe-clue-mark",
  "st11-melon-watch-tag", "st11-question-exclaim-badge", "st11-twist-lightning-mark",
];

const CJK = /[\u3400-\u9fff]/;
const LATIN = /[A-Za-z]/;
const PALETTES = [PaletteSpecSchema.parse(neutral), PaletteSpecSchema.parse(dark)];

const typography = REGISTRY.assets!.typography.filter(item => item.id.startsWith("ft11-"));
const stickers = REGISTRY.assets!.stickers.filter(item => item.id.startsWith("st11-"));

describe("Pack 19 variety, twist, interview and book fancy text assets", () => {
  it("registers exactly the 28 fancy text and 12 sticker presets once", () => {
    expect(typography).toHaveLength(28);
    expect(stickers).toHaveLength(12);
    expect(new Set(typography.map(item => item.id))).toEqual(new Set(TYPOGRAPHY_IDS));
    expect(new Set(stickers.map(item => item.id))).toEqual(new Set(STICKER_IDS));
    expect(typography.map(item => item.group).sort()).toEqual([
      ...Array(15).fill("caption"), ...Array(13).fill("headline"),
    ]);
    expect(new Set(stickers.map(item => item.group))).toEqual(new Set(["focus", "pointer"]));
  });

  it("keeps Chinese names, descriptions, tags, scenarios and samples free of Latin copy", () => {
    for (const item of [...typography, ...stickers]) {
      expect(item.nameZh).toMatch(CJK);
      expect(item.descriptionZh).toMatch(CJK);
      expect(item.scenario).toMatch(CJK);
      expect(item.nameZh).not.toMatch(LATIN);
      expect(item.descriptionZh).not.toMatch(LATIN);
      expect(item.descriptionZh).not.toMatch(/[0-9]/);
      for (const tag of item.tags) {
        expect(tag).toMatch(CJK);
        expect(tag).not.toMatch(LATIN);
      }
      for (const value of Object.values(item.slots)) {
        expect(value).toMatch(CJK);
        expect(value).not.toMatch(LATIN);
      }
    }
    for (const item of typography) {
      expect(item.sample).toMatch(CJK);
      expect(item.sample).not.toMatch(LATIN);
      expect(Array.from(item.sample).length).toBeLessThanOrEqual(18);
    }
  });

  it("carries the full selection dictionary and validates against the strict schemas", () => {
    for (const item of typography) {
      TypographySchema.parse(item);
      expect(item.recommendedDurationMs).toBeGreaterThan(0);
      expect(Object.keys(item.slots).length).toBeGreaterThan(0);
      for (const value of Object.values(item.slots)) expect(value).not.toBe("");
      expect(["impact", "numeric", "emotion", "evidence", "infographic", "navigation"]).toContain(item.family);
      expect(["impact-boom", "pop", "whoosh", "ding"]).toContain(item.sfxHint);
      expect(item.sample).toBe(item.sample.trim());
    }
    for (const item of stickers) {
      StickerSchema.parse(item);
      expect(item.recommendedDurationMs).toBeGreaterThan(0);
      expect(Object.keys(item.slots).length).toBeGreaterThan(0);
      for (const value of Object.values(item.slots)) expect(value).not.toBe("");
    }
    expect(new Set([...typography, ...stickers].map(item => item.family)).size).toBe(6);
  });

  it("renders every preset with palette tokens only at five scrub positions", () => {
    for (const item of [...typography, ...stickers]) {
      for (const palette of PALETTES) {
        const overlay = "vector" in item ? { sticker: item } : { typography: item, text: item.sample };
        for (const timeMs of [0, 600, 1200, 1800, 2400]) {
          const svg = renderToStaticMarkup(
            React.createElement(OverlayArt, { overlay, palette, sample: false, timeMs, durationMs: 2400 }),
          );
          expect(svg).not.toMatch(/NaN|Infinity|undefined/);
          for (const [, paint] of svg.matchAll(/(?:fill|stroke)="([^"]+)"/g)) {
            expect(["none", ...Object.values(palette.tokens)]).toContain(paint);
          }
        }
      }
    }
  });
});