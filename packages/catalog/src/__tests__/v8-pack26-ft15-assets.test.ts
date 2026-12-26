import { describe, it, expect } from "vitest";
import { PALETTE_TOKEN_KEYS } from "@milkfish/schema";
import { REGISTRY } from "../index";

const CJK = /[\u3400-\u9fff]/;
const LATIN = /[A-Za-z]/;
const FORBIDDEN_FINANCE = /保本保息|稳赚不赔|保证收益|guaranteed[- ]?return/i;

const typography = REGISTRY.assets!.typography.filter(item => item.id.startsWith("ft15-"));
const stickers = REGISTRY.assets!.stickers.filter(item => item.id.startsWith("st15-"));
const tokens = new Set<string>(PALETTE_TOKEN_KEYS);

describe("Pack 26 e-commerce live promo fancy text and stickers", () => {
  it("ships exactly 28 typography presets and 12 stickers with unique ids", () => {
    expect(typography).toHaveLength(28);
    expect(stickers).toHaveLength(12);
    const ids = [...typography, ...stickers].map(item => item.id);
    expect(new Set(ids).size).toBe(40);
    for (const item of typography) expect(item.id).toMatch(/^ft15-/);
    for (const item of stickers) expect(item.id).toMatch(/^st15-/);
    const semanticIds = new Set(REGISTRY.assets!.semanticIndex.map(entry => entry.domain + ":" + entry.id));
    for (const item of typography) expect(semanticIds.has("typography:" + item.id)).toBe(true);
    for (const item of stickers) expect(semanticIds.has("stickers:" + item.id)).toBe(true);
  });

  it("keeps every Chinese field pure: CJK only, no latin abbreviations or financial promises", () => {
    for (const item of [...typography, ...stickers]) {
      for (const copy of [item.nameZh, item.descriptionZh, item.scenario, ...item.tags]) {
        expect(copy.trim().length, item.id).toBeGreaterThan(0);
        expect(copy, item.id).toMatch(CJK);
        expect(copy, item.id).not.toMatch(LATIN);
        expect(copy, item.id).not.toMatch(FORBIDDEN_FINANCE);
      }
      for (const [slot, hint] of Object.entries(item.slots)) {
        expect(slot.trim().length, item.id).toBeGreaterThan(0);
        expect(hint, item.id).not.toMatch(LATIN);
        expect(hint, item.id).not.toMatch(FORBIDDEN_FINANCE);
      }
      expect(JSON.stringify(item), item.id).not.toMatch(FORBIDDEN_FINANCE);
    }
  });

  it("keeps every preset consumable from palette tokens with complete direction metadata", () => {
    for (const item of typography) {
      expect(["headline", "caption"]).toContain(item.group);
      expect(item.family.length).toBeGreaterThan(0);
      expect(["impact-boom", "pop", "whoosh", "ding"]).toContain(item.sfxHint);
      expect(item.recommendedDurationMs).toBeGreaterThanOrEqual(1500);
      expect(item.recommendedDurationMs).toBeLessThanOrEqual(3200);
      expect(Array.from(item.sample).length).toBeLessThanOrEqual(18);
      expect(["display", "editorial", "sans"]).toContain(item.fontRole);
      for (const key of ["fill", "background", "accent"] as const) {
        expect(tokens.has(item.textStyle[key]), item.id + " " + key).toBe(true);
      }
      expect(item.textStyle.hold).toBe("steady");
    }
    for (const item of stickers) {
      expect(["pointer", "focus"]).toContain(item.group);
      expect(item.family.length).toBeGreaterThan(0);
      expect(["impact-boom", "pop", "whoosh", "ding"]).toContain(item.sfxHint);
      expect(item.recommendedDurationMs).toBeGreaterThanOrEqual(1500);
      expect(item.recommendedDurationMs).toBeLessThanOrEqual(2000);
      expect(["arrow", "ring", "corners", "frame", "flag"]).toContain(item.vector.shape);
      expect(tokens.has(item.vector.stroke)).toBe(true);
      expect(tokens.has(item.vector.highlight)).toBe(true);
      expect(item.vector.thickness).toBeGreaterThanOrEqual(2);
      expect(item.vector.thickness).toBeLessThanOrEqual(14);
      expect(item.vector.scale).toBeGreaterThanOrEqual(0.5);
      expect(item.vector.scale).toBeLessThanOrEqual(1.15);
    }
  });

  it("covers the commerce beats from selling points to conversion guidance", () => {
    const ids = new Set([...typography, ...stickers].map(item => item.id));
    for (const id of [
      "ft15-core-selling-point-burst", "ft15-material-craft-zoom-note", "ft15-test-compare-winner-line",
      "ft15-blind-buy-recommend-banner", "ft15-spec-size-checklist", "ft15-usage-scene-switch-tag",
      "ft15-brand-idea-minimal-type", "ft15-upgrade-highlight-neon-strip", "ft15-authenticity-compare-table",
      "ft15-unbox-first-impression", "ft15-value-summary-big-title", "ft15-comment-link-guide",
      "ft15-repurchase-list-number", "ft15-kind-avoid-tip",
      "st15-quality-cert-green-seal", "st15-tested-recommend-red-mark", "st15-material-zoom-lens-mark",
      "st15-upgraded-new-version-corner", "st15-hot-sale-flame", "st15-unbox-gift-box-sticker",
      "st15-compare-winner-crown", "st15-checklist-tick-badge", "st15-repurchase-wish-star",
      "st15-detail-closeup-crosshair", "st15-limited-time-hourglass", "st15-favorite-collect-tag",
    ]) expect(ids.has(id), id).toBe(true);
  });
});