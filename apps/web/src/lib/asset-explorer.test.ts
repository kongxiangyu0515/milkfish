import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { parseAnnotatedScript, planStoryboardFromScript } from "@milkfish/planner";
import { getEffectModule, OverlayArt } from "@milkfish/catalog";
import { starterKits, appendKit, blankPresenter } from "./starter-kits";
import { EditorGuide, MotionSpec } from "../components/EffectInspector";
import { assetName } from "./catalog-i18n";
import { englishCaption, englishScript, englishSample } from "./preview-samples";
import { REGISTRY } from "@milkfish/catalog/registry";
import { AssetDomainSchema, BeatIntentSchema, groupsFor, type AssetDomain } from "@milkfish/schema";
import { AssetExplorer } from "../components/AssetExplorer";
import { I18nProvider } from "./i18n";
import { ASSET_REFS, formatScriptAnnotation } from "./asset-refs";
import { ASSETS, FEATURED, searchAssets } from "./asset-search";
import { INTENT_LABELS, PAGE_SIZE, SCENES, STYLE_TREE } from "./asset-taxonomy";
import { catalogLabel, catalogMessages, tCat } from "./messages-catalog";
import { searchCommands } from "./commands";

const nonEnglish = /[\p{Script=Han}\u3000-\u303f\uff01-\uff60]/u;

const counts = {
  typography: [28, 34, 34, 34, 26, 18, 39, 39, 26, 37, 26, 33, 27, 41],
  stickers: [38, 33, 29, 28, 22, 12, 11],
  effects: [23, 17, 39, 40, 22, 20, 7, 5, 49, 12, 26, 20],
  palettes: [1, 20, 21, 11, 17],
  recipes: [15, 10, 17, 5],
};

function render(domain: AssetDomain, query = "") {
  const palette = REGISTRY.palettes[0]!;
  return renderToStaticMarkup(createElement(I18nProvider, {
    initialLang: "en",
    children: createElement(AssetExplorer, {
      domain, query, palette, add: vi.fn(), inspect: vi.fn(), setBoard: vi.fn(),
      board: { title: "Test", aspectRatio: "16:9", fps: 30, paletteId: palette.id, shots: [] },
      scriptEditor: { script: "", changeScript: vi.fn(), applyRecipe: vi.fn(), status: "", report: vi.fn() },
    }),
  }));
}

describe("creator catalog", () => {
  it("keeps English gallery examples within their effect schemas", () => {
    const errors: string[] = [];
    expect(REGISTRY.effects).toHaveLength(280);
    for (const { spec } of REGISTRY.effects) {
      const sample = englishSample(spec.defaultParams);
      const { paramsSchema, Preview } = getEffectModule(spec.id)!;
      const parsed = paramsSchema.safeParse(sample);
      if (!parsed.success) errors.push(spec.id + " " + parsed.error.issues.map(i => i.path + ":" + i.message).join(", "));
      expect(JSON.stringify(sample)).not.toMatch(nonEnglish);
      const durationMs = spec.timing.defaultDurationMs;
      for (const fraction of [0, .3, .45, .5, .7, 1]) {
        const svg = renderToStaticMarkup(createElement(Preview, {
          timeMs: durationMs * fraction, durationMs, timing: spec.timing, aspectRatio: "16:9",
          palette: REGISTRY.palettes[0]!, locale: "en", params: sample,
        }));
        if (nonEnglish.test(svg)) {
          errors.push(spec.id + " " + svg.match(nonEnglish)?.[0]);
          break;
        }
      }
    }
    expect(errors).toEqual([]);
  }, 30000);

  it("appends four localized shots without rewriting existing content", () => {
    const empty = { title: "My board", aspectRatio: "16:9" as const, fps: 30, paletteId: REGISTRY.palettes[0]!.id, shots: [] };
    const board = { ...empty, shots: [blankPresenter(empty)] };
    for (const kit of starterKits) {
      for (const lang of ["en", "zh"] as const) {
        const next = appendKit(board, lang, kit);
        expect(next.shots).toHaveLength(5);
        expect(next.shots[0]).toEqual(board.shots[0]);
        if (lang === "en") expect(JSON.stringify(next.shots)).not.toMatch(nonEnglish);
      }
    }
  });

  it("describes every Chinese beat and retains the source", () => {
    for (const { spec } of REGISTRY.effects) {
      const html = renderToStaticMarkup(createElement(I18nProvider, {
        initialLang: "zh", children: createElement(MotionSpec, { spec }),
      }));
      expect(html.match(/data-beat-description="true">[^<]*\p{Script=Han}/gu), spec.id).toHaveLength(spec.motionBeats.length);
      expect(html).toContain("<details>");
    }
  });

  it("keeps English instructions and beat descriptions localized for every effect", () => {
    for (const entry of REGISTRY.effects) {
      const html = renderToStaticMarkup(createElement(I18nProvider, {
        initialLang: "en", children: [
          createElement(MotionSpec, { key: "beats", spec: entry.spec }),
          createElement(EditorGuide, { key: "guide", entry, target: undefined }),
        ],
      }));
      expect(html, entry.spec.id).not.toMatch(nonEnglish);
    }
  });

  it("localizes all overlay previews and the recipe script", () => {
    expect(englishScript).not.toMatch(nonEnglish);
    const board = planStoryboardFromScript({
      settings: { title: "Example", aspectRatio: "16:9", fps: 30, paletteId: REGISTRY.palettes[0]!.id },
      beats: parseAnnotatedScript(englishScript), recipeId: "insurance-talk",
    }, REGISTRY);
    expect(board.shots).toHaveLength(4);
    const { typography, stickers } = REGISTRY.assets!;
    expect([typography.length, stickers.length]).toEqual([442, 173]);
    for (const asset of [...typography, ...stickers]) {
      const props = "fontRole" in asset
        ? { overlay: { typography: asset }, sampleOverride: englishCaption(asset) }
        : { overlay: { sticker: asset }, ariaLabel: assetName(asset, "en", "stickers") };
      const svg = renderToStaticMarkup(createElement(OverlayArt, {
        ...props, sample: true, locale: "en", palette: REGISTRY.palettes[0]!,
      }));
      expect(svg, asset.id).not.toMatch(nonEnglish);
      expect(svg).toMatch(/aria-label="[^"]+"/);
    }
  });

  it("mirrors the handbook and indexes all references exactly once", () => {
    const url = new URL("../../../../templates/effects-taxonomy.json", import.meta.url);
    type Preset = { domain: string; id: string; ref: string };
    const source: { categories: { presets: Preset[] }[] } = JSON.parse(readFileSync(url, "utf8"));
    const entries = source.categories.flatMap(c => c.presets.map(p => [p.domain + ":" + p.id, p.ref]));
    expect(entries).toHaveLength(1012);
    expect(ASSET_REFS).toEqual(Object.fromEntries(entries));
    expect(new Set(Object.values(ASSET_REFS)).size).toBe(1012);
    expect(Object.fromEntries(ASSETS.map(row => [row.key, row.ref]))).toEqual(ASSET_REFS);
    expect(formatScriptAnnotation("typography", "impact-burst", "爆裂震撼章", "zh"))
      .toBe("[花字: 爆裂震撼章 | MF-TY-001]");
    expect(formatScriptAnnotation("typography", "alert-bar", "Alert Bar", "en"))
      .toBe("[Fancy Text: Alert Bar | MF-TY-019]");
  });

  it.each(AssetDomainSchema.options)("partitions %s by style and renders one page", domain => {
    const rows = ASSETS.filter(row => row.domain === domain);
    const ids = Object.values(STYLE_TREE[domain]).flat();
    const leaves = ids.map(id => rows.filter(row => row.style === id));
    expect(leaves.map(items => items.length)).toEqual(counts[domain]);
    expect(leaves.flat()).toHaveLength(rows.length);
    expect(new Set(leaves.flat().map(row => row.key)).size).toBe(rows.length);
    if (domain === "effects") expect(new Set(ids)).toEqual(new Set(groupsFor(domain).map(g => g.id)));
    const html = render(domain);
    expect(html.match(/data-asset-id=/g)).toHaveLength(24);
    expect(html.replace(/<svg[\s\S]*?<\/svg>|<[^>]+>/g, "")).not.toMatch(/[\u4e00-\u9fff\uff00-\uffef]/);
    if (domain === "effects") {
      expect(html).not.toMatch(/[\p{Script=Han}\uff00-\uffef]/u);
      expect(html.match(/<svg/g)?.length).toBeLessThan(90);
      expect(Buffer.byteLength(html)).toBeLessThan(240000);
    }
    for (const row of FEATURED.filter(row => row.domain === domain).slice(0, PAGE_SIZE))
      expect(html.includes('data-asset-id="' + row.id + '"')).toBe(true);
  });

  it("keeps all nine scenes useful and essential cards on the first page", () => {
    expect(SCENES).toHaveLength(10);
    for (const id of SCENES) expect(ASSETS.some(row => row.scenes.includes(id))).toBe(true);
    expect(PAGE_SIZE).toBe(24);
    for (const id of ["ft6-subtitle-bold-punch", "st6-comment-bubble-mark", "rcp2-ai-review",
      "insurance-talk", "ai-monochrome"]) {
      const row = ASSETS.find(a => a.id === id)!;
      expect(FEATURED.filter(a => a.domain === row.domain).slice(0, PAGE_SIZE)).toContain(row);
    }
  });

  it("shares reference, bilingual, AND and sparse lookup across domains and commands", () => {
    expect(searchAssets("")).toHaveLength(1027);
    for (const [q, id] of [["ＭＦ－ＴＹ－０１９", "alert-bar"], ["MF-FX-001", "article-highlight"]] as const) {
      expect(searchAssets(q)[0]).toMatchObject({ rank: 0, row: { id } });
      expect(searchCommands(q)[0]?.item.id).toBe(id);
      expect(render("recipes", q)).toContain('data-asset-id="' + id + '"');
    }
    for (const q of ["红底白字警报条", "Alert Bar"])
      expect(searchAssets(q)[0]).toMatchObject({ rank: 1, row: { id: "alert-bar" } });
    expect(searchAssets("红底 alert")[0]?.row.id).toBe("alert-bar");
    expect(searchAssets("财经 警告").length).toBeGreaterThan(0);
    expect(searchAssets("红底 ☃")).toEqual([]);
    expect(searchAssets("alrtbr").some(hit => hit.row.id === "alert-bar" && hit.rank >= 5)).toBe(true);
  });

  it("localizes every domain, scene, style, control and recipe intent", () => {
    for (const [zh, en] of Object.entries(catalogMessages)) {
      expect(tCat(zh, "zh")).not.toMatch(/[A-Za-z]/);
      expect(tCat(zh, "en")).toBe(en);
      expect(en).not.toMatch(/[\u3000-\u303f\u4e00-\u9fff\uff00-\uffef]/);
    }
    for (const id of [...AssetDomainSchema.options, ...SCENES,
      ...Object.values(STYLE_TREE).flatMap(tree => Object.values(tree).flat())]) {
      expect(catalogLabel(id, "zh")).toMatch(/[\u4e00-\u9fff]/);
      expect(catalogLabel(id, "en")).toMatch(/[a-z]/i);
    }
    expect(Object.keys(INTENT_LABELS).sort()).toEqual([...BeatIntentSchema.options].sort());
    for (const { zh, en } of Object.values(INTENT_LABELS)) {
      expect(zh).not.toMatch(/[a-z]/i);
      expect(en).not.toMatch(/[\u4e00-\u9fff]/);
    }
  });
});

describe("asset preferences", () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.resetModules(); });
  it("survives disabled storage", async () => {
    const denied = () => { throw new Error("denied"); };
    vi.stubGlobal("localStorage", { getItem: denied, setItem: denied });
    const prefs = await import("./asset-prefs");
    prefs.toggleFavorite(ASSETS[0]!.key);
    expect(prefs.getAssetPrefs().favorites).toEqual([ASSETS[0]!.key]);
  });
  it("persists bounded lists and records only successful copies", async () => {
    const data = new Map<string, string>();
    vi.stubGlobal("localStorage", { getItem: data.get.bind(data), setItem: data.set.bind(data) });
    const writeText = vi.fn();
    vi.stubGlobal("navigator", { clipboard: { writeText } });
    const prefs = await import("./asset-prefs");
    for (const row of ASSETS.slice(0, 201)) prefs.toggleFavorite(row.key);
    for (const row of ASSETS.slice(0, 13)) await prefs.copyAnnotation(row, "en");
    await prefs.copyAnnotation(ASSETS[2]!, "zh");
    writeText.mockRejectedValueOnce(new Error("denied"));
    await expect(prefs.copyAnnotation(ASSETS[0]!, "zh")).rejects.toThrow("denied");
    vi.resetModules();
    const { favorites, recent } = (await import("./asset-prefs")).getAssetPrefs();
    expect(favorites).toHaveLength(200);
    expect(favorites[0]).toBe(ASSETS[200]!.key);
    expect(recent).toHaveLength(12);
    expect(recent[0]?.key).toBe(ASSETS[2]!.key);
    expect(new Set(recent.map(c => c.key)).size).toBe(12);
  });
});
