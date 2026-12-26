import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { getEffectModule } from "@milkfish/catalog";
import { REGISTRY as registry } from "@milkfish/catalog/registry";
import {
  STORYBOARD_EXPORT_FORMATS,
  exportStoryboardByFormat,
  compileStoryboard,
  expandStoryboardTemplate,
  exportStoryboardAfterEffectsJsx,
  exportStoryboardCssTimeline,
  exportStoryboardGsapTimeline,
  exportStoryboardJianyingPlan,
  JianyingTimelinePlanSchema,
  exportStoryboardRemotionTsx,
  exportStoryboardSrtMarkers,
  type StoryboardSpec,
} from "@milkfish/schema";
import { insuranceExample, parseAnnotatedScript, planStoryboardFromScript } from "@milkfish/planner";
import { SequenceStage } from "../components/SequencePlayer";
import StoryboardBasket from "../components/StoryboardBasket";
import { I18nProvider } from "./i18n";
import {
  applyTemplate, compileForPreview, duplicateShot, exportFormats, sequenceError,
  parseBoardJson, serializeBoardJson, sequencePreview, setShotPalette, timingFile,
} from "./storyboard";
import { isSingleTrack, retimeShots } from "./studio";
import { readBoard, shareUrl } from "./share-url";

const empty: StoryboardSpec = {
  title: "Existing",
  fps: 25,
  aspectRatio: "1:1",
  paletteId: registry.palettes[0]!.id,
  targetTool: "remotion",
  shots: [],
};
const template = registry.templates[0]!;
const board = expandStoryboardTemplate(template, registry);

describe.each(registry.templates)("template $id", (t) => {
  it("replaces the basket with the same defaults as MCP", () => {
    expect(applyTemplate(t, "replace", board)).toEqual(expandStoryboardTemplate(t, registry));
  });

  it("appends from zero then from the last end, preserving settings and IDs", () => {
    const first = applyTemplate(t, "append", empty);
    expect(first.shots[0]!.startMs).toBe(0);
    expect(empty.shots).toEqual([]);
    const next = applyTemplate(t, "append", first);
    expect(next).toEqual({
      ...empty,
      shots: expect.any(Array),
    });
    expect(next.shots.slice(0, t.shots.length)).toEqual(first.shots);
    expect(next.shots[t.shots.length]!.startMs).toBe(first.shots.at(-1)!.endMs);
    expect(new Set(next.shots.map((s) => s.shotId)).size).toBe(2 * t.shots.length);
  });

  it("renders only the active effect at its local timestamp, including cuts and end", () => {
    const compiled = compileForPreview(applyTemplate(t, "replace", empty));
    expect(sequenceError(compiled)).toBe("");
    for (const [index, shot] of compiled.resolvedShots.entries()) {
      expect(sequencePreview(compiled, shot.startMs)).toMatchObject({ index, props: { timeMs: 0 } });
      const time = shot.startMs + 100;
      const effect = getEffectModule(shot.effect.id)!;
      const props = {
        timeMs: 100, durationMs: shot.durationMs, timing: shot.effect.timing,
        aspectRatio: compiled.storyboard.aspectRatio, palette: shot.palette,
        params: effect.paramsSchema.parse(shot.mergedParams),
      };
      const markup = renderToStaticMarkup(createElement(SequenceStage, { compiled, time }));
      expect(markup).toContain(renderToStaticMarkup(createElement(effect.Preview, props)));
    }
    const last = compiled.resolvedShots.at(-1)!;
    expect(sequencePreview(compiled, last.endMs)?.props.timeMs).toBe(last.durationMs);
  });
});

it("keeps the original basket intact on expansion or parameter errors", () => {
  const before = structuredClone(board);
  const shot = template.shots[0]!;
  expect(() => applyTemplate({ ...template, shots: [{ ...shot, durationMs: 1 }] }, "append", board)).toThrow();
  const params = { unexpectedParameter: true };
  expect(() => applyTemplate({ ...template, shots: [{ ...shot, params }] }, "replace", board)).toThrow(/参数/);
  expect(board).toEqual(before);
  const invalid = { ...board, shots: [{ ...board.shots[0]!, params }] };
  const url = new URL(shareUrl(invalid, "https://example.org"));
  expect(() => compileForPreview(readBoard(url.searchParams.get("sb")!))).toThrow(/参数/);
  const compiled = compileStoryboard(invalid, registry);
  const html = renderToStaticMarkup(createElement(SequenceStage, { compiled, time: 0 }));
  expect(html).toContain('role="alert"');
  expect(html).not.toContain("<svg");
});

it("renders an idle gap and preserves absolute times in both downloads", () => {
  const shots = board.shots.map((s, i) => i === 0 ? s : {
    ...s, startMs: s.startMs + 100, endMs: s.endMs + 100,
  });
  const compiled = compileForPreview({ ...board, shots });
  const time = shots[0]!.endMs + 50;
  expect(sequencePreview(compiled, time)).toBeNull();
  const html = renderToStaticMarkup(createElement(SequenceStage, { compiled, time }));
  expect(html).toContain("间隔");
  expect(html).not.toContain("<svg");
  expect(timingFile(compiled, "srt")).toMatchObject({
    name: "Storyboard.srt", text: exportStoryboardSrtMarkers(compiled),
  });
  expect(timingFile(compiled, "remotion-tsx")).toMatchObject({
    name: "Storyboard.tsx", text: exportStoryboardRemotionTsx(compiled),
  });
});

it("keeps handoff available while blocking single-track operations", () => {
  const compiled = compileForPreview({ ...board, shots: [...board.shots].reverse() });
  expect(compiled.markdownBrief).toBeTruthy();
  expect(sequenceError(compiled)).toBeTruthy();
  expect(() => sequencePreview(compiled, 0)).toThrow();
  expect(() => timingFile(compiled, "srt")).toThrow();
  expect(() => timingFile(compiled, "remotion-tsx")).toThrow();
});

describe.each(registry.templates)("handoff for $id", (t) => {
  it("exports deterministic GSAP and ExtendScript files with an explicit gap", () => {
    const source = expandStoryboardTemplate(t, registry);
    const shots = source.shots.map((shot, index) => index === 0 ? shot : {
      ...shot, startMs: shot.startMs + 250, endMs: shot.endMs + 250,
    });
    const compiled = compileForPreview({ ...source, shots });
    const js = timingFile(compiled, "gsap-js");
    const jsx = timingFile(compiled, "after-effects-jsx");
    expect(js).toMatchObject({ name: "Storyboard.js", text: exportStoryboardGsapTimeline(compiled) });
    expect(jsx).toMatchObject({ name: "Storyboard.jsx", text: exportStoryboardAfterEffectsJsx(compiled) });
    expect(js.text).toContain("gsap.timeline({ paused: true })");
    expect(jsx.text).toContain("app.beginUndoGroup");
    for (const shot of shots) {
      expect(js.text).toContain(`"start":${shot.startMs / 1000},`);
      expect(jsx.text).toContain(`layer.inPoint = ${shot.startMs / 1000};`);
      expect(jsx.text).toContain(`layer.outPoint = ${shot.endMs / 1000};`);
    }
  });

  it("copies and downloads the same validated JSON and CSS with an override", () => {
    const source = applyTemplate(t, "replace", empty);
    const palette = registry.palettes.find((p) => p.id !== source.paletteId)!;
    const compiled = compileForPreview(setShotPalette(source, 0, palette.id));
    const json = timingFile(compiled, "jianying-json");
    expect(json.name).toBe("Storyboard.json");
    expect(json.text).toBe(JSON.stringify(exportStoryboardJianyingPlan(compiled), null, 2));
    const plan = JianyingTimelinePlanSchema.parse(JSON.parse(json.text));
    expect(plan.tracks.mainMotionShots[0]!.palette).toEqual(palette);
    const css = timingFile(compiled, "css-timeline");
    expect(css).toMatchObject({ name: "Storyboard.css", text: exportStoryboardCssTimeline(compiled) });
    expect(css.text).toContain(palette.tokens.accent);
    expect(css.text).toContain("prefers-reduced-motion");
  });
});

function renderExportPanel(source: StoryboardSpec) {
  vi.stubGlobal("location", new URL("https://example.org/"));
  try {
    return renderToStaticMarkup(createElement(StoryboardBasket, {
      board: source, panel: "export", timingLocked: !isSingleTrack(source.shots),
      expanded: true, ripple: true, expand: vi.fn(), setRipple: vi.fn(),
      show: vi.fn(), setBoard: vi.fn(), reopen: vi.fn(),
    }));
  } finally {
    vi.unstubAllGlobals();
  }
}

it.each(STORYBOARD_EXPORT_FORMATS)("uses schema content and metadata for %s", format => {
  const compiled = compileForPreview(board);
  const { extension, mimeType, content } = exportStoryboardByFormat(compiled, format);
  const file = timingFile(compiled, format);
  expect(file).toEqual({ name: "Storyboard" + extension, text: content, extension, mimeType });
  expect(timingFile(compiled, format)).toEqual(file);
});

it("exports Final Cut / DaVinci markers as FCPXML 1.9", () => {
  expect(exportFormats.fcpxml).toBe("Final Cut / DaVinci · FCPXML");
  const file = timingFile(compileForPreview(board), "fcpxml");
  expect(file).toMatchObject({ name: "Storyboard.fcpxml", mimeType: "application/xml" });
  expect(file.text).toContain('<fcpxml version="1.9">');
  expect(file.text).toContain("<marker ");
});

it("groups enabled copy and download actions for every format with a live status", () => {
  const dialog = renderExportPanel(board).split("<dialog")[1]!.split("</dialog>")[0]!;
  expect(dialog).toContain('role="status" aria-live="polite"');
  const rows = dialog.split('role="group"').slice(1);
  expect(rows).toHaveLength(STORYBOARD_EXPORT_FORMATS.length);
  const compiled = compileForPreview(board);
  for (const [i, format] of STORYBOARD_EXPORT_FORMATS.entries()) {
    const row = rows[i]!;
    expect(row).toContain(exportFormats[format]);
    expect(row).toContain("复制</button>");
    expect(row).toContain("下载 " + exportStoryboardByFormat(compiled, format).extension + "</button>");
    expect(row).not.toContain("disabled");
  }
});

describe("shot actions", () => {
  const palette = registry.palettes.find((p) => p.id !== board.paletteId)!;
  const first = {
    ...board.shots[0]!, notes: "保留 · Notes", shotId: "shot-3", paletteOverrideId: palette.id,
  };
  const second = {
    ...board.shots[1]!, shotId: "shot-4",
    startMs: first.endMs + 200,
    endMs: first.endMs + 200 + (board.shots[1]!.endMs - board.shots[1]!.startMs),
  };
  const source = { ...board, shots: [first, second] };
  const roundTrip = (value: StoryboardSpec) =>
    readBoard(new URL(shareUrl(value, "https://example.org")).searchParams.get("sb")!);

  it.each([true, false])("duplicates without collisions with ripple=%s", (ripple) => {
    const before = structuredClone(source);
    const next = duplicateShot(source, 0, ripple);
    const copy = next.shots[ripple ? 1 : 2]!;
    const duration = first.endMs - first.startMs;
    const startMs = ripple ? first.endMs : second.endMs;
    expect(copy).toEqual({ ...first, shotId: "shot-5", startMs, endMs: startMs + duration });
    expect(next.shots[ripple ? 2 : 1]).toEqual(ripple ? {
      ...second, startMs: second.startMs + duration, endMs: second.endMs + duration,
    } : second);
    expect(source).toEqual(before);
    expect(roundTrip(next)).toEqual(next);
    expect(sequenceError(compileForPreview(roundTrip(next)))).toBe("");
    expect(duplicateShot(next, 2, ripple).shots).toHaveLength(next.shots.length + 1);
  });

  it("overrides only the requested shot and resets to board inheritance", () => {
    const next = setShotPalette(board, 1, palette.id);
    expect(setShotPalette(board, 0, "!")).toBe(board);
    const compiled = compileForPreview(roundTrip(next));
    expect(compiled.resolvedShots[1]!.palette.id).toBe(palette.id);
    expect(compiled.resolvedShots[0]!.palette.id).toBe(board.paletteId);
    const reset = setShotPalette(next, 1, "");
    expect(reset.shots[1]).not.toHaveProperty("paletteOverrideId");
    expect(compileForPreview(roundTrip(reset)).resolvedShots[1]!.palette.id).toBe(board.paletteId);
  });

  it.each([
    { kind: "overlap", shots: [first, { ...first, shotId: second.shotId }] },
    { kind: "out of order", shots: [second, first] },
  ])("locks $kind without modifying handoff", ({ shots }) => {
    const locked = roundTrip({ ...source, shots });
    const before = structuredClone(locked);
    expect(duplicateShot(locked, 0, true)).toBe(locked);
    expect(duplicateShot(locked, 0, false)).toBe(locked);
    expect(setShotPalette(locked, 0, "")).toBe(locked);
    expect(setShotPalette(locked, 1, palette.id)).toBe(locked);
    expect(locked).toEqual(before);
    const compiled = compileForPreview(locked);
    expect(sequenceError(compiled)).toBeTruthy();
    for (const format of STORYBOARD_EXPORT_FORMATS)
      expect(() => timingFile(compiled, format)).toThrow(/single-track/);
    const html = renderExportPanel(locked);
    expect(html).toContain(sequenceError(compiled));
    expect(html).toMatch(/<button[^>]*disabled[^>]*>时间轴导出<\/button>/);
    expect(html).not.toContain("<dialog");
  });
});

describe("Board JSON", () => {
  const shot = board.shots[0]!;
  const duration = shot.endMs - shot.startMs;
  const first = { ...shot, startMs: 0, endMs: duration };
  const second = { ...first, shotId: first.shotId + "-copy", startMs: duration, endMs: duration * 2 };

  it.each(registry.templates)("round-trips $id with notes and palette overrides", (template) => {
    const source = expandStoryboardTemplate(template, registry);
    source.shots[0]!.notes = "镜头 ✦\nTake two";
    source.shots[0]!.paletteOverrideId = registry.palettes.at(-1)!.id;
    const json = serializeBoardJson(source);
    expect(JSON.parse(json)).toEqual(source);
    expect(parseBoardJson(json)).toEqual(source);
  });

  it("validates defaults and partial parameters for every effect", () => {
    for (const { spec } of registry.effects) {
      const params = Object.fromEntries(Object.entries(spec.defaultParams).slice(0, 1));
      const source = {
        ...empty, aspectRatio: spec.defaultAspectRatio,
        shots: [{ shotId: first.shotId, effectId: spec.id, startMs: 0, endMs: spec.timing.defaultDurationMs, params }],
      };
      expect(parseBoardJson(serializeBoardJson(source))).toEqual(source);
      const key = Object.keys(params)[0];
      if (key) {
        const invalid = { ...source, shots: [{ ...source.shots[0], params: { [key]: null } }] };
        expect(() => parseBoardJson(JSON.stringify(invalid))).toThrow(/参数/);
      }
    }
  });

  it("rejects unknown fields inside parameter rows", () => {
    for (const { spec } of registry.effects) {
      const params = structuredClone(spec.defaultParams);
      const rows = Object.values(params).find(value =>
        Array.isArray(value) && value[0] && typeof value[0] === "object" && !Array.isArray(value[0]));
      if (!Array.isArray(rows)) continue;
      rows[0].unexpectedParameter = true;
      const source = {
        ...empty, aspectRatio: spec.defaultAspectRatio,
        shots: [{ shotId: first.shotId, effectId: spec.id, startMs: 0, endMs: spec.timing.defaultDurationMs, params }],
      };
      expect(() => parseBoardJson(JSON.stringify(source))).toThrow(/参数/);
      return;
    }
    throw Error("Expected an effect with structured rows");
  });

  it("rejects malformed JSON", () => {
    expect(() => parseBoardJson("{")).toThrow(/格式错误.*Malformed JSON/);
  });

  const missing = [...registry.effects.map(e => e.spec.id), ...registry.palettes.map(p => p.id)]
    .reduce((longest, id) => id.length > longest.length ? id : longest, "") + "-missing";

  it.each([
    ["extra fields", { ...board, unexpected: true }],
    ["duplicate shots", { ...board, shots: [first, first] }],
    ["invalid duration", { ...board, shots: [{ ...first, endMs: 1 }] }],
    ["unknown palette", { ...board, paletteId: missing }],
    ["unknown override", { ...board, shots: [{ ...first, paletteOverrideId: missing }] }],
    ["unknown effect", { ...board, shots: [{ ...first, effectId: missing }] }],
    ["invalid later params", { ...board, shots: [first, { ...second, params: { unexpectedParameter: true } }] }],
  ] as const)("rejects %s before replacing the basket", (_, invalid) => {
    let active = board;
    expect(() => { active = parseBoardJson(JSON.stringify(invalid)); }).toThrow(/分镜无效.*Invalid storyboard/);
    expect(active).toBe(board);
  });

  it.each([
    { kind: "overlap", shots: [first, { ...first, shotId: second.shotId }] },
    { kind: "out of order", shots: [second, first] },
  ])("preserves $kind while locking single-track tools", ({ shots }) => {
    const restored = parseBoardJson(serializeBoardJson({ ...board, shots }));
    expect(restored.shots).toEqual(shots);
    expect(isSingleTrack(restored.shots)).toBe(false);
    expect(sequenceError(compileForPreview(restored))).toBeTruthy();
    expect(duplicateShot(restored, 0, true)).toBe(restored);
    expect(retimeShots(restored.shots, 0, 0, duration, true)).toBe(restored.shots);
  });
});

it("plays the marked insurance script across the three workbench aspect ratios", () => {
  for (const aspectRatio of ["16:9", "9:16", "1:1"] as const) {
    const settings = { title: "模拟口播", paletteId: registry.palettes[0]!.id, fps: 30, aspectRatio };
    const storyboard = planStoryboardFromScript({ settings, beats: parseAnnotatedScript(insuranceExample) }, registry);
    const compiled = compileForPreview(parseBoardJson(serializeBoardJson(storyboard)));
    for (const [time, label] of [[900, "先别只看数字！"], [3500, "6.49%"], [8800, "第30年累计"], [15000, "波动可回撤"]] as const) {
      const markup = renderToStaticMarkup(createElement(SequenceStage, { compiled, time }));
      expect(markup).toContain(label);
      expect(markup).not.toMatch(/NaN|Infinity|参数无效/);
      if (time === 15000) expect(markup).toContain("presenterSlot");
    }
  }
});

describe("sequence preview narration strip", () => {
  it("forwards trimmed notes without mutating SVG params and omits the strip when notes are blank", () => {
    const first = { ...board.shots[0]!, notes: "  这份避坑清单建议先点个收藏  " };
    const duration = first.endMs - first.startMs;
    const second = { ...board.shots[1]!, startMs: duration, endMs: duration * 2 };
    delete second.notes;
    const third = { ...board.shots[1]!, shotId: "shot-blank", startMs: duration * 2 + 200, endMs: duration * 3 + 200, notes: "   \n\t  " };
    const compiled = compileForPreview({ ...board, shots: [first, second, third] });

    const activeWithNotes = sequencePreview(compiled, first.startMs + 100)!;
    expect(activeWithNotes.notes).toBe("这份避坑清单建议先点个收藏");
    expect(JSON.stringify(activeWithNotes.props.params)).not.toContain("这份避坑清单建议先点个收藏");
    expect(activeWithNotes.overlay?.text).not.toBe("这份避坑清单建议先点个收藏");

    const zhMarkup = renderToStaticMarkup(createElement(I18nProvider, {
      initialLang: "zh",
      children: createElement(SequenceStage, { compiled, time: first.startMs + 100 }),
    }));
    expect(zhMarkup).toContain('data-testid="sequence-script-line"');
    expect(zhMarkup).toContain("口播");
    expect(zhMarkup).toContain("这份避坑清单建议先点个收藏");

    const enShot = { ...first, notes: "Save this checklist for the next walkthrough." };
    const enCompiled = compileForPreview({ ...board, shots: [enShot] });
    const enMarkup = renderToStaticMarkup(createElement(I18nProvider, {
      initialLang: "en",
      children: createElement(SequenceStage, { compiled: enCompiled, time: enShot.startMs + 100 }),
    }));
    expect(enMarkup).toContain('data-testid="sequence-script-line"');
    expect(enMarkup).toContain("Script");
    expect(enMarkup).toContain("Save this checklist for the next walkthrough.");
    expect(enMarkup).toContain('aria-label="Active shot script"');
    expect(enMarkup.replace(/<svg[\s\S]*?<\/svg>/g, "")).not.toMatch(/[\p{Script=Han}]/u);

    expect(sequencePreview(compiled, second.startMs + 100)?.notes).toBeUndefined();
    const withoutNotesMarkup = renderToStaticMarkup(createElement(SequenceStage, { compiled, time: second.startMs + 100 }));
    expect(withoutNotesMarkup).not.toContain("sequence-script-line");
    expect(withoutNotesMarkup).not.toContain("sequenceScript");

    expect(sequencePreview(compiled, third.startMs + 100)?.notes).toBeUndefined();
    const blankNotesMarkup = renderToStaticMarkup(createElement(SequenceStage, { compiled, time: third.startMs + 100 }));
    expect(blankNotesMarkup).not.toContain("sequence-script-line");
    expect(blankNotesMarkup).not.toContain("sequenceScript");

    const gapMarkup = renderToStaticMarkup(createElement(SequenceStage, { compiled, time: second.endMs + 50 }));
    expect(gapMarkup).not.toContain("sequence-script-line");
    expect(gapMarkup).not.toContain("sequenceScript");
  });
});
