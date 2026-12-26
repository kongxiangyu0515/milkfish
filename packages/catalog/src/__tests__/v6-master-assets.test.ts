import { describe, it, expect } from "vitest";
import { PALETTE_TOKEN_KEYS } from "@milkfish/schema";
import { REGISTRY } from "../index";

const V6_MASTERS = [
  {
    id: "freeform-wealth-canvas",
    name: "Freeform Wealth Canvas",
    nameZh: "无界财富白板",
    mode: "light",
    allowedTransitions: ["hand-pull", "paper-tear", "stamp-slam"],
  },
  {
    id: "editorial-mark-studio",
    name: "Editorial Mark Studio",
    nameZh: "社论标记工坊",
    mode: "light",
    allowedTransitions: ["evidence-tilt", "anchor-handoff", "stamp-slam"],
  },
  {
    id: "obsidian-kpi-pro",
    name: "Obsidian KPI Pro",
    nameZh: "曜石指标大屏",
    mode: "dark",
    allowedTransitions: ["card-flip", "odometer-roll", "stamp-slam"],
  },
] as const;

const CJK = /[\u3400-\u9fff]/;
const LATIN = /[A-Za-z]/;
const BRAND_BLOCKLIST = /紫荆|特别分子|深蓝保|talkcraft|remotion|gsap|\bbria\b|\brmbg\b/i;

function luminance(hex: string): number {
  const channels = [1, 3, 5].map(offset => {
    const value = parseInt(hex.slice(offset, offset + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  const [r, g, b] = channels as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

function requirePalette(id: string) {
  const palette = REGISTRY.palettes.find(item => item.id === id);
  if (!palette) throw new Error("Missing V6 palette " + id);
  return palette;
}

function requireRecipe(id: string) {
  const recipe = REGISTRY.assets?.recipes.find(item => item.id === id);
  if (!recipe) throw new Error("Missing V6 recipe " + id);
  return recipe;
}

describe("V6 de-branded commercial masters and token palettes", () => {
  it.each(V6_MASTERS)("$id ships a complete 13-token, WCAG AA, bilingual palette", master => {
    const palette = requirePalette(master.id);
    expect(palette.mode).toBe(master.mode);
    expect(palette.name).toBe(master.name);
    expect(palette.nameZh).toBe(master.nameZh);
    expect(Object.keys(palette.tokens).sort()).toEqual([...PALETTE_TOKEN_KEYS].sort());
    expect(PALETTE_TOKEN_KEYS).toHaveLength(13);

    for (const value of Object.values(palette.tokens)) expect(value).toMatch(/^#[0-9a-f]{6}$/i);
    for (const background of [palette.tokens.bg, palette.tokens.surface]) {
      expect(contrast(palette.tokens.inkPrimary, background)).toBeGreaterThanOrEqual(4.5);
    }
    expect(contrast(palette.tokens.inkSecondary, palette.tokens.surface)).toBeGreaterThanOrEqual(4.5);

    // English fields stay English and Chinese fields stay Chinese: no mixed dirty copy.
    for (const copy of [palette.name, palette.description]) {
      expect(copy.trim().length).toBeGreaterThan(0);
      expect(copy).not.toMatch(CJK);
    }
    for (const copy of [palette.nameZh, palette.descriptionZh]) {
      expect(copy.trim().length).toBeGreaterThan(0);
      expect(copy).toMatch(CJK);
      expect(copy).not.toMatch(LATIN);
    }
    expect(palette.description).not.toMatch(BRAND_BLOCKLIST);
    expect(palette.descriptionZh).not.toMatch(BRAND_BLOCKLIST);
  });

  it.each(V6_MASTERS)("$id pairs with a vetted Plainly/Creatomate-style recipe contract", master => {
    const recipe = requireRecipe(master.id);
    const palette = requirePalette(master.id);
    expect(recipe.nameZh).toBe(master.nameZh);
    expect(recipe.descriptionZh).toMatch(CJK);
    expect(recipe.descriptionZh).not.toMatch(LATIN);
    expect(recipe.descriptionZh).toContain("参数白名单");
    expect(recipe.descriptionZh).toContain("禁用");

    for (const tag of [
      `master:${master.id}`,
      "contract:plainly-creatomate-whitelist",
      "controls:enum|colorToken|text|slider|checkbox|point",
      "scope:shot|scene|global",
      "modifications:patch",
      `allow-transitions:${master.allowedTransitions.join("|")}`,
      "deny-transitions:slidePush|irisReveal|fade-only",
    ]) {
      expect(recipe.tags).toContain(tag);
    }
    for (const tag of recipe.tags) {
      expect(tag.trim().length).toBeGreaterThan(0);
      expect(CJK.test(tag) && LATIN.test(tag)).toBe(false);
    }
    expect(recipe.tags.some(tag => CJK.test(tag))).toBe(true);
    expect(recipe.tags.some(tag => /^scenario:[a-z0-9 ,-]+$/.test(tag))).toBe(true);

    // Generator hooks stay on existing directory-registered assets only.
    for (const rule of recipe.rules) {
      const effect = REGISTRY.effects.find(item => item.spec.id === rule.binding.effectId);
      expect(effect).toBeDefined();
      expect(rule.binding.effectId).not.toMatch(/^(iris|zoom-slide)/);
      if (rule.binding.overlay?.stickerId) {
        expect(REGISTRY.assets?.stickers.some(item => item.id === rule.binding.overlay?.stickerId)).toBe(true);
      }
      if (rule.binding.overlay?.typographyId) {
        expect(REGISTRY.assets?.typography.some(item => item.id === rule.binding.overlay?.typographyId)).toBe(true);
      }
    }

    const serialized = JSON.stringify({ palette, recipe });
    expect(serialized).not.toMatch(BRAND_BLOCKLIST);
    expect(serialized).not.toMatch(/RMBG-2\.0|bria-rmbg/i);
  });

  it("keeps V6 recipes additive to planner fallbacks", () => {
    const recipes = REGISTRY.assets?.recipes ?? [];
    const evidenceFirst = recipes.find(item => item.id === "evidence-first");
    expect(evidenceFirst).toBeDefined();
    const covered = new Set(evidenceFirst!.rules.map(rule => rule.intent));
    for (const master of V6_MASTERS) {
      for (const rule of requireRecipe(master.id).rules) {
        expect(covered.has(rule.intent)).toBe(true);
      }
    }
  });
});
