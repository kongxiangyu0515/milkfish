import ts from "typescript";
import { describe, expect, it, vi } from "vitest";
import {
  JianyingTimelinePlanSchema, exportStoryboardJianyingPlan, exportStoryboardCssTimeline,
  exportStoryboardGsapTimeline, exportStoryboardAfterEffectsJsx, exportStoryboardFcpxml,
  STORYBOARD_EXPORT_FORMATS, StoryboardExportFormatSchema, exportStoryboardByFormat,
  RegistrySnapshotV1Schema, RegistrySnapshotV2Schema, StoryboardTemplateSchema,
  normalizeRegistrySnapshot, projectRegistryV1, expandStoryboardTemplate, validateSingleTrackTimeline,
  resolveSequenceFrame, exportStoryboardSrtMarkers, exportStoryboardRemotionTsx,
  CATEGORY_DEFINITIONS, CompiledStoryboardSchema, EffectRegistryEntrySchema, PALETTE_TOKEN_KEYS,
  PaletteSpecSchema, PhaseProgressSchema, RegistrySnapshotSchema, StoryboardSpecSchema,
  TargetToolIdSchema, TimingModelSchema, compileStoryboard, formatTimecode, resolvePhaseProgress,
  springProgress, staggerProgress, type StoryboardSpec, type TimingModel,
} from "../index";

const timing: TimingModel = {
  enterMs: 200, holdMs: 500, exitMs: 300, fps: 30,
  minDurationMs: 100, maxDurationMs: 5000, defaultDurationMs: 1000,
  stretchMode: "hold", stretchNote: "Stretch the center.",
};
const resolve = (time: number, duration = 1000, overrides: Partial<TimingModel> = {}) =>
  resolvePhaseProgress(time, duration, { ...timing, ...overrides });

describe("phase resolution", () => {
  it("keeps edges fixed and clamps both endpoints", () => {
    expect(resolve(-1)).toMatchObject({ phase: "enter", rawProgress: 0, enterProgress: 0, holdProgress: 0 });
    expect(resolve(100)).toMatchObject({ enterProgress: 0.5, exitProgress: 0 });
    expect(resolve(200)).toMatchObject({ phase: "hold", enterProgress: 1, holdProgress: 0 });
    expect(resolve(950, 2000)).toMatchObject({ effectiveHoldMs: 1500, holdProgress: 0.5 });
    expect(resolve(700)).toMatchObject({ phase: "exit", holdProgress: 1, exitProgress: 0 });
    expect(resolve(850).exitProgress).toBe(0.5);
    expect(resolve(1001)).toMatchObject({ rawProgress: 1, exitProgress: 1 });
  });
  it.each(["hold", "loop"] as const)("compresses %s edges and skips hold when they cannot fit", stretchMode => {
    const at = (t: number) => resolve(t, 300, { stretchMode, holdMs: 100, exitMs: 400 });
    expect(at(99)).toMatchObject({ phase: "enter", enterProgress: 0.99, holdProgress: 0, exitProgress: 0 });
    expect(at(100)).toMatchObject({
      effectiveEnterMs: 100, effectiveHoldMs: 0, effectiveExitMs: 200,
      phase: "exit", enterProgress: 1, holdProgress: 1, exitProgress: 0,
    });
    expect(at(200).exitProgress).toBe(0.5);
    expect(at(301)).toEqual(at(300));
  });
  it.each([0, 100, 400, 500])("wraps exactly until exit for a %i ms loop", holdMs => {
    const cycle = Math.max(400, holdMs);
    const exitStart = timing.enterMs + 3 * cycle;
    const at = (t: number) => resolve(t, exitStart + timing.exitMs, { stretchMode: "loop", holdMs });
    for (const wrap of [timing.enterMs + cycle, timing.enterMs + 2 * cycle]) {
      expect(at(wrap - 1).holdProgress).toBeCloseTo(1 - 1 / cycle, 10);
      expect(at(wrap)).toMatchObject({ phase: "hold", holdProgress: 0, exitProgress: 0 });
      expect(at(wrap + 1).holdProgress).toBeCloseTo(1 / cycle, 10);
    }
    expect(at(exitStart - 1).phase).toBe("hold");
    expect(at(exitStart)).toMatchObject({ phase: "exit", holdProgress: 1, exitProgress: 0 });
    expect(at(exitStart + 1).exitProgress).toBeCloseTo(1 / timing.exitMs, 10);
  });
  it.each(["hold", "loop", "scale"] as const)("steps across zero phases and clamps %s overshoot", stretchMode => {
    const at = (t: number, duration = 1000, overrides: Partial<TimingModel> = {}) =>
      resolve(t, duration, { stretchMode, ...overrides });
    expect(at(-100)).toEqual(at(0));
    expect(at(0)).toMatchObject({ phase: "enter", rawProgress: 0, enterProgress: 0 });
    expect(at(0, 800, { enterMs: 0 })).toMatchObject({ phase: "hold", enterProgress: 1, holdProgress: 0 });
    expect(at(200, 500, { holdMs: 0 })).toMatchObject({
      phase: "exit", enterProgress: 1, holdProgress: 1, exitProgress: 0,
    });
    expect(at(699, 700, { exitMs: 0 })).toMatchObject({ phase: "hold", exitProgress: 0 });
    expect(at(700, 700, { exitMs: 0 })).toMatchObject({ phase: "exit", holdProgress: 1, exitProgress: 1 });
    expect(at(0, 0)).toMatchObject({
      phase: "exit", rawProgress: 0, enterProgress: 1, holdProgress: 1, exitProgress: 1,
      effectiveEnterMs: 0, effectiveHoldMs: 0, effectiveExitMs: 0,
    });
    expect(at(700)).toMatchObject({ phase: "exit", holdProgress: 1, exitProgress: 0 });
    expect(at(5000)).toEqual(at(1000));
    expect(at(5000)).toMatchObject({ phase: "exit", rawProgress: 1, enterProgress: 1, holdProgress: 1, exitProgress: 1 });
  });
  it("scales by the phase sum even when default duration differs", () => {
    expect(resolve(900, 2000, { stretchMode: "scale", defaultDurationMs: 900 })).toMatchObject({
      effectiveEnterMs: 400, effectiveHoldMs: 1000, effectiveExitMs: 600, holdProgress: 0.5,
    });
  });
  it("repeats only during hold with a minimum cycle of 400 ms", () => {
    const loop = (t: number, holdMs = 500) => resolve(t, 2000, { stretchMode: "loop", holdMs });
    expect(loop(199).holdProgress).toBe(0);
    expect(loop(700).holdProgress).toBe(0);
    expect(loop(950).holdProgress).toBe(0.5);
    expect(loop(800, 100).holdProgress).toBe(0.5);
    expect(loop(1700)).toMatchObject({ phase: "exit", holdProgress: 1 });
  });
  it.each(["hold", "scale", "loop"] as const)("handles zero-length phases in %s", stretchMode => {
    for (const duration of [0, 1, 1234]) {
      for (const t of [0, 0.3, 0.5, 0.7, 1]) {
        const p = resolve(t * duration, duration, { stretchMode, enterMs: 0, exitMs: 0 });
        expect(PhaseProgressSchema.parse(p)).toEqual(p);
        expect(p.effectiveHoldMs).toBeCloseTo(duration);
      }
    }
  });
  it("pins springs and distributes staggered animations", () => {
    expect([0, 1].map(t => springProgress(t))).toEqual([0, 1]);
    for (const damping of [10, 20, 30]) expect(Number.isFinite(springProgress(0.5, 100, damping))).toBe(true);
    expect([0, 1, 2].map(i => staggerProgress(0.5, i, 3))).toEqual([1, 0.5, 0]);
  });
});

it.each([
  [-1, "00:00.00"], [3200, "00:03.20"], [59999, "01:00.00"], [6000010, "100:00.01"],
] as const)("formats %i ms", (ms, expected) => expect(formatTimecode(ms)).toBe(expected));

const labels = { name: "Test", nameZh: "测试", description: "Sample", descriptionZh: "示例" };
const palette = PaletteSpecSchema.parse({
  ...labels, id: "base", mode: "light", tags: [],
  tokens: Object.fromEntries(PALETTE_TOKEN_KEYS.map(k => [k, "#F6F1E7"])),
});
const entry = EffectRegistryEntrySchema.parse({
  sourcePath: "fixture",
  spec: {
    id: "slide", name: "Slide", nameZh: "滑入", category: "overlays", version: "1.0.0",
    summary: "Move", summaryZh: "移动", tags: [], useCases: ["Titles"],
    supportedAspectRatios: ["16:9"], defaultAspectRatio: "16:9", timing,
    motionBeats: [{ phase: "enter", atPercent: 0, description: "Rise", easing: "linear" }],
    paramFields: [], defaultParams: { size: 20, title: "Hi" }, aiDescription: "Move upward",
  },
  adapters: Object.fromEntries(TargetToolIdSchema.options.map(tool => [tool, {
    tool, summary: "Slide up", steps: ["Keyframe Y"], keyParameters: { y: 10 },
  }])),
});
const registry = RegistrySnapshotSchema.parse({
  schemaVersion: "1.0.0", generatedAt: "2026-01-01T00:00:00Z",
  categories: CATEGORY_DEFINITIONS.map(c => ({ ...c, effectCount: Number(c.id === "overlays") })),
  palettes: [palette, { ...palette, id: "alt", tokens: { ...palette.tokens, bg: "#111111" } }],
  effects: [entry],
});
const shot = { shotId: "a", effectId: "slide", startMs: 1000, endMs: 3000 };
const board: StoryboardSpec = {
  title: "Intro", aspectRatio: "16:9", fps: 30, paletteId: "base",
  shots: [{ ...shot, paletteOverrideId: "alt", params: { title: "你好" }, notes: "Narration" },
    { ...shot, shotId: "b", startMs: 0, endMs: 1000 }],
};

describe("storyboard", () => {
  it("round-trips exact intervals when both displayed timecodes collide", () => {
    const shots = [
      { ...shot, shotId: "a", startMs: 1001, endMs: 3101 },
      { ...shot, shotId: "b", startMs: 1004, endMs: 3104 },
    ];
    const { mcpShortPrompt } = compileStoryboard({ ...board, shots }, registry);
    const intervals = mcpShortPrompt.matchAll(/^(\S+) 00:01\.00 - 00:03\.10 (\d+)-(\d+)ms /gm);
    const restored = Array.from(intervals, ([, shotId, start, end]) => ({
      shotId, startMs: Number(start), endMs: Number(end),
    }));
    expect(restored).toEqual(shots.map(({ shotId, startMs, endMs }) => ({ shotId, startMs, endMs })));
  });
  it("preserves shot order, resolves overrides and supplies portable instructions", () => {
    const result = compileStoryboard({ ...board, targetTool: "remotion" }, registry);
    expect(CompiledStoryboardSchema.parse(result)).toEqual(result);
    expect(result.totalDurationMs).toBe(3000);
    expect(result.resolvedShots[0]).toMatchObject({
      palette: { id: "alt" }, mergedParams: { size: 20, title: "你好" },
      phaseBreakdown: { enterMs: 200, holdMs: 1500, exitMs: 300, stretchMode: "hold" },
      adapterRecipe: entry.adapters.remotion, timecode: "00:01.00 - 00:03.00",
    });
    expect(result.resolvedShots[1]?.palette).toEqual(palette);
    for (const part of ["#111111", "#F6F1E7", "Rise", "Keyframe Y", "Narration", "你好", "1500"]) {
      expect(result.markdownBrief).toContain(part);
    }
    expect(result.mcpShortPrompt).toContain("slide");
    expect(result.mcpShortPrompt).toContain("00:03.00");
    expect(entry.spec.defaultParams.title).toBe("Hi");
  });
  it("keeps recipes optional and empty baskets valid", () => {
    expect(compileStoryboard(board, registry).resolvedShots[0]?.adapterRecipe).toBeUndefined();
    expect(compileStoryboard({ ...board, shots: [] }, registry).totalDurationMs).toBe(0);
  });
  it("rejects invalid references, durations and aspect ratios", () => {
    const compile = (changes: Partial<StoryboardSpec>) => compileStoryboard({ ...board, ...changes }, registry);
    expect(() => compile({ paletteId: "absent" })).toThrow(/absent/);
    expect(() => compile({ shots: [{ ...shot, paletteOverrideId: "missing" }] })).toThrow(/missing/);
    expect(() => compile({ shots: [{ ...shot, effectId: "unknown-id" }] })).toThrow(/unknown-id/);
    expect(() => compile({ aspectRatio: "1:1" })).toThrow(/1:1/);
    for (const endMs of [1001, 7000]) expect(() => compile({ shots: [{ ...shot, endMs }] })).toThrow(/duration/);
  });
});

it("rejects missing, malformed and extra tokens", () => {
  expect(PALETTE_TOKEN_KEYS).toHaveLength(13);
  for (const patch of [{ bg: undefined }, { accent: "red" }, { extra: "#123456" }]) {
    expect(PaletteSpecSchema.safeParse({ ...palette, tokens: { ...palette.tokens, ...patch } }).success).toBe(false);
  }
});

it("checks timing, IDs, intervals, adapter consistency and registry counts", () => {
  for (const patch of [{ fps: 0 }, { exitMs: -1 }, { minDurationMs: 1100 }, { stretchMode: "auto" }]) {
    expect(TimingModelSchema.safeParse({ ...timing, ...patch }).success).toBe(false);
  }
  for (const shots of [[shot, shot], [{ ...shot, endMs: 1000 }], [{ ...shot, startMs: -1 }]]) {
    expect(StoryboardSpecSchema.safeParse({ ...board, shots }).success).toBe(false);
  }
  expect(EffectRegistryEntrySchema.safeParse({
    ...entry, adapters: { ...entry.adapters, chatcut: entry.adapters.remotion },
  }).success).toBe(false);
  expect(RegistrySnapshotSchema.safeParse({ ...registry, effects: [] }).success).toBe(false);
  expect(RegistrySnapshotSchema.safeParse({ ...registry, palettes: [palette, palette] }).success).toBe(false);
});

const template = StoryboardTemplateSchema.parse({
  ...labels, id: "intro", vertical: "general", recommendedPaletteId: "alt", recommendedAspectRatio: "16:9",
  shots: [{ effectId: "slide", params: { size: 12 }, note: "Opening" }, { effectId: "slide", durationMs: 500 }],
});

describe("versioned templates", () => {
  it("normalizes v1, preserves v2 and projects strict wire snapshots", () => {
    const empty = normalizeRegistrySnapshot(registry);
    expect(empty).toEqual({ ...registry, schemaVersion: "2.0.0", templates: [] });
    const full = { ...empty, templates: [template] };
    expect(normalizeRegistrySnapshot(full)).toEqual(full);
    expect(projectRegistryV1(full)).toEqual(registry);
    expect(RegistrySnapshotV1Schema.safeParse({ ...registry, templates: [] }).success).toBe(false);
    for (const patch of [{ templates: undefined }, { templates: [template, template] }, { extra: true }]) {
      expect(RegistrySnapshotV2Schema.safeParse({ ...full, ...patch }).success).toBe(false);
    }
  });
  it("replaces with template defaults and applies zero-based overrides", () => {
    const base = expandStoryboardTemplate(template, registry, { existingBoard: board });
    expect(base).toMatchObject({ title: template.name, fps: 30, paletteId: "alt", aspectRatio: "16:9",
      shots: [{ shotId: "shot-01", startMs: 0, endMs: 1000, notes: "Opening" },
        { shotId: "shot-02", startMs: 1000, endMs: 1500 }] });
    const result = expandStoryboardTemplate(template, registry, {
      title: "Custom", fps: 24, targetTool: "remotion", paletteId: "base",
      shotOverrides: [{ index: 0, durationMs: 100, params: { title: "Hi" }, notes: "New", paletteOverrideId: "alt" }],
    });
    expect(result).toMatchObject({ title: "Custom", fps: 24, targetTool: "remotion", paletteId: "base" });
    expect(result.shots[0]).toMatchObject({ params: { size: 12, title: "Hi" }, notes: "New", paletteOverrideId: "alt" });
    expect(result.shots[1]).toMatchObject({ startMs: 100, endMs: 600 });
  });
  it("appends to an empty basket repeatedly without mutation", () => {
    const append = (existingBoard: StoryboardSpec) => expandStoryboardTemplate(template, registry, { mode: "append", existingBoard });
    const first = append({ ...board, fps: 25, shots: [] });
    const second = append(first);
    expect(first.shots).toHaveLength(2);
    expect(second).toMatchObject({ title: board.title, fps: 25, paletteId: board.paletteId });
    expect(second.shots.map(s => [s.shotId, s.startMs])).toEqual([
      ["shot-01", 0], ["shot-02", 1000], ["shot-03", 1500], ["shot-04", 2500],
    ]);
    const late = append({ ...board, shots: [{ ...shot, shotId: "shot-99" }, board.shots[1]!] });
    expect(late.shots[2]).toMatchObject({ startMs: 3000, shotId: "shot-100" });
  });
  it("rejects malformed templates, missing references and invalid overrides", () => {
    for (const shots of [[], [{ effectId: "absent" }], [{ effectId: "slide", durationMs: 5001 }]]) {
      expect(() => expandStoryboardTemplate({ ...template, shots }, registry)).toThrow();
    }
    for (const options of [{ mode: "append" }, { aspectRatio: "1:1" }, { paletteId: "absent" }] as const) {
      expect(() => expandStoryboardTemplate(template, registry, options)).toThrow();
    }
    for (const shotOverrides of [[{ index: 2 }], [{ index: 1 }, { index: 1 }], [{ index: 0, durationMs: 99 }],
      [{ index: 0, paletteOverrideId: "absent" }]]) {
      expect(() => expandStoryboardTemplate(template, registry, { shotOverrides })).toThrow();
    }
  });
});

describe("absolute sequence", () => {
  const compile = (shots: StoryboardSpec["shots"]) => compileStoryboard({ ...board, shots }, registry);
  const sequence = compile([shot, { ...shot, shotId: "b", startMs: 3100, endMs: 4200 },
    { ...shot, shotId: "c", startMs: 4200, endMs: 5200 }]);
  const formats = [
    ["srt", ".srt", "application/x-subrip", exportStoryboardSrtMarkers],
    ["remotion-tsx", ".tsx", "text/typescript", exportStoryboardRemotionTsx],
    ["jianying-json", ".json", "application/json",
      (input: typeof sequence) => JSON.stringify(exportStoryboardJianyingPlan(input), null, 2)],
    ["css-timeline", ".css", "text/css", exportStoryboardCssTimeline],
    ["gsap-js", ".js", "text/javascript", exportStoryboardGsapTimeline],
    ["after-effects-jsx", ".jsx", "text/javascript", exportStoryboardAfterEffectsJsx],
    ["fcpxml", ".fcpxml", "application/xml", exportStoryboardFcpxml],
  ] as const;

  it("exposes exactly the supported storyboard formats", () => {
    expect(STORYBOARD_EXPORT_FORMATS).toEqual(formats.map(([format]) => format));
    expect(StoryboardExportFormatSchema.options).toEqual(STORYBOARD_EXPORT_FORMATS);
    expect(StoryboardExportFormatSchema.safeParse("unknown").success).toBe(false);
  });

  it.each(formats)("exports deterministic %s content with download metadata", (format, extension, mimeType, render) => {
    const artifact = exportStoryboardByFormat(sequence, format);
    expect(artifact).toEqual({ format, extension, mimeType, content: render(sequence) });
    expect(exportStoryboardByFormat(sequence, format)).toEqual(artifact);
  });

  it.each(STORYBOARD_EXPORT_FORMATS)("%s rejects unordered and overlapping legacy boards", format => {
    for (const invalid of [compile(board.shots), compile([shot, { ...shot, shotId: "b", startMs: 2900 }])]) {
      expect(() => exportStoryboardByFormat(invalid, format)).toThrow(/chronological and non-overlapping/);
    }
  });

  it("preserves gaps, shared cuts and the terminal endpoint", () => {
    const at = (t: number) => resolveSequenceFrame(sequence, t);
    expect(at(-10)).toMatchObject({ status: "idle", globalTimeMs: 0, nextShotIndex: 0 });
    expect(at(2999)).toMatchObject({ status: "active", localTimeMs: 1999, shotIndex: 0 });
    for (const t of [3000, 3050]) expect(at(t)).toMatchObject({ status: "idle", nextShotIndex: 1 });
    expect(at(4200)).toMatchObject({ shotIndex: 2, localTimeMs: 0, activeShot: { effect: { id: "slide" } } });
    for (const t of [5200, 6000]) expect(at(t)).toMatchObject({ globalTimeMs: 5200, shotIndex: 2, localTimeMs: 1000 });
    expect(resolveSequenceFrame(compile([]), 1)).toMatchObject({ status: "idle", nextShotIndex: null });
    expect(resolveSequenceFrame({ ...sequence, totalDurationMs: 5300 }, 5200)).toMatchObject({ status: "idle" });
    for (const t of [NaN, Infinity, -Infinity]) expect(() => at(t)).toThrow(/finite/);
  });
  it("rejects overlap and unsorted shots only in single-track operations", () => {
    for (const bad of [compile(board.shots), compile([shot, { ...shot, shotId: "b", startMs: 2900 }])]) {
      expect(() => resolveSequenceFrame(bad, 0)).toThrow(/chronological/);
      for (const fn of [validateSingleTrackTimeline, exportStoryboardSrtMarkers, exportStoryboardRemotionTsx]) {
        expect(() => fn(bad)).toThrow(/overlap/);
      }
    }
  });
  it("rounds SRT milliseconds with carry and keeps cues single-line", () => {
    const srt = exportStoryboardSrtMarkers(compile([shot, { ...shot, shotId: "b",
      startMs: 3599999.5, endMs: 3600100.4, notes: "one\r\n\ntwo" }]));
    expect(srt).toContain("00:00:01,000 --> 00:00:03,000");
    expect(srt).toContain("\n\n2\n01:00:00,000 --> 01:00:00,100");
    expect(srt).toContain("one two");
    expect(exportStoryboardSrtMarkers(compile([]))).toBe("");
  });
  it("quantizes absolute boundaries without drift, preserving gaps and rejecting collapsed frames", () => {
    const three = compile([0, 1, 2].map(i => ({ ...shot, shotId: String(i), startMs: i * 1050, endMs: (i + 1) * 1050 })));
    const source = exportStoryboardRemotionTsx(three);
    expect(source).toContain("from={63} durationInFrames={32}");
    expect(exportStoryboardRemotionTsx(sequence)).toContain("from={93} durationInFrames={33}");
    expect(() => exportStoryboardRemotionTsx({ ...three, storyboard: { ...three.storyboard, fps: 0.1 } })).toThrow(/collapse/);
  });
  it("parses exported TSX with hostile strings as data", () => {
    const value = '你好 "</Sequence>\n{bad} ` ${x} \\';
    const source = exportStoryboardRemotionTsx(compile([{ ...shot, notes: value, params: { title: value } }]));
    expect(source.split(JSON.stringify(value))).toHaveLength(3);
    const result = ts.transpileModule(source, { fileName: "Storyboard.tsx", reportDiagnostics: true,
      compilerOptions: { jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022 } });
    expect(result.diagnostics).toEqual([]);
  });
});

describe("FCPXML 1.9", () => {
  it.each([
    ["16:9", 1920, 1080, 24, 74, 101],
    ["9:16", 1080, 1920, 30, 93, 126],
    ["1:1", 1080, 1080, 60, 186, 252],
  ] as const)("snaps %s gaps and shot boundaries at the sequence rate", (aspectRatio, width, height, fps, start, end) => {
    const source = structuredClone(registry);
    source.effects[0]!.spec.supportedAspectRatios.push(aspectRatio);
    const data = compileStoryboard({ ...board, aspectRatio, fps, shots: [
      shot, { ...shot, shotId: "b", startMs: 3100, endMs: 4200 },
    ] }, source);
    const output = exportStoryboardFcpxml(data);
    expect(output).toContain('<fcpxml version="1.9">');
    expect(output).toContain(`frameDuration="1/${fps}s" width="${width}" height="${height}"`);
    expect(output).toContain(`<sequence format="r1" duration="${end}/${fps}s">`);
    expect(output.match(/<gap [^>]+>/g)).toEqual([
      `<gap offset="0s" duration="${fps}/${fps}s" start="0s"/>`,
      `<gap name="1: a · slide" offset="${fps}/${fps}s" duration="${2 * fps}/${fps}s" start="0s">`,
      `<gap offset="${3 * fps}/${fps}s" duration="${start - 3 * fps}/${fps}s" start="0s"/>`,
      `<gap name="2: b · slide" offset="${start}/${fps}s" duration="${end - start}/${fps}s" start="0s">`,
    ]);
  });

  it("keeps coincident markers, stretched beats and the final frame local to the clip", () => {
    const data = compileStoryboard({ ...board, shots: [shot] }, structuredClone(registry));
    const beats = data.resolvedShots[0]!.effect.motionBeats;
    beats.push({ ...beats[0]!, phase: "hold", atPercent: 45 }, { ...beats[0]!, phase: "exit", atPercent: 100 });
    const output = exportStoryboardFcpxml(data);
    expect(output.match(/<marker start="[^"]+"/g)).toEqual([
      '<marker start="0s"', '<marker start="0s"', '<marker start="29/30s"', '<marker start="59/30s"',
    ]);
    expect(output).toContain("3 exit · Rise");
  });

  it("escapes titles, beat labels and JSON notes while retaining resolved tokens and params", () => {
    const special = "双语🎥&<>\"'\u0000\u000b\ufffe\ud800";
    const data = compileStoryboard({ ...board, title: special, shots: [
      { ...shot, paletteOverrideId: "alt", notes: special, params: { title: special } },
    ] }, structuredClone(registry));
    data.resolvedShots[0]!.effect.motionBeats[0]!.description = special;
    const output = exportStoryboardFcpxml(data);
    const escaped = "双语🎥&amp;&lt;&gt;&quot;&apos;����";
    expect(output).toContain(`<project name="${escaped}">`);
    expect(output).toContain(`1 enter · ${escaped}"`);
    expect(output).not.toMatch(/[\x00\x0b\ufffe\ud800]/u);
    const note = output.match(/<note>(.*?)<\/note>/)![1]!;
    expect(note).not.toMatch(/[<>"']/);
    const decoded = note.replaceAll("&quot;", '"').replaceAll("&apos;", "'")
      .replaceAll("&lt;", "<").replaceAll("&gt;", ">").replaceAll("&amp;", "&");
    const value = special.replace("\ufffe", "�");
    expect(JSON.parse(decoded)).toEqual({ paletteId: "alt", tokens: registry.palettes[1]!.tokens,
      effectId: "slide", mergedParams: { size: 20, title: value }, notes: value });
  });

  it("skips subframe gaps, rejects collapsed shots and supports fractional rates", () => {
    const data = compileStoryboard({ ...board, shots: [shot, { ...shot, shotId: "b", startMs: 3001, endMs: 4000 }] }, registry);
    expect(exportStoryboardFcpxml(data).match(/<gap offset=/g)).toHaveLength(1);
    data.storyboard.fps = 30000 / 1001;
    expect(exportStoryboardFcpxml(data)).toContain('frameDuration="1001/30000s"');
    data.storyboard.fps = 29.97;
    expect(exportStoryboardFcpxml(data)).toContain('frameDuration="100/2997s"');
    data.storyboard.fps = 0.1;
    expect(() => exportStoryboardFcpxml(data)).toThrow(/collapse/);
  });

  it("writes an empty spine without synthetic clips", () => {
    const output = exportStoryboardFcpxml(compileStoryboard({ ...board, shots: [] }, registry));
    expect(output).toContain('<sequence format="r1" duration="0s">');
    expect(output).toMatch(/<spine>\s*<\/spine>/);
  });
});

describe("Jianying and CSS handoff", () => {
  const shots = [
    { ...shot, startMs: 10.0004, endMs: 1010.0006, paletteOverrideId: "alt",
      params: { title: "片头" }, notes: "开场\nZoom" },
    { ...shot, shotId: "next", startMs: 1500, endMs: 3500 },
  ];
  const compiled = compileStoryboard({ ...board, shots }, registry);
  it("rounds absolute microseconds once and preserves gaps across tracks", () => {
    const plan = exportStoryboardJianyingPlan(compiled);
    expect(plan).toMatchObject({
      tool: "jianying", schemaVersion: "1.0.0", title: board.title, aspectRatio: "16:9", fps: 30,
      totalDurationMs: 3500, totalDurationUs: 3500000, canvas: { width: 1920, height: 1080 }, defaultPalette: palette,
    });
    const { mainMotionShots, textAndOverlayHints, beatMarkers } = plan.tracks;
    const first = { startUs: 10000, endUs: 1010001, durationUs: 1000001 };
    expect(mainMotionShots[0]).toMatchObject({
      ...first, palette: { tokens: { bg: "#111111" } }, mergedParams: { size: 20, title: "片头" },
      phaseBreakdown: compiled.resolvedShots[0]!.phaseBreakdown, adapterRecipe: entry.adapters.jianying,
    });
    expect(mainMotionShots[1]).toMatchObject({ startUs: 1500000, durationUs: 2000000 });
    expect(textAndOverlayHints[0]).toMatchObject({ ...first, notes: "开场\nZoom", paletteId: "alt" });
    expect(beatMarkers[1]).toMatchObject({ shotId: "next", atUs: 1500000, offsetUs: 0 });
    expect(JianyingTimelinePlanSchema.parse(JSON.parse(JSON.stringify(plan)))).toEqual(plan);
    expect(exportStoryboardJianyingPlan(compiled)).toEqual(plan);
  });
  it("retimes beats within the stretched hold and keeps the correct editor recipe", () => {
    const effect = { ...entry.spec, motionBeats: [{ ...entry.spec.motionBeats[0]!, phase: "hold" as const, atPercent: 45 }] };
    for (const targetTool of ["jianying", "remotion"] as const) {
      const input = compileStoryboard({ ...board, shots: [shot], targetTool }, {
        ...registry, effects: [{ ...entry, spec: effect }],
      });
      const plan = exportStoryboardJianyingPlan(CompiledStoryboardSchema.parse(input));
      expect(plan.tracks.mainMotionShots[0]?.adapterRecipe).toEqual(entry.adapters.jianying);
      expect(plan.tracks.beatMarkers[0]).toMatchObject({ offsetUs: 950000, atUs: 1950000 });
      expect(input.resolvedShots[0]?.adapterRecipe?.tool).toBe(targetTool);
    }
  });
  it("rejects inconsistent plan timing and invalid recipe tools", () => {
    const plan = exportStoryboardJianyingPlan(compiled);
    expect(JianyingTimelinePlanSchema.safeParse({ ...plan, totalDurationUs: 1 }).success).toBe(false);
    const first = plan.tracks.mainMotionShots[0]!;
    for (const patch of [{ durationUs: 1 }, { adapterRecipe: entry.adapters.remotion }]) {
      const tracks = { ...plan.tracks, mainMotionShots: [{ ...first, ...patch }, ...plan.tracks.mainMotionShots.slice(1)] };
      expect(JianyingTimelinePlanSchema.safeParse({ ...plan, tracks }).success).toBe(false);
    }
  });
  it("binds all palette tokens and animates resolved phase ratios with absolute delays", () => {
    const css = exportStoryboardCssTimeline(compiled);
    expect(css).toBe(exportStoryboardCssTimeline(compiled));
    expect(css.match(/--milkfish-/g)).toHaveLength(26);
    expect(css).toContain(":root {\n  --milkfish-bg: #F6F1E7;");
    expect(css).toContain(".milkfish-shot-1 {\n  --milkfish-bg: #111111;");
    expect(css).toContain("--milkfish-ink-primary:");
    expect(css).toContain("1500ms – 3500ms");
    expect(css).toContain("animation: milkfish-shot-2 2000ms linear 1500ms;");
    expect(css.match(/@keyframes /g)).toHaveLength(2);
    expect(css).toContain("10% { visibility: visible; opacity: 1; }");
    expect(css).toContain("85% { visibility: visible; opacity: 1; }");
    expect(css).toContain("@media (prefers-reduced-motion: reduce)");
    expect(css).toContain("animation: none;");
    expect(css).toContain(".milkfish-shot-1 { visibility: visible; opacity: 1; }");
  });
  it("contains hostile comments, style tags and selectors and rejects injected colors", () => {
    const hostile = "*/\nbody { display:none } /* </style><script>";
    const input = compileStoryboard({ ...board, title: hostile, shots: [{ ...shot, shotId: hostile }] }, registry);
    const css = exportStoryboardCssTimeline(input);
    expect(css).not.toContain("</style>");
    expect(css.replace(/\/\*[\s\S]*?\*\//g, "")).not.toContain("body");
    expect(css).toContain("@keyframes milkfish-shot-1");
    expect(() => exportStoryboardCssTimeline({
      ...input, palette: { ...palette, tokens: { ...palette.tokens, bg: hostile } },
    })).toThrow();
  });
  it("allows empty boards and rejects overlapping and unordered shots in both exporters", () => {
    const empty = compileStoryboard({ ...board, shots: [] }, registry);
    expect(exportStoryboardJianyingPlan(empty).tracks).toEqual({ mainMotionShots: [], textAndOverlayHints: [], beatMarkers: [] });
    expect(exportStoryboardCssTimeline(empty)).not.toContain("@keyframes");
    for (const invalid of [board.shots, [shot, { ...shot, shotId: "overlap", startMs: 2000 }]]) {
      const input = compileStoryboard({ ...board, shots: invalid }, registry);
      for (const fn of [exportStoryboardJianyingPlan, exportStoryboardCssTimeline]) {
        expect(() => fn(input)).toThrow(/non-overlapping/);
      }
    }
  });
});

describe("GSAP and After Effects scripts", () => {
  const special = '镜头 "\\\n</script>\u2028\u2029"; throw Error("injected"); //';
  const source = structuredClone(registry);
  const fixture = source.effects[0]!;
  fixture.spec.supportedAspectRatios = ["16:9", "9:16", "1:1"];
  fixture.spec.motionBeats.push({ phase: "hold", atPercent: 45, description: special, easing: "linear" });
  fixture.adapters["after-effects"].steps = ["AE only " + special];
  const input: StoryboardSpec = {
    ...board, title: special, targetTool: "remotion", fps: 24,
    shots: [{ ...shot, shotId: special, notes: special, paletteOverrideId: "alt" },
      { ...shot, shotId: "next", startMs: 3750, endMs: 4750 }],
  };
  const compiled = CompiledStoryboardSchema.parse(compileStoryboard(input, source));

  function runGsap(reduced: boolean) {
    const script = exportStoryboardGsapTimeline(compiled);
    expect(script).toEqual(exportStoryboardGsapTimeline(compiled));
    expect(script).not.toMatch(/<\/script>|[\u2028\u2029]/);
    const js = ts.transpileModule(script, {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    }).outputText;
    const mod = new Function("exports", "matchMedia", js + "\nreturn exports;")({},
      (query: string) => ({ matches: reduced && query === "(prefers-reduced-motion: reduce)" }));
    expect(mod.title).toBe(special);
    expect(mod.shots[0].notes).toBe(special);
    const tl = { addLabel: vi.fn(), fromTo: vi.fn(), to: vi.fn() };
    const gsap = { timeline: vi.fn(() => tl), set: vi.fn() };
    const element = () => ({ style: { setProperty: vi.fn() } });
    const first = element(), second = element();
    const container = { ...element(), querySelector: (s: string) =>
      s === ".milkfish-shot-1" ? first : s === ".milkfish-shot-2" ? second : null };
    expect(mod.default(container, gsap)).toBe(tl);
    expect(gsap.timeline).toHaveBeenCalledWith({ paused: true });
    expect(container.style.setProperty).toHaveBeenCalledTimes(13);
    expect(container.style.setProperty).toHaveBeenCalledWith("--milkfish-ink-primary", "#F6F1E7");
    expect(first.style.setProperty).toHaveBeenCalledWith("--milkfish-bg", "#111111");
    return { tl, gsap, first, second };
  }

  it("schedules GSAP phases and stretched labels after leading and internal gaps", () => {
    const { tl, gsap, first, second } = runGsap(false);
    expect(gsap.set.mock.calls).toEqual([[first, { autoAlpha: 0 }], [second, { autoAlpha: 0 }]]);
    expect(tl.fromTo.mock.calls.map(([node, , vars, at]) => [node, vars.duration, at]))
      .toEqual([[first, 0.2, 1], [second, 0.2, 3.75]]);
    expect(tl.to.mock.calls.map(([, vars, at]) => [vars.autoAlpha, vars.duration, at]))
      .toEqual([[1, 1.5, 1.2], [0, 0.3, 2.7], [1, 0.5, 3.95], [0, 0.3, 4.45]]);
    expect(tl.addLabel.mock.calls.map(([, at]) => at)).toEqual([1, 1, 1.95, 3.75, 3.75, 4.2]);
    expect(tl.addLabel).toHaveBeenCalledWith(expect.stringContaining(special), 1.95);
  });

  it("shows only the first shot without tweens under reduced motion", () => {
    const { tl, gsap, first, second } = runGsap(true);
    expect(gsap.set.mock.calls).toEqual([[first, { autoAlpha: 1 }], [second, { autoAlpha: 0 }]]);
    expect(tl.fromTo).not.toHaveBeenCalled();
    expect(tl.to).not.toHaveBeenCalled();
  });

  function runAe(script: string) {
    const markers = () => ({ setValueAtTime: vi.fn() });
    const layers: { comment: string; markers: ReturnType<typeof markers> }[] = [];
    const comp = { markerProperty: markers(), layers: { addSolid() {
      const track = markers();
      const layer = { comment: "", markers: track, property: (name: string) => {
        expect(name).toBe("ADBE Marker");
        return track;
      } };
      layers.push(layer);
      return layer;
    } } };
    const addComp = vi.fn(() => comp);
    const app = { beginUndoGroup: vi.fn(), endUndoGroup: vi.fn(), project: { items: { addComp } } };
    new Function("app", "MarkerValue", script)(app, class { constructor(public comment: string) {} });
    expect(app.beginUndoGroup).toHaveBeenCalledOnce();
    expect(app.endUndoGroup).toHaveBeenCalledOnce();
    return { layers, addComp, comp };
  }

  it.each([["16:9", 1920, 1080], ["9:16", 1080, 1920], ["1:1", 1080, 1080]] as const)(
    "creates a %s AE comp with trimmed guides and coincident shot/beat markers", (aspectRatio, w, h) => {
      const data = compileStoryboard({ ...input, aspectRatio }, source);
      const script = exportStoryboardAfterEffectsJsx(data);
      expect(script).toBe(exportStoryboardAfterEffectsJsx(data));
      expect(script).not.toMatch(/<\/script>|[\u2028\u2029]/);
      const { layers, addComp, comp } = runAe(script);
      expect(addComp).toHaveBeenCalledWith(special, w, h, 1, 4.75, 24);
      expect(layers).toMatchObject([
        { guideLayer: true, inPoint: 1, outPoint: 3 },
        { guideLayer: true, inPoint: 3.75, outPoint: 4.75 },
      ]);
      expect(layers[0]!.comment).toContain("#111111");
      expect(layers[0]!.comment).toContain("AE only " + special);
      expect(layers[0]!.comment).not.toContain("Keyframe Y");
      expect(comp.markerProperty.setValueAtTime.mock.calls.map(([at]) => at)).toEqual([1, 1.95, 3.75, 4.2]);
      expect(layers.flatMap(l => l.markers.setValueAtTime.mock.calls)).toEqual(comp.markerProperty.setValueAtTime.mock.calls);
      expect(layers[0]!.markers.setValueAtTime.mock.calls[0]![1].comment).toContain("slide\n1:");
      expect(layers[0]!.markers.setValueAtTime.mock.calls[1]![1].comment).toContain(special);
    });

  it("does not create a zero-duration AE composition for an empty board", () => {
    const empty = compileStoryboard({ ...board, shots: [] }, registry);
    expect(exportStoryboardAfterEffectsJsx(empty)).not.toContain("addComp");
    expect(exportStoryboardGsapTimeline(empty)).toContain("export const shots = []");
  });

  it("closes the AE undo group even if the host rejects the composition", () => {
    const endUndoGroup = vi.fn();
    const addComp = () => { throw new Error("Host error"); };
    const run = new Function("app", exportStoryboardAfterEffectsJsx(compiled));
    expect(() => run({ beginUndoGroup: vi.fn(), endUndoGroup, project: { items: { addComp } } }))
      .toThrow("Host error");
    expect(endUndoGroup).toHaveBeenCalledOnce();
  });

  it("uses direct AE recipes and falls back to effect notes on legacy boards", () => {
    const direct = compileStoryboard({ ...input, targetTool: "after-effects" }, source);
    expect(runAe(exportStoryboardAfterEffectsJsx(direct)).layers[0]!.comment).toContain("AE only " + special);
    const legacy = structuredClone(compiled);
    delete legacy.resolvedShots[0]!.afterEffectsRecipe;
    const comment = runAe(exportStoryboardAfterEffectsJsx(CompiledStoryboardSchema.parse(legacy))).layers[0]!.comment;
    expect(comment).toContain(entry.spec.aiDescription);
    expect(comment).toContain(special);
    expect(comment).not.toContain("Keyframe Y");
  });

  it.each([exportStoryboardGsapTimeline, exportStoryboardAfterEffectsJsx])(
    "%s rejects overlap and out-of-order shots after legacy compilation", exporter => {
      for (const shots of [board.shots, [shot, { ...shot, shotId: "overlap", startMs: 2000 }]]) {
        const invalid = compileStoryboard({ ...board, shots }, registry);
        expect(() => exporter(invalid)).toThrow(/chronological and non-overlapping/);
      }
    });
});
