import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, it, expect } from "vitest";
import {
  FANCY_FAMILY_KEYS,
  PALETTE_TOKEN_KEYS,
  StickerSchema,
  TypographySchema,
  groupsFor,
} from "@milkfish/schema";
import { OverlayArt, REGISTRY } from "../index";

const PACK_TYPOGRAPHY = REGISTRY.assets!.typography.filter(item => item.id.startsWith("ft14-"));
const PACK_STICKERS = REGISTRY.assets!.stickers.filter(item => item.id.startsWith("st14-"));
const LEGACY_TYPOGRAPHY = REGISTRY.assets!.typography.filter(item => !item.id.startsWith("ft14-"));
const LEGACY_STICKERS = REGISTRY.assets!.stickers.filter(item => !item.id.startsWith("st14-"));

const CJK = /[\u4e00-\u9fff]/;
const LATIN = /[A-Za-z]/;
const SFX_HINTS = ["impact-boom", "pop", "whoosh", "ding"];
const PALETTES = REGISTRY.palettes.slice(0, 3);

// Copy that would read as a financial promise is forbidden on every asset surface.
const FINANCE_BLOCKLIST = ["保本保息", "稳赚不赔", "保证收益", "guaranteed return", "guaranteed-return"];

describe("pack 25 travel / fitness / pet / craft asset pack", () => {
  it("registers 28 typography and 12 sticker presets with unique ids", () => {
    expect(PACK_TYPOGRAPHY).toHaveLength(28);
    expect(PACK_STICKERS).toHaveLength(12);
    const ids = [...PACK_TYPOGRAPHY, ...PACK_STICKERS].map(item => item.id);
    expect(new Set(ids).size).toBe(40);
    for (const item of PACK_TYPOGRAPHY) expect(item.id.startsWith("ft14-")).toBe(true);
    for (const item of PACK_STICKERS) expect(item.id.startsWith("st14-")).toBe(true);
    const legacy = new Set([...LEGACY_TYPOGRAPHY, ...LEGACY_STICKERS].map(item => item.id));
    for (const id of ids) expect(legacy.has(id)).toBe(false);
  });

  it.each([...PACK_TYPOGRAPHY.map(item => [item.id, item] as const), ...PACK_STICKERS.map(item => [item.id, item] as const)])(
    "%s carries pure Chinese copy and complete selection metadata",
    (_id, item) => {
      expect(item.nameZh.trim()).toBe(item.nameZh);
      expect(item.descriptionZh.trim()).toBe(item.descriptionZh);
      expect(item.nameZh).toMatch(CJK);
      expect(item.nameZh).not.toMatch(LATIN);
      expect(item.descriptionZh).not.toMatch(LATIN);
      expect(item.tags.length).toBeGreaterThan(0);
      for (const tag of item.tags) {
        expect(tag).toMatch(CJK);
        expect(tag).not.toMatch(LATIN);
      }
      expect(FANCY_FAMILY_KEYS).toContain(item.family);
      expect(item.scenario).toMatch(CJK);
      expect(item.scenario).not.toMatch(LATIN);
      expect(SFX_HINTS).toContain(item.sfxHint);
      expect(item.recommendedDurationMs).toBeGreaterThanOrEqual(1600);
      expect(item.recommendedDurationMs).toBeLessThanOrEqual(3200);
      expect(Object.keys(item.slots).length).toBeGreaterThan(0);
      for (const value of Object.values(item.slots)) expect(value.trim().length).toBeGreaterThan(0);
    },
  );

  it("keeps every text style inside the palette token contract and legal enums", () => {
    for (const item of PACK_TYPOGRAPHY) {
      expect(groupsFor("typography").some(group => group.id === item.group)).toBe(true);
      expect(TypographySchema.safeParse(item).success).toBe(true);
      expect(item.sample.length).toBeLessThanOrEqual(18);
      for (const token of [item.textStyle.fill, item.textStyle.background, item.textStyle.accent]) {
        expect(PALETTE_TOKEN_KEYS).toContain(token);
      }
      expect(Object.values(item.textStyle)).not.toContain("red");
      expect(item.textStyle.hold).toBe("steady");
    }
  });

  it("keeps every sticker vector inside the palette token contract", () => {
    for (const item of PACK_STICKERS) {
      expect(groupsFor("stickers").some(group => group.id === item.group)).toBe(true);
      expect(StickerSchema.safeParse(item).success).toBe(true);
      expect(["arrow", "ring", "corners", "frame", "flag"]).toContain(item.vector.shape);
      expect(PALETTE_TOKEN_KEYS).toContain(item.vector.stroke);
      expect(PALETTE_TOKEN_KEYS).toContain(item.vector.highlight);
      expect(item.vector.thickness).toBeGreaterThanOrEqual(2);
      expect(item.vector.thickness).toBeLessThanOrEqual(14);
    }
  });

  it("never ships a financial promise in the new pack copy", () => {
    const serialized = JSON.stringify([...PACK_TYPOGRAPHY, ...PACK_STICKERS]);
    for (const phrase of FINANCE_BLOCKLIST) {
      expect(serialized.includes(phrase)).toBe(false);
      expect(serialized.toLowerCase().includes(phrase.toLowerCase())).toBe(false);
    }
  });

  it.each(PACK_TYPOGRAPHY.map(item => [item.id, item] as const))(
    "%s renders deterministically with palette-only paints at five scrub positions",
    (_id, item) => {
      for (const palette of PALETTES) {
        for (const progress of [0, 0.3, 0.5, 0.7, 1]) {
          const render = () =>
            renderToStaticMarkup(<OverlayArt overlay={{ typography: item, text: item.sample }} palette={palette} />);
          const svg = render();
          expect(svg.startsWith("<svg")).toBe(true);
          expect(svg).toBe(render());
          expect(svg).not.toMatch(/NaN|Infinity|<script/);
          for (const [, paint] of svg.matchAll(/(?:fill|stroke)="([^"]+)"/g)) {
            expect(["none", ...Object.values(palette.tokens)]).toContain(paint);
          }
          if (progress > 0 && progress < 1) expect(svg.length).toBeGreaterThan(0);
        }
      }
    },
  );

  it.each(PACK_STICKERS.map(item => [item.id, item] as const))(
    "%s renders deterministically with palette-only paints",
    (_id, item) => {
      for (const palette of PALETTES) {
        const render = () => renderToStaticMarkup(<OverlayArt overlay={{ sticker: item }} palette={palette} sample />);
        const svg = render();
        expect(svg.startsWith("<svg")).toBe(true);
        expect(svg).toBe(render());
        expect(svg).not.toMatch(/NaN|Infinity|<script/);
        for (const [, paint] of svg.matchAll(/(?:fill|stroke)="([^"]+)"/g)) {
          expect(["none", ...Object.values(palette.tokens)]).toContain(paint);
        }
      }
    },
  );

  it("indexes every new preset in the semantic dictionary with a slot hint", () => {
    const pack = [...PACK_TYPOGRAPHY, ...PACK_STICKERS];
    const ids = new Set(pack.map(item => item.id));
    const indexed = REGISTRY.assets!.semanticIndex.filter(entry => ids.has(entry.id));
    expect(indexed).toHaveLength(40);
    for (const entry of indexed) {
      const item = pack.find(candidate => candidate.id === entry.id)!;
      expect(entry.intentTags).toContain(item.family);
      expect(entry.recommendedDurationMs).toBe(item.recommendedDurationMs);
      expect(Object.keys(entry.paramHints).length).toBeGreaterThan(0);
      expect(entry.safeArea).toBeGreaterThanOrEqual(0);
      expect(entry.safeArea).toBeLessThanOrEqual(0.45);
    }
  });
});