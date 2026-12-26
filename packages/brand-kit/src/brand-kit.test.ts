import { describe, expect, it } from "vitest";
import { getSafeZone } from "@milkfish/visual-kit/themes";
import {
  auditBrandKit, autoFixBrandKit, BRAND_KIT_IDS, BrandKitSchema, contrastRatio,
  getBrandKit, isBrandKitId, MAX_BRAND_KIT_BYTES, mergeBrandKit,
  parseBrandKit, relativeLuminance, serializeBrandKit, type BrandKit,
} from "./index";

const finance = () => getBrandKit("hk-wealth-editorial");

function repaired(input: BrandKit) {
  const before = structuredClone(input);
  const { kit, fixes } = autoFixBrandKit(input);
  expect(input).toEqual(before);
  expect(fixes.length).toBeGreaterThan(0);
  expect(fixes.every(line => /[\u4e00-\u9fff]/.test(line))).toBe(true);
  expect(auditBrandKit(kit)).toEqual([]);
  expect(autoFixBrandKit(kit)).toEqual({ kit, fixes: [] });
  return kit;
}

describe("commercial presets", () => {
  it("covers each domain", () => {
    expect(BRAND_KIT_IDS.map(id => getBrandKit(id).domain)).toEqual([
      "finance-insurance", "ai-creator", "general-knowledge",
    ]);
  });

  it.each(BRAND_KIT_IDS)("%s passes, round trips and is isolated", id => {
    const kit = getBrandKit(id);
    expect(auditBrandKit(kit)).toEqual([]);
    expect(autoFixBrandKit(kit)).toEqual({ kit, fixes: [] });
    expect(parseBrandKit(serializeBrandKit(kit))).toEqual(kit);
    kit.watermark.text = "新角标";
    expect(getBrandKit(id).watermark.text).not.toBe("新角标");
  });

  it("deeply overrides only specified leaves without sharing references", () => {
    const base = finance();
    const patch = { watermark: { text: "小何" }, palette: { accent: "#104095" } };
    const copy = mergeBrandKit(base, patch);
    expect(copy.watermark).toEqual({ ...base.watermark, text: "小何" });
    expect(copy.palette).toEqual({ ...base.palette, accent: "#104095" });
    copy.watermark.box.x++;
    copy.typography.title.fontWeight = 100;
    expect(base).toEqual(finance());
    expect(patch.watermark).toEqual({ text: "小何" });
  });
});

describe("WCAG and readability", () => {
  it("uses linearized sRGB and symmetric, unrounded ratios", () => {
    expect(relativeLuminance("#FF0000")).toBeCloseTo(0.2126, 8);
    expect(relativeLuminance("#0a0a0a")).toBeCloseTo(10 / 255 / 12.92, 8);
    expect(contrastRatio("#FFFFFF", "#000000")).toBe(21);
    expect(contrastRatio("#777777", "#ffffff")).toBeCloseTo(4.47809, 5);
    expect(contrastRatio("#ffffff", "#777777")).toBeLessThan(4.5);
    expect(contrastRatio("#ffffff", "#767676")).toBeGreaterThan(4.5);
    expect(contrastRatio("#123456", "#123456")).toBe(1);
  });

  it.each(["#ffffff", "#000000", "#757575", "#767676", "#777777"])("repairs text on %s", bg => {
    const fg = bg === "#ffffff" ? "#FFFFAA" : bg;
    const kit = mergeBrandKit(finance(), {
      palette: { bg, inkPrimary: fg, inkSecondary: fg, accent: fg, accentAlt: fg },
      captionStyle: { background: bg, color: fg },
    });
    expect(auditBrandKit(kit).map(issue => issue.path)).toEqual([
      "palette.inkPrimary", "palette.inkSecondary", "palette.accent", "palette.accentAlt", "captionStyle.color",
    ]);
    const fixed = repaired(kit);
    for (const color of [fixed.palette.inkPrimary, fixed.palette.inkSecondary, fixed.palette.accent, fixed.captionStyle.color]) {
      expect(contrastRatio(color, bg)).toBeGreaterThanOrEqual(4.5);
    }
    expect(contrastRatio(fixed.palette.accentAlt, bg)).toBeGreaterThanOrEqual(3);
  });

  it.each([[24, 400, 0], [23, 400, 1], [19, 700, 0], [18, 700, 1]])(
    "applies large text criteria at %ipx weight %i", (fontSizePx, fontWeight, count) => {
      const kit = mergeBrandKit(finance(), {
        typography: { title: { fontSizePx, fontWeight } },
        palette: { bg: "#FFFFFF", accentAlt: "#777777" },
      });
      expect(auditBrandKit(kit)).toHaveLength(count);
    });

  it("enforces the inclusive caption minimum", () => {
    const kit = mergeBrandKit(finance(), { captionStyle: { fontSizePx: 25 } });
    expect(auditBrandKit(kit)).toMatchObject([{ code: "caption-size" }]);
    expect(repaired(kit).captionStyle.fontSizePx).toBe(26);
  });
});

describe("layout and footer", () => {
  it("rechecks collisions created only by moving the caption inside the safe zone", () => {
    const kit = mergeBrandKit(finance(), { captionStyle: { box: { y: 1100 } } });
    expect(auditBrandKit(kit)).toMatchObject([{ code: "safe-zone" }]);
    const { captionStyle, complianceFooter } = repaired(kit);
    expect(captionStyle.box.y + captionStyle.box.height).toBeLessThan(complianceFooter.box.y);
  });

  it("uses the right and bottom edges, accepting exact contact", () => {
    const kit = finance();
    kit.complianceFooter.box = { x: 52, y: 930, width: 560, height: 68 };
    expect(auditBrandKit(kit)).toEqual([]);
    kit.complianceFooter.box.x++;
    kit.complianceFooter.box.y++;
    expect(auditBrandKit(kit)).toMatchObject([
      { code: "safe-zone", path: "complianceFooter.box", message: expect.stringMatching(/右侧.*底部/) },
    ]);
    expect(repaired(kit).complianceFooter.box).toMatchObject({ x: 52, y: 930 });
  });

  it.each(["9:16", "1:1", "16:9"] as const)("fits oversized, colliding boxes in %s", aspect => {
    const kit = finance();
    kit.safeZonePreset = aspect;
    for (const layer of [kit.captionStyle, kit.watermark, kit.complianceFooter]) {
      layer.box = { x: -1, y: -1, width: 4096, height: 4096 };
    }
    expect(auditBrandKit(kit).filter(i => i.code === "safe-zone")).toHaveLength(3);
    const fixed = repaired(kit);
    const safe = getSafeZone(aspect).safeRect;
    let top = safe.y;
    for (const { box } of [fixed.watermark, fixed.captionStyle, fixed.complianceFooter]) {
      expect(box.x).toBeGreaterThanOrEqual(safe.x);
      expect(box.x + box.width).toBeLessThanOrEqual(safe.right);
      expect(box.y).toBeGreaterThanOrEqual(top);
      top = box.y + box.height;
      expect(top).toBeLessThanOrEqual(safe.bottom);
    }
  });

  it("restores absent and blank declarations", () => {
    const { complianceFooter, ...rest } = finance();
    for (const kit of [parseBrandKit(JSON.stringify(rest)), mergeBrandKit(finance(), {
      complianceFooter: { ...complianceFooter, text: "   " },
    })]) {
      expect(auditBrandKit(kit)).toMatchObject([{ code: "finance-footer" }]);
      expect(repaired(kit).complianceFooter.text).toContain("非保证");
    }
  });

  it("retains a disabled custom declaration and separates newly colliding layers", () => {
    const kit = mergeBrandKit(getBrandKit("ai-frontier-lab"), {
      domain: "finance-insurance", complianceFooter: { text: "自定义提示" },
    });
    expect(repaired(kit).complianceFooter).toMatchObject({ enabled: true, text: "自定义提示" });
  });
});

describe("strict data boundaries", () => {
  it.each(["__proto__", "prototype", "constructor", "toString", "hasOwnProperty"])("rejects %s", key => {
    expect(isBrandKitId(key)).toBe(false);
    expect(() => getBrandKit(key)).toThrow();
    expect(() => mergeBrandKit(finance(), { id: key })).toThrow();
    const kit = finance();
    Object.defineProperty(kit.palette, key, { value: { polluted: true }, enumerable: true });
    expect(() => parseBrandKit(JSON.stringify(kit))).toThrow();
    expect(() => serializeBrandKit(kit)).toThrow();
    expect(() => mergeBrandKit(finance(), { palette: kit.palette })).toThrow();
    expect(Object.hasOwn(Object.prototype, "polluted")).toBe(false);
  });

  it("rejects inherited values and accessors without executing them", () => {
    const inherited = Object.create(finance().palette);
    expect(() => mergeBrandKit(finance(), { palette: inherited })).toThrow();
    let read = false;
    const patch = { get name() { read = true; return "危险"; } };
    expect(() => mergeBrandKit(finance(), patch)).toThrow();
    expect(read).toBe(false);
  });

  it.each(["#FFF", "#12345678", "white", "#ffffff;url(x)", "#fffffg", "rgb(0,0,0)", "#123456\n"])(
    "rejects invalid color %s", color => {
      const kit = finance();
      kit.captionStyle.color = color;
      expect(() => serializeBrandKit(kit)).toThrow();
      expect(() => parseBrandKit(JSON.stringify(kit))).toThrow();
      expect(() => mergeBrandKit(finance(), { palette: { accent: color } })).toThrow();
      expect(() => relativeLuminance(color)).toThrow();
    });

  it.each(["{", "null", "[]", "42", "{}"])("rejects malformed or incomplete input %s", json => {
    expect(() => parseBrandKit(json)).toThrow();
  });

  it("limits bytes before parsing and bounds individual fields", () => {
    expect(() => parseBrandKit("中".repeat(MAX_BRAND_KIT_BYTES / 2))).toThrow(/16 KiB/);
    expect(() => mergeBrandKit(finance(), { name: "名".repeat(65) })).toThrow();
    expect(() => mergeBrandKit(finance(), { complianceFooter: { text: "字".repeat(241) } })).toThrow();
  });

  it.each([
    { name: "  " }, { safeZonePreset: "constructor" }, { domain: "other" },
    { typography: { title: { fontWeight: 111 } } }, { captionStyle: { box: { width: 0 } } },
    { updatedAt: "2025-01-01T00:00:00Z" }, { createdAt: "invalid" },
    { watermark: { ...finance().watermark, unexpected: "value" } },
  ])("rejects out-of-contract fields %#", patch => {
    expect(BrandKitSchema.safeParse({ ...finance(), ...patch }).success).toBe(false);
    expect(() => mergeBrandKit(finance(), patch as Partial<BrandKit>)).toThrow();
  });
});
