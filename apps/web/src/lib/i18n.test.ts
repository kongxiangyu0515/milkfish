import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { REGISTRY } from "@milkfish/catalog/registry";
import { AssetDomainSchema, STORYBOARD_EXPORT_FORMATS, groupsFor } from "@milkfish/schema";
import {
  DEFAULT_LANG,
  I18nProvider,
  LANG_STORAGE_KEY,
  applyLangSelection,
  getSafeStorage,
  parseLang,
  persistLang,
  resolveBrowserLang,
  resolveInitialLang,
  translate,
} from "./i18n";
import { english, type MessageKey } from "./messages";
import { ASSET_EN } from "./catalog-assets-en";
import {
  COMMAND_KIND_LABELS,
  DOMAIN_LABELS,
  EDITOR_LABELS,
  PALETTE_MODE_LABELS,
  PHASE_LABELS,
  STRETCH_MODE_LABELS,
  assetDescription,
  assetName,
  groupDescription,
  groupName,
} from "./catalog-i18n";
import { TEMPLATE_VERTICALS, templateVerticalLabel } from "./templates";
import { exportFormatLabel } from "./storyboard";
import { LAYOUT_OPTIONS, SFX_OPTIONS, WIZARD_DOMAINS, WIZARD_SKINS } from "./wizard";
import Workbench from "../components/Workbench";
import { AssetShelf } from "../components/AssetShelf";
import WizardPage from "../app/wizard/page";

const CJK_RE = /[\u4e00-\u9fff]/;
const FULLWIDTH_RE = /[\u3000-\u303f\uff00-\uffef]/;

const FORBIDDEN_MIXED_ZH_PATTERNS = [
  /替换\s*Replace/i,
  /追加\s*Append/i,
  /全部\s*All/i,
  /财经\s*Macro/i,
  /对比\s*Specs/i,
  /录屏\s*Demo/i,
  /通用\s*General/i,
  /场景套餐\s*[·|]?\s*Templates/i,
  /分镜篮\s*Storyboard/i,
  /连播预览\s*[·|]?\s*Play Sequence/i,
  /全局配色\s*[·|]?\s*Global/i,
  /剪映\s*Jianying/i,
  /重置筛选\s*Reset/i,
  /没有匹配项\s*·\s*No matches/i,
  /Motion IR for AI/i,
  /撤销\s*Undo/i,
  /重做\s*Redo/i,
  /标题\s*Title/i,
];

function stripSvgAndControls(html: string) {
  return html
    .replace(/<svg[\s\S]*?<\/svg>/g, "")
    .replace(/<textarea[\s\S]*?<\/textarea>/g, "")
    .replace(/<div[^>]*data-testid="lang-switch"[\s\S]*?<\/div>/g, "")
    .replace(/<[^>]+>/g, " ");
}

describe("i18n language parsing, URL params, and persistence", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("defaults to zh and strictly parses valid zh / en locale variants only", () => {
    expect(DEFAULT_LANG).toBe("zh");
    expect(parseLang("zh")).toBe("zh");
    expect(parseLang("zh-CN")).toBe("zh");
    expect(parseLang("zh-TW")).toBe("zh");
    expect(parseLang("zh-Hans")).toBe("zh");
    expect(parseLang("zh-Hans-CN")).toBe("zh");
    expect(parseLang("cn")).toBe("zh");
    expect(parseLang("en")).toBe("en");
    expect(parseLang("en-US")).toBe("en");
    expect(parseLang("en-GB")).toBe("en");
    expect(parseLang("en-001")).toBe("en");

    // Reject malformed or unsupported values strictly
    for (const invalid of ["en-", "zh-", "en-1", "en-foo", "en-us-", "zh-foo", "english", "jp", "fr", "", null, undefined]) {
      expect(parseLang(invalid)).toBeUndefined();
    }
  });

  it("forces zh fallback on any invalid ?lang= even when localStorage stores en", () => {
    const store = new Map<string, string>();
    const storage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
    };

    expect(resolveInitialLang("", storage)).toBe("zh");
    expect(persistLang("en", storage)).toBe(true);
    expect(store.get(LANG_STORAGE_KEY)).toBe("en");
    // Missing ?lang reads stored preference
    expect(resolveInitialLang("", storage)).toBe("en");
    expect(resolveInitialLang("?mode=wizard", storage)).toBe("en");

    // Valid URL query parameter overrides stored preference
    expect(resolveInitialLang("?lang=zh", storage)).toBe("zh");
    expect(resolveInitialLang("?mode=wizard&lang=en", storage)).toBe("en");

    // Present-but-invalid ?lang= MUST force fallback to zh rather than stored en
    for (const search of ["?lang=jp", "?lang=", "?lang=en-", "?lang=zh-", "?lang=en-foo", "?lang=fr"]) {
      expect(resolveInitialLang(search, storage)).toBe("zh");
      expect(resolveInitialLang(search, null)).toBe("zh");
    }
    // Stored preference remains intact until explicitly changed
    expect(store.get(LANG_STORAGE_KEY)).toBe("en");
  });

  it("degrades safely without crashing when window.localStorage getter or methods throw", () => {
    const getterSpy = vi.fn(() => {
      throw new DOMException("storage denied", "SecurityError");
    });
    const replaceState = vi.fn();
    const deniedWindow: {
      location: { search: string; href: string };
      history: { replaceState: typeof replaceState };
      readonly localStorage?: Storage;
    } = {
      location: { search: "?lang=en", href: "http://127.0.0.1:3133/?lang=en" },
      history: { replaceState },
    };
    Object.defineProperty(deniedWindow, "localStorage", {
      configurable: true,
      get: getterSpy,
    });

    // Getter throws on mount resolution, yet URL ?lang=en and ?lang=jp still work safely
    expect(getSafeStorage(deniedWindow)).toBeUndefined();
    expect(resolveBrowserLang(deniedWindow)).toBe("en");

    deniedWindow.location = { search: "?lang=jp", href: "http://127.0.0.1:3133/?lang=jp" };
    expect(resolveBrowserLang(deniedWindow)).toBe("zh");

    deniedWindow.location = { search: "", href: "http://127.0.0.1:3133/" };
    expect(resolveBrowserLang(deniedWindow)).toBe("zh");

    // Manual toggle when localStorage getter throws must not crash and still syncs ?lang= URL
    deniedWindow.location = { search: "?lang=en", href: "http://127.0.0.1:3133/?lang=en" };
    expect(() => applyLangSelection("zh", deniedWindow)).not.toThrow();
    expect(replaceState).toHaveBeenCalledWith(null, "", "http://127.0.0.1:3133/?lang=zh");

    // Direct storage method failures (SecurityError / QuotaExceededError) also degrade safely
    const throwingStorage = {
      getItem: vi.fn(() => {
        throw new DOMException("denied", "SecurityError");
      }),
      setItem: vi.fn(() => {
        throw new DOMException("quota", "QuotaExceededError");
      }),
    };
    expect(resolveInitialLang("", throwingStorage)).toBe("zh");
    expect(resolveInitialLang("?lang=en", throwingStorage)).toBe("en");
    expect(persistLang("en", throwingStorage)).toBe(false);

    // Provider renders without crashing when global window.localStorage getter throws
    vi.stubGlobal("window", deniedWindow);
    expect(() =>
      renderToStaticMarkup(
        createElement(I18nProvider, {
          initialLang: "zh",
          children: createElement(Workbench),
        }),
      ),
    ).not.toThrow();
  });
});

describe("bilingual dictionary purity (zero mixed zh/en)", () => {
  it("contains zero mixed-language labels in zh keys and zero Chinese characters in en values", () => {
    for (const [zhKey, enVal] of Object.entries(english)) {
      expect(zhKey.trim().length).toBeGreaterThan(0);
      expect(enVal.trim().length).toBeGreaterThan(0);
      expect(translate(zhKey as MessageKey, "zh")).toBe(zhKey);
      expect(translate(zhKey as MessageKey, "en")).toBe(enVal);

      for (const pattern of FORBIDDEN_MIXED_ZH_PATTERNS) {
        expect(zhKey).not.toMatch(pattern);
      }
      expect(enVal).not.toMatch(CJK_RE);
    }
  });

  it("keeps template verticals, domains, editors, modes, and wizard catalogs clean in both zh and en", () => {
    for (const v of TEMPLATE_VERTICALS) {
      const zh = templateVerticalLabel(v.value, "zh");
      const en = templateVerticalLabel(v.value, "en");
      for (const pattern of FORBIDDEN_MIXED_ZH_PATTERNS) {
        expect(zh).not.toMatch(pattern);
      }
      expect(en).not.toMatch(CJK_RE);
    }

    for (const domain of AssetDomainSchema.options) {
      expect(DOMAIN_LABELS.zh[domain]).toBeTruthy();
      expect(DOMAIN_LABELS.en[domain]).not.toMatch(CJK_RE);
      for (const g of groupsFor(domain)) {
        expect(groupName(g, "en")).not.toMatch(CJK_RE);
        expect(groupDescription(g, "en")).not.toMatch(CJK_RE);
      }
    }

    for (const dict of [
      EDITOR_LABELS.en,
      PALETTE_MODE_LABELS.en,
      PHASE_LABELS.en,
      STRETCH_MODE_LABELS.en,
      COMMAND_KIND_LABELS.en,
    ]) {
      for (const val of Object.values(dict)) {
        expect(val).not.toMatch(CJK_RE);
      }
    }

    for (const format of STORYBOARD_EXPORT_FORMATS) {
      expect(exportFormatLabel(format, "en")).not.toMatch(CJK_RE);
    }

    for (const d of WIZARD_DOMAINS) {
      expect(d.nameEn).not.toMatch(CJK_RE);
      expect(d.badgeEn).not.toMatch(CJK_RE);
      expect(d.subtitleEn).not.toMatch(CJK_RE);
      expect(d.exampleTitleEn).not.toMatch(CJK_RE);
    }

    for (const s of WIZARD_SKINS) {
      expect(s.nameEn).not.toMatch(CJK_RE);
      expect(s.tagEn).not.toMatch(CJK_RE);
      expect(s.descriptionEn).not.toMatch(CJK_RE);
    }

    for (const opt of LAYOUT_OPTIONS) {
      expect(opt.labelEn).not.toMatch(CJK_RE);
      expect(opt.shortEn).not.toMatch(CJK_RE);
      expect(opt.hintEn).not.toMatch(CJK_RE);
    }

    for (const opt of SFX_OPTIONS) {
      expect(opt.labelEn).not.toMatch(CJK_RE);
      expect(opt.badgeEn).not.toMatch(CJK_RE);
    }

    for (const domain of ["typography", "stickers", "recipes"] as const) {
      for (const item of REGISTRY.assets?.[domain] ?? []) {
        expect(assetName(item, "en", domain)).not.toMatch(CJK_RE);
        expect(assetDescription(item, "en", domain)).not.toMatch(CJK_RE);
      }
    }
  });
});

describe("English asset dictionary coverage", () => {
  const DOMAINS = {
    typography: REGISTRY.assets!.typography,
    stickers: REGISTRY.assets!.stickers,
    effects: REGISTRY.effects.map((entry) => entry.spec),
    palettes: REGISTRY.palettes,
    recipes: REGISTRY.assets!.recipes,
  };
  // Effect specs carry `summaryZh` instead of `descriptionZh`, so the description
  // helper is exercised on the domains that actually render descriptions.
  const DESCRIBED = ["typography", "stickers", "palettes", "recipes"] as const;

  it("covers every catalog asset with pure English name and description", () => {
    const keys = new Set(Object.keys(ASSET_EN));
    const domainTotal = Object.values(DOMAINS).reduce((sum, items) => sum + items.length, 0);
    expect(domainTotal).toBe(1012);
    expect(keys.size).toBe(domainTotal);
    for (const [domain, items] of Object.entries(DOMAINS)) {
      for (const item of items) {
        const key = domain + ":" + item.id;
        const entry = ASSET_EN[key];
        expect(entry, key).toBeTruthy();
        expect(entry!.name.trim().length, key).toBeGreaterThan(0);
        expect(entry!.description.trim().length, key).toBeGreaterThan(8);
        expect(entry!.name, key).not.toBe(item.id);
        expect(entry!.name, key).not.toMatch(FULLWIDTH_RE);
        expect(entry!.description, key).not.toMatch(FULLWIDTH_RE);
      }
    }
    for (const domain of DESCRIBED) {
      for (const item of DOMAINS[domain]) {
        const key = domain + ":" + item.id;
        expect(assetName(item, "en", domain), key).not.toBe(item.id);
        expect(assetDescription(item, "en", domain), key).toBe(ASSET_EN[key]!.description);
      }
    }
    for (const spec of DOMAINS.effects) {
      expect(assetName(spec, "en", "effects"), spec.id).toBe(spec.name);
    }
    for (const palette of DOMAINS.palettes) {
      expect(assetName(palette, "en", "palettes"), palette.id).toBe(palette.name);
    }
  });

  it("keeps English asset copy free of mixed zh punctuation and stray whitespace", () => {
    for (const [key, entry] of Object.entries(ASSET_EN)) {
      expect(entry.name, key).toBe(entry.name.trim());
      expect(entry.description, key).toBe(entry.description.trim());
      expect(entry.name, key).not.toMatch(/[，。、；：（）【】《》]/);
      expect(entry.description, key).not.toMatch(/[，。、；：（）【】《》]/);
    }
  });
});

describe("English asset shelf rendering", () => {
  const board = {
    title: "Test board",
    aspectRatio: "16:9" as const,
    fps: 30,
    paletteId: REGISTRY.palettes[0]!.id,
    shots: [{ shotId: "shot-1", startMs: 0, endMs: 2400, effectId: REGISTRY.effects[0]!.spec.id }],
  };
  const scriptEditor = {
    script: "", changeScript: () => {}, applyRecipe: () => {}, status: "", report: () => {},
  };
  const renderShelf = (domain: "typography" | "stickers" | "palettes" | "recipes") =>
    renderToStaticMarkup(
      createElement(I18nProvider, {
        initialLang: "en",
        children: createElement(AssetShelf, {
          domain, category: "", query: "", board, setBoard: () => {}, palette: REGISTRY.palettes[0]!,
          scriptEditor: scriptEditor as never,
        }),
      }),
    );

  it.each([
    ["typography", "Bold Subtitle Punch", "ft6-subtitle-bold-punch"],
    ["stickers", "Comment Bubble", "st6-comment-bubble-mark"],
    ["recipes", "AI Product Review", "rcp2-ai-review"],
    ["palettes", "AI Monochrome", "ai-monochrome"],
  ] as const)("renders %s cards with English names and no Chinese chrome", (domain, english, id) => {
    const html = renderShelf(domain);
    expect(html).toContain(`data-asset-id="${id}"`);
    expect(html).toContain(english);
    expect(html).not.toContain(`>${id}</h3>`);
    expect(stripSvgAndControls(html)).not.toMatch(CJK_RE);
  });
});

describe("SSR bilingual rendering for Workbench and Wizard", () => {
  it("renders default zh Workbench with pure Chinese labels and no English card subtitles", () => {
    const html = renderToStaticMarkup(createElement(Workbench));
    expect(html).toContain('data-testid="lang-switch"');
    expect(html).toContain('data-testid="lang-zh" aria-pressed="true"');
    expect(html).toContain("场景套餐");
    expect(html).toContain("分镜篮");
    expect(html).toContain("连播预览");
    expect(html).not.toMatch(/<div class="info">[\s\S]*?<p>/);
    for (const pattern of FORBIDDEN_MIXED_ZH_PATTERNS) {
      expect(html).not.toMatch(pattern);
    }
  });

  it("renders pure English Workbench with zero Chinese characters in UI chrome", () => {
    const html = renderToStaticMarkup(
      createElement(I18nProvider, {
        initialLang: "en",
        children: createElement(Workbench),
      }),
    );
    expect(html).toContain('data-testid="lang-en" aria-pressed="true"');
    expect(html).toContain("Scene Templates");
    expect(html).toContain("Storyboard");
    expect(html).toContain("Play Sequence");
    expect(html).toContain("Motion Library");
    expect(html).toContain("Quick Studio");
    expect(stripSvgAndControls(html)).not.toMatch(CJK_RE);
  });

  it("renders pure English Wizard Step 1 with zero Chinese characters in UI chrome", () => {
    const html = renderToStaticMarkup(
      createElement(I18nProvider, {
        initialLang: "en",
        children: createElement(WizardPage),
      }),
    );
    expect(html).toContain("Generate Storyboard");
    expect(html).toContain("Script &amp; Style");
    expect(html).toContain("Finance Obsidian Gold");
    expect(html).toContain("Mount local B-roll folder");
    expect(stripSvgAndControls(html)).not.toMatch(CJK_RE);
  });
});
