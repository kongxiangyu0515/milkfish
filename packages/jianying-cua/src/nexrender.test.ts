import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { applyV6Modifications, buildV6RhythmScore, compileV6RhythmScore, directStoryboard, parseSubtitles } from "@milkfish/director";
import { PALETTE_TOKEN_KEYS, PaletteTokensSchema } from "@milkfish/schema";
import type { StoryboardSpec } from "@milkfish/schema";
import { exportNexrenderBundle, exportNexrenderJob, storyboardToNexrenderJob,
  validateNexrenderJob, verifyNexrenderJob, type NexrenderOptions } from "./index";

const board: StoryboardSpec = {
  title: "demo", fps: 30, aspectRatio: "9:16", paletteId: "demo",
  shots: [{ shotId: "a", effectId: "demo", startMs: 0, endMs: 2000 }],
};
const score = compileV6RhythmScore([
  { shotId: "a", text: "方案１２", startMs: 0, endMs: 2000, onsetMs: 300, beatAnchorText: "１２" },
], 2000);

let temp: string, root: string, options: NexrenderOptions;
beforeEach(() => {
  temp = mkdtempSync(join(tmpdir(), "mf-nex-"));
  root = join(temp, "工程");
  mkdirSync(root);
  mkdirSync(join(root, "out"));
  for (const f of ["base.aep", "main.mov", "chart.png", "vo.wav"]) writeFileSync(join(root, f), "fixture");
  options = {
    workspaceRoot: root, outputDir: "out", templatePath: "base.aep", composition: "Main",
    sources: { a: "方案１２" },
    specs: [
      { control: "slider", key: "number", scope: "shot", min: 0, max: 99, step: 1 },
      { control: "text", key: "headline", scope: "shot", maxChars: 80 },
      { control: "point", key: "focusPoint", scope: "scene" },
    ],
    patches: [
      { scope: "shot", shotId: "a", modifications: { number: 12, headline: "方案" } },
      { scope: "scene", shotIds: ["a"], modifications: { focusPoint: [.5, .25] } },
    ],
    footage: [
      { type: "video", layerName: "Presenter", path: "main.mov" },
      { type: "image", layerName: "Chart", path: "chart.png" },
      { type: "audio", layerName: "Narration", path: "vo.wav" },
    ],
    numberRoll: true,
  };
});
afterEach(() => rmSync(temp, { recursive: true, force: true }));

describe("local Nexrender composition", () => {
  const file = process.env.MILKFISH_REAL_SRT ?? "outputs/antigravity/real-video-20261223.srt";
  it.skipIf(!process.env.MILKFISH_REAL_SRT && !existsSync(file))("exports the private recording with authorized headlines", async () => {
    const director = await directStoryboard(parseSubtitles(readFileSync(file, "utf8")));
    const rhythm = buildV6RhythmScore(director);
    const positives = rhythm.shots.filter(s => s.text.includes("非常"));
    expect(positives).toHaveLength(9);
    expect(positives.every(s => !s.isRiskOrNegative)).toBe(true);
    expect(positives.some(s => s.cursor && s.text.includes("6.5%时代"))).toBe(true);
    const opts: NexrenderOptions = { workspaceRoot: root, templatePath: "base.aep", composition: "Main",
      specs: [{ control: "text", key: "headline", scope: "shot", maxChars: 80 }], patches: [] };
    const job = exportNexrenderJob(director, opts);
    expect(job.assets.filter(a => a.layerName.endsWith("_Caption"))).toHaveLength(rhythm.shots.length);
    expect(job.assets).toContainEqual(expect.objectContaining({ layerName: expect.stringMatching(/_Headline$/), value: "6.5%时代" }));
    expect(verifyNexrenderJob(JSON.parse(JSON.stringify(job)), director, opts)).toBe(true);
  });
  it.each([["負５％", "负5%"], ["非常稳健，进入6.5%时代", "6.5%时代"]])("uses the same normalized facts for patches and export of %s", (source, headline) => {
    options.sources = { a: source };
    const modifications = applyV6Modifications(options.specs!, "shot", { headline }, source);
    options.patches = [{ scope: "shot", shotId: "a", modifications }];
    expect(exportNexrenderJob(board, options).assets).toContainEqual(expect.objectContaining({ layerName: "MF_1_Headline", value: headline }));
  });
  it("respects explicit risk flags on otherwise neutral text", () => {
    const flagged = compileV6RhythmScore([{ ...score.cues[0]!, isRiskOrNegative: true }], score.durationMs);
    expect(() => exportNexrenderJob(flagged, options)).toThrow(/Unverified/);
  });
  it("round-trips a deterministic job, locked postrender and timed numeric roll", () => {
    const { jobPath, job } = exportNexrenderBundle(score, options);
    expect(jobPath).toBe(join(root, "out", "nexrender-job.json"));
    const parsed = JSON.parse(readFileSync(jobPath, "utf8"));
    expect(parsed).toStrictEqual(job);
    expect(validateNexrenderJob(parsed)).toBe(true);
    expect(verifyNexrenderJob(parsed, score, options)).toBe(true);
    expect(() => validateNexrenderJob({ ...parsed, actions: {} })).toThrow();
    expect(exportNexrenderJob(JSON.parse(JSON.stringify(score)), options)).toStrictEqual(job);
    expect(job.template).toEqual({ src: pathToFileURL(join(root, "base.aep")).href, composition: "Main",
      frameStart: 0, frameEnd: 59, outputModule: "Lossless", outputExt: "avi" });
    expect(job.assets.slice(0, 3).map(a => a.type)).toEqual(["video", "image", "audio"]);
    expect(job.assets).toContainEqual({ type: "data", layerName: "MF_1_Number", property: "Source Text", value: "12" });
    expect(job.assets).toContainEqual({ type: "data", layerName: "MF_1_Focus", property: "Position", value: [540, 480] });
    expect(job.assets).toContainEqual(expect.objectContaining({ expression: "value + [0,easeOut(time,0,0.3,48,0)]" }));
    expect(job.actions.postrender).toEqual([
      { module: "@nexrender/action-encode", preset: "mp4", output: "encoded.mp4" },
      { module: "@nexrender/action-copy", input: "encoded.mp4", output: join(root, "out", "milkfish.mp4") },
    ]);
    expect(() => exportNexrenderBundle(score, options)).toThrow();
  });
  it("honors both storyboard formats and requires independent evidence for raw specs", async () => {
    const job = storyboardToNexrenderJob(board, options);
    expect(verifyNexrenderJob(job, board, options)).toBe(true);
    expect(() => storyboardToNexrenderJob(board, { ...options, sources: undefined })).toThrow(/source/);
    const director = await directStoryboard("预期收益３％至５％，并非保证。");
    const opts = { ...options, sources: undefined, patches: [] };
    const result = exportNexrenderJob(director, opts);
    expect(result.assets).toContainEqual(expect.objectContaining({ value: director.shots[0]!.text }));
  });
  it("imports only registered shot parameters, rejecting unaudited numbers", () => {
    const spec = structuredClone(board);
    options.patches = [];
    const params = { number: 12, headline: "方案", expression: "unsafe()" };
    spec.shots[0]!.params = params;
    const job = exportNexrenderJob(spec, options);
    expect(job.assets).toContainEqual(expect.objectContaining({ layerName: "MF_1_Number", value: "12" }));
    expect(JSON.stringify(job)).not.toContain("unsafe()");
    params.number = 13;
    expect(() => exportNexrenderJob(spec, options)).toThrow(/Unverified/);
  });
  it("resolves only semantic colors and refuses conflicting patch scopes", () => {
    options.specs = [{ control: "colorToken", key: "accentToken", scope: "global" }];
    options.patches = [{ scope: "global", modifications: { accentToken: "accent" } }];
    expect(() => exportNexrenderJob(board, options)).toThrow(/palette/);
    options.palette = PaletteTokensSchema.parse(Object.fromEntries(PALETTE_TOKEN_KEYS.map(k => [k, "#ff00ff"])));
    expect(exportNexrenderJob(board, options).assets).toContainEqual({
      type: "data", layerName: "MF_1_Accent", property: "Effects.Fill.Color", value: [1, 0, 1, 1],
    });
    options.patches = [...options.patches, ...options.patches];
    expect(() => exportNexrenderJob(board, options)).toThrow(/Conflicting/);
  });
  it.each(["０％保證", "非保證", "不提供任何保证", "无保证", "５％至７％"])("rejects changed claims in %s", source => {
    options.sources = { a: source };
    for (const headline of ["保证", "保證", "7%", "１２％"]) {
      options.patches = [{ scope: "shot", shotId: "a", modifications: { headline } }];
      expect(() => exportNexrenderBundle(board, options)).toThrow(/Unverified/);
    }
  });
  it("does not authorize future values, altered score events or arbitrary layer targets", () => {
    options.patches = [{ scope: "shot", shotId: "a", modifications: { number: 13 } }];
    expect(() => exportNexrenderJob(board, options)).toThrow(/Unverified/);
    options.patches = [];
    const forged = structuredClone(score);
    forged.shots[0]!.text = "方案１３";
    expect(() => exportNexrenderJob(forged, options)).toThrow(/Modified/);
    options.footage![0]!.layerName = "MF_1_Caption";
    expect(() => exportNexrenderJob(board, options)).toThrow(/binding/);
  });
  it("rejects all structural, executable and financial changes after serialization", () => {
    const job = exportNexrenderJob(score, options);
    const bad = [
      null, {}, { ...job, actions: {} }, { ...job, template: { ...job.template, frameEnd: -1 } },
      { ...job, assets: [...job.assets, { type: "script", src: "x" }] },
      { ...job, actions: { ...job.actions, prerender: [{ module: "custom" }] } },
      ...[{ value: "保证收益９％" }, { expression: "evil()" }, { layerName: "Admin" }, { property: "Opacity" }]
        .map(edit => ({ ...job, assets: job.assets.map(a => a.type === "data" ? { ...a, ...edit } : a) })),
    ];
    for (const candidate of bad) expect(() => verifyNexrenderJob(candidate, score, options)).toThrow();
  });
});

describe("local paths", () => {
  it.each(["../base.aep", "..\\base.aep", "out/../base.aep", "file:///base.aep", "https://site/base.aep",
    "%2e%2e/base.aep", "C:base.aep", "\\\\host\\base.aep", "base.aep:payload.aep", "base.aep.", "NUL.aep",
    "base.aep\u0000.aep", "main.mov"])("refuses template %j", templatePath => {
    expect(() => exportNexrenderJob(board, { ...options, templatePath })).toThrow();
  });
  it("refuses existing input traversal and output traversal", () => {
    writeFileSync(join(temp, "chart.png"), "");
    options.footage![1]!.path = "../chart.png";
    expect(() => exportNexrenderJob(board, options)).toThrow(/path/);
    expect(() => exportNexrenderBundle(board, { ...options, outputDir: ".." })).toThrow(/path/);
  });
  it("rejects junctions in templates, footage and output, even after compilation", () => {
    const job = exportNexrenderJob(board, options);
    mkdirSync(join(temp, "other"));
    writeFileSync(join(temp, "other", "base.aep"), "");
    writeFileSync(join(temp, "other", "chart.png"), "");
    symlinkSync(join(temp, "other"), join(root, "link"), "junction");
    expect(() => exportNexrenderJob(board, { ...options, templatePath: "link/base.aep" })).toThrow(/link/);
    expect(() => exportNexrenderBundle(board, { ...options, outputDir: "link" })).toThrow(/link/);
    options.footage![1]!.path = "link/chart.png";
    expect(() => exportNexrenderJob(board, options)).toThrow(/link/);
    options.footage![1]!.path = "chart.png";
    writeFileSync(join(root, "out", "milkfish.mp4"), "");
    expect(() => verifyNexrenderJob(job, board, options)).toThrow(/Occupied/);
  });
});
