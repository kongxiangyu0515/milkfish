import { describe, expect, it } from "vitest";
import { TypographySchema, StickerSchema } from "@milkfish/schema";
import { REGISTRY } from "../index";

// Pack 22 adds a creator-facing bank for business-model breakdowns, property
// purchase decisions and hardcore EV / gadget reviews. The pack is copy-first,
// so the guard locks the exact count, pure Chinese direction copy and the
// finance-promise ban instead of re-checking the shared SVG renderer.
const CJK = /[\u3400-\u9fff]/;
const LATIN = /[A-Za-z]/;
const BANNED = [/保本保息/, /稳赚不赔/, /(?<!非)保证收益/, /保本/, /无风险/, /刚性兑付/];

const TYPOGRAPHY_IDS = [
  "ft13-biz-moat-headline", "ft13-biz-margin-highlight", "ft13-biz-revenue-growth",
  "ft13-biz-boss-maxim", "ft13-biz-review-chapter", "ft13-biz-cashflow-loop",
  "ft13-biz-unit-economics", "ft13-biz-customer-cost", "ft13-biz-pricing-power",
  "ft13-biz-loss-warning", "ft13-home-pros-cons", "ft13-home-school-district",
  "ft13-home-downpayment", "ft13-home-avoid-pit", "ft13-home-price-trend",
  "ft13-home-rental-yield", "ft13-home-commute-time", "ft13-home-loan-clause",
  "ft13-home-handover-check", "ft13-auto-range-achieved", "ft13-auto-zero-hundred",
  "ft13-auto-spec-crush", "ft13-auto-teardown-detail", "ft13-auto-champion-crown",
  "ft13-auto-worth-verdict", "ft13-auto-charging-speed", "ft13-tech-screen-benchmark",
  "ft13-tech-endurance-test",
];

const STICKER_IDS = [
  "st13-award-trophy", "st13-test-seal", "st13-value-pick", "st13-avoid-warning",
  "st13-location-pin", "st13-audit-loupe", "st13-battery-full", "st13-speed-gauge",
  "st13-business-flywheel", "st13-teardown-screwdriver", "st13-deep-review-corner",
  "st13-decision-badge",
];

const typography = REGISTRY.assets!.typography.filter(item => item.id.startsWith("ft13-"));
const stickers = REGISTRY.assets!.stickers.filter(item => item.id.startsWith("st13-"));

function zhOnly(value: string) {
  expect(value).toMatch(CJK);
  expect(value).not.toMatch(LATIN);
}

describe("Pack 22 business, property and hardcore review fancy bank", () => {
  it("registers exactly 28 typography and 12 sticker presets", () => {
    expect(typography.map(item => item.id).sort()).toEqual([...TYPOGRAPHY_IDS].sort());
    expect(stickers.map(item => item.id).sort()).toEqual([...STICKER_IDS].sort());
    expect(typography).toHaveLength(28);
    expect(stickers).toHaveLength(12);
  });

  it("keeps every Chinese name, description, scenario, tag and sample pure", () => {
    for (const item of typography) {
      TypographySchema.parse(item);
      zhOnly(item.nameZh);
      zhOnly(item.descriptionZh);
      zhOnly(item.scenario);
      zhOnly(item.sample);
      for (const tag of item.tags) zhOnly(tag);
      expect(item.sample.length).toBeLessThanOrEqual(18);
    }
    for (const item of stickers) {
      StickerSchema.parse(item);
      zhOnly(item.nameZh);
      zhOnly(item.descriptionZh);
      zhOnly(item.scenario);
      for (const tag of item.tags) zhOnly(tag);
    }
  });

  it("never writes a financial promise into the pack", () => {
    for (const item of [...typography, ...stickers]) {
      const copy = JSON.stringify(item);
      for (const pattern of BANNED) expect(copy).not.toMatch(pattern);
    }
  });
});