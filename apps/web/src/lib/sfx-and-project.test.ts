import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { REGISTRY } from "@milkfish/catalog/registry";
import type { StoryboardSpec } from "@milkfish/schema";
import { CatalogPage } from "../components/AssetShelf";
import { SequencePlayer } from "../components/SequencePlayer";
import StoryboardBasket from "../components/StoryboardBasket";
import { ASSETS } from "./asset-search";
import { I18nProvider, type Lang } from "./i18n";
import { SFX_CUES, sfxOptionLabel, sfxShortLabel } from "./sfx-labels";
import { blankPresenter } from "./starter-kits";
import { loadStoredBoard, saveStoredBoard } from "./storage";
import { boardExportFilename, compileForPreview, parseBoardJson, serializeBoardJson, setShotSfx } from "./storyboard";

const empty: StoryboardSpec = {
  title: "Project", fps: 30, aspectRatio: "16:9", targetTool: "remotion",
  paletteId: REGISTRY.palettes[0]!.id, shots: [],
};
const overlay = {
  typographyId: REGISTRY.assets!.typography[0]!.id,
  stickerId: REGISTRY.assets!.stickers[0]!.id,
  text: "My caption",
};
const first = { ...blankPresenter(empty), overlay };
const board: StoryboardSpec = {
  ...empty, shots: [first, { ...first, shotId: "second", startMs: first.endMs, endMs: first.endMs * 2 }],
};
const project = setShotSfx(board, 0, "impact-boom");
afterEach(() => vi.unstubAllGlobals());

it("changes only the chosen shot and removes the optional field when muted", () => {
  expect(first).not.toHaveProperty("sfxHint");
  expect(project.shots[0]).toEqual({ ...first, sfxHint: "impact-boom" });
  expect(project.shots[1]).toBe(board.shots[1]);
  expect(setShotSfx(project, 0, "")).toStrictEqual(board);
  expect(setShotSfx(project, 0, undefined)).toStrictEqual(board);
  expect(setShotSfx(project, 0, "impact-boom")).toBe(project);
  expect(setShotSfx(project, -1, "pop")).toBe(project);
});

it("round-trips raw Storyboard.board.json backups, project files and local drafts", () => {
  const legacy = JSON.stringify({ ...board, shots: [{ ...first, sfxHint: "impact-boom" }, board.shots[1]] });
  const restored = parseBoardJson(legacy);
  expect(restored).toEqual(project);
  expect(parseBoardJson(serializeBoardJson(restored))).toEqual(project);
  let saved = "";
  const storage = { getItem: () => saved, setItem: (_: string, value: string) => { saved = value; }, removeItem: vi.fn() };
  expect(saveStoredBoard(storage, restored)).toBe(true);
  expect(loadStoredBoard(storage)).toEqual(project);
});

it.each([
  [" 我的分镜 ", "我的分镜"],
  ["my-storyboard", "my-storyboard"],
  ["../ Test   /\\" + '"<>|*?:' + "\n draft... ", "Test draft"],
  ["  ...  ", "storyboard"],
  ["", "storyboard"],
  ["CON.txt", "_CON.txt"],
  ["🎬".repeat(100), "🎬".repeat(60)],
])("sanitizes project title %s", (title, stem) => {
  const name = boardExportFilename(title);
  expect(name).toBe(stem + ".milkfish.json");
  expect(new TextEncoder().encode(name).length).toBeLessThanOrEqual(255);
});

describe.each(["zh", "en"] as const)("localized cues (%s)", (lang: Lang) => {
  const zh = lang === "zh";
  const render = (children: ReactElement) => renderToStaticMarkup(createElement(I18nProvider, { initialLang: lang, children }));
  const short = zh ? ["静音", "重击音", "清脆音", "划过音", "弹出音"] : ["Muted", "Impact", "Ding", "Whoosh", "Pop"];

  it("keeps cue labels in the selected language", () => {
    expect(SFX_CUES.map(cue => sfxShortLabel(cue, lang))).toEqual(short);
    expect(sfxShortLabel(undefined, lang)).toBe(short[0]);
    expect(sfxOptionLabel(undefined, lang)).toBe(zh ? "无音效" : "No SFX");
    for (const cue of SFX_CUES) expect(sfxOptionLabel(cue, lang)).not.toMatch(zh ? /[a-z]/i : /\p{Script=Han}/u);
  });

  it.each(SFX_CUES)("renders the player without a raw cue for '%s'", cue => {
    const compiled = compileForPreview(setShotSfx(board, 0, cue));
    const html = render(createElement(SequencePlayer, { compiled, close: vi.fn() }));
    if (cue) {
      expect(html).toContain("♪ " + short[SFX_CUES.indexOf(cue)]);
      expect(html).not.toContain("♪ " + cue);
    } else expect(html).not.toContain("♪");
  });

  it.each(["typography", "stickers"] as const)("labels %s cards", domain => {
    const row = ASSETS.find(asset => asset.domain === domain)!;
    if (!("sfxHint" in row.item)) throw Error("Missing asset cue");
    const html = render(createElement(CatalogPage, {
      domain, results: [row], pageKey: domain, board, setBoard: vi.fn(), palette: REGISTRY.palettes[0]!,
      scriptEditor: { script: "", changeScript: vi.fn(), applyRecipe: vi.fn(), status: "", report: vi.fn() },
    }));
    expect(html).toContain("♪ " + sfxShortLabel(row.item.sfxHint, lang));
  });

  it("shows one selector per shot, the project importer and a nonempty draft badge", () => {
    vi.stubGlobal("location", new URL("https://example.org/"));
    const basket = (source: StoryboardSpec) => render(createElement(StoryboardBasket, {
      board: source, panel: "import", timingLocked: false, expanded: true, ripple: true,
      expand: vi.fn(), setRipple: vi.fn(), show: vi.fn(), setBoard: vi.fn(), reopen: vi.fn(),
    }));
    const html = basket(project);
    const badge = zh ? "已自动暂存本机" : "Auto-saved locally";
    expect(html).toContain(badge);
    expect(basket(empty)).not.toContain(badge);
    expect(html.match(/data-testid="shot-sfx-select"/g)).toHaveLength(2);
    expect(html).toContain(zh ? "分镜音效提示" : "Shot SFX cue");
    for (const cue of SFX_CUES) expect(html).toContain(sfxOptionLabel(cue, lang));
    expect(html).toContain(zh ? "导出分镜工程" : "Export project");
    expect(html).toContain(zh ? "导入分镜工程" : "Import project");
    expect(html).toContain('accept=".milkfish.json,.json,application/json"');
    expect(html).toContain(".board.json");
  });
});
