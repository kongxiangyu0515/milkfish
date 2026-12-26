import { THEME_KITS, type ThemeKitId } from "@milkfish/visual-kit/themes";
import { BrandKitSchema, DEFAULT_FOOTER_BOX, type BrandKit } from "./schema";

export const FINANCE_FOOTER = "仅供知识分享，不构成投保建议。非保证利益可能变动，保障范围及除外责任以保单条款为准。";

const definitions = {
  "hk-wealth-editorial": {
    name: "港险专栏 · 瓷白蓝金", domain: "finance-insurance", theme: "editorial-porcelain-blue",
    colors: { accentAlt: "#93681C", highlight: "#D5AA54" },
    watermark: "港险观察", outro: "关注专栏，逐条读懂保单", titleSize: 48, captionSize: 32,
  },
  "ai-frontier-lab": {
    name: "前沿实验室 · 深空青", domain: "ai-creator", theme: "ai-cyber-slate",
    colors: { bg: "#07191F", accent: "#46D6CF", accentAlt: "#589CFF" },
    watermark: "AI FRONTIER", outro: "关注实验室，下期一起复测", titleSize: 54, captionSize: 34,
  },
  "knowledge-magazine": {
    name: "知识月刊 · 琥珀宣纸", domain: "general-knowledge", theme: "magazine-warm-amber",
    colors: { accent: "#924317", accentAlt: "#AA5D0B" },
    watermark: "知识月刊", outro: "收藏这一页，关注下一期", titleSize: 50, captionSize: 30,
  },
} as const satisfies Record<string, {
  name: string; domain: BrandKit["domain"]; theme: ThemeKitId; colors: Partial<BrandKit["palette"]>;
  watermark: string; outro: string; titleSize: number; captionSize: number;
}>;

export type BrandKitId = keyof typeof definitions;
export const BRAND_KIT_IDS = Object.freeze(Object.keys(definitions) as BrandKitId[]);

export function isBrandKitId(id: string): id is BrandKitId {
  return typeof id === "string" && Object.hasOwn(definitions, id);
}

/** Each call produces an independent editable kit. */
export function getBrandKit(id: string): BrandKit {
  if (!isBrandKitId(id)) throw new RangeError("未知的内置品牌包");
  const preset = definitions[id];
  const palette = { ...THEME_KITS[preset.theme].legacyTokens, ...preset.colors };
  const finance = preset.domain === "finance-insurance";
  const time = "2026-12-24T00:00:00.000Z";
  return BrandKitSchema.parse({
    id, name: preset.name, domain: preset.domain, palette,
    typography: {
      title: { fontSizePx: preset.titleSize, fontWeight: 800 },
      body: { fontSizePx: 28, fontWeight: 500 },
    },
    watermark: {
      enabled: true, text: preset.watermark,
      box: { x: 52, y: 190, width: 220, height: 48 },
    },
    captionStyle: {
      fontSizePx: preset.captionSize, fontWeight: 700, align: "center",
      color: palette.inkPrimary, background: palette.bg,
      box: { x: 52, y: finance ? 800 : 864, width: 548, height: 104 },
    },
    complianceFooter: {
      enabled: finance, text: finance ? FINANCE_FOOTER : "",
      box: DEFAULT_FOOTER_BOX,
    },
    safeZonePreset: "9:16", outroText: preset.outro, createdAt: time, updatedAt: time,
  });
}
