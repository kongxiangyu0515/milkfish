import { describe, expect, it } from "vitest";
import { ASSETS, galleryResults } from "./asset-search";
import { formatStyleDirective, STYLE_ELEMENT_IDS, STYLE_ELEMENT_MAP, STYLE_ELEMENTS,
  styleElementOf } from "./asset-styles";
import { matchScriptLine, matchScriptLineCandidates, supportsBoard } from "./script-line-matcher";
import { formatAnnotatedScript, planScriptAnnotations, scriptExample, selectedAssets } from "./script-storyboard";

describe("visual style registry", () => {
  it("assigns each catalog item exactly once and fills every domain in every style", () => {
    expect(ASSETS).toHaveLength(1012);
    expect(new Set(ASSETS.map(row => row.key)).size).toBe(1012);
    expect(STYLE_ELEMENTS.map(style => style.id)).toEqual(STYLE_ELEMENT_IDS);
    expect(STYLE_ELEMENTS.map(style => style.glyph).join("")).toBe("◈◆✦✎⬡▣◫○");
    for (const row of ASSETS) {
      expect(STYLE_ELEMENT_IDS).toContain(row.styleDna);
      expect(styleElementOf(row.item)).toBe(row.styleDna);
    }
    const domains = ["effects", "typography", "stickers", "palettes", "recipes"];
    const matrix = STYLE_ELEMENT_IDS.map(id => domains.map(domain =>
      ASSETS.filter(row => row.styleDna === id && row.domain === domain).length));
    expect(matrix.flat().every(count => count > 0)).toBe(true);
    expect(domains.map((_, i) => matrix.reduce((total, row) => total + row[i]!, 0)))
      .toEqual([280, 442, 173, 70, 47]);
  });

  it.each(STYLE_ELEMENTS)("validates $id copy, palette, search aliases and export fields", style => {
    expect(STYLE_ELEMENT_MAP[style.id]).toBe(style);
    expect(ASSETS.find(row => row.domain === "palettes" && row.id === style.defaultPaletteId)?.styleDna)
      .toBe(style.id);
    for (const field of ["name", "short", "tagline", "jianyingHint", "dontRule"] as const) {
      expect(style[`${field}Zh`]).toMatch(/^[^A-Za-z]+$/);
      expect(style[`${field}En`]).toMatch(/^[\x20-\x7e]+$/);
    }
    const rows = ASSETS.filter(row => row.styleDna === style.id);
    for (const query of [style.nameZh, style.nameZh.slice(0, 2), style.nameEn, style.shortEn]) {
      const hits = new Set(galleryResults(query));
      expect(rows.every(row => hits.has(row))).toBe(true);
    }
    for (const lang of ["zh", "en"] as const) {
      const header = formatStyleDirective(style.id, lang);
      expect(header.length).toBeLessThan(120);
      expect(header).toMatch(/^\[[^\n]+\]$/);
      expect(header).toContain(lang === "zh" ? style.nameZh : style.nameEn);
      expect(header.slice(1, -1).split(/\s*\|\s*/).slice(1)).toEqual([
        "style:" + style.id, "palette:" + style.defaultPaletteId,
        "motion:" + style.motionProfile, "shotcraft:" + style.shotcraftTheme,
      ]);
    }
  });
});

describe("script style lock", () => {
  it.each(["zh", "en"] as const)("preserves the unlocked %s script and candidate order", lang => {
    const script = scriptExample[lang];
    const line = script.split("\n")[0]!;
    expect(matchScriptLineCandidates(line, lang, { styleDna: "" })).toEqual(matchScriptLineCandidates(line, lang));
    expect(matchScriptLine(line, lang, { styleDna: "" })).toEqual(matchScriptLine(line, lang));
    const { beats } = planScriptAnnotations(script, lang);
    expect(planScriptAnnotations(script, lang, { styleDna: "" }).beats).toEqual(beats);
    const output = formatAnnotatedScript(beats, lang);
    expect(formatAnnotatedScript(beats, lang, "")).toBe(output);
    expect(output.startsWith("1. " + line + "\n")).toBe(true);
    expect(output.match(/MF-\w+-\d+/g)?.slice(0, 3)).toEqual(["MF-FX-262", "MF-TY-220", "MF-ST-088"]);
  });

  it.each(STYLE_ELEMENT_IDS)("fills and rotates compatible %s pools without crossing styles", styleDna => {
    for (const aspectRatio of ["9:16", "1:1", "16:9"] as const) {
      for (const targetTool of ["jianying", "after-effects", "remotion", "chatcut"] as const) {
        const options = { styleDna, aspectRatio, targetTool };
        const match = matchScriptLineCandidates("为什么", "zh", options)!;
        expect(match.effects.every(row => supportsBoard(row, options))).toBe(true);
        for (const pool of [match.effects, match.typography, match.stickers]) {
          expect(new Set(pool.map(row => row.key)).size).toBeGreaterThanOrEqual(3);
          expect(pool.every(row => row.styleDna === styleDna)).toBe(true);
        }
      }
    }
    const { beats } = planScriptAnnotations("warning. warning. warning.", "en", { styleDna });
    expect(new Set(beats.map(beat => selectedAssets(beat)[0].key)).size).toBe(3);
  });

  it.each(["zh", "en"] as const)("changes %s selections and prepends only the requested header", lang => {
    const script = scriptExample[lang];
    const unlocked = planScriptAnnotations(script, lang).beats;
    const selections = (["editorial-paper", "cyber-hud"] as const).map(styleDna => {
      const { beats } = planScriptAnnotations(script, lang, { styleDna });
      expect(beats.map(b => [b.text, b.mode])).toEqual(unlocked.map(b => [b.text, b.mode]));
      const rows = beats.filter(b => b.mode === "matched").flatMap(selectedAssets);
      expect(rows.every(row => row.styleDna === styleDna)).toBe(true);
      expect(matchScriptLine("warning", lang, { styleDna })!.assets.every(row => row.styleDna === styleDna)).toBe(true);
      expect(formatAnnotatedScript(beats, lang, styleDna))
        .toBe(formatStyleDirective(styleDna, lang) + "\n" + formatAnnotatedScript(beats, lang));
      return rows.map(row => row.key);
    });
    expect(selections[0]).not.toEqual(selections[1]);
  });
});
