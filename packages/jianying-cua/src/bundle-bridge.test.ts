/**
 * V2.3 bundle bridge — adapter + self-contained bundle exporter + verify-bundle.
 *
 * Everything runs on temp dirs with placeholder bytes; DryRunDriver is pure in-memory and the CLI
 * verify-bundle / bundle paths never construct a live driver. Real desktop input is never issued.
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  BUNDLE_CAPTIONS_FILENAME,
  BUNDLE_DRY_RUN_REPORT_FILENAME,
  BUNDLE_GUIDE_FILENAME,
  BUNDLE_MANIFEST_FILENAME,
  BUNDLE_PLAN_FILENAME,
  BUNDLE_SCHEMA_VERSION,
  BUNDLE_SPEC_FILENAME,
  BundleManifestSchema,
  BundleValidationError,
  allocateOverlayTrack,
  exportJianyingBundle,
  parseSrtCaptions,
  renderSrtCaptions,
  storyboardToJianyingInput,
  toKebabId,
  verifyJianyingBundle,
  type BundleManifest,
} from "./index.js";
import { main as cliMain, parseCliArgs, parseOverlayPairs } from "./cli.js";
import { compileStoryboard } from "./compiler.js";

/* ----------------------------------------------------------------------------- */
/* Fixture builders                                                               */
/* ----------------------------------------------------------------------------- */

const cleanupDirs: string[] = [];
afterEach(() => {
  for (const dir of cleanupDirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

function tempDir(prefix = "milkfish-jianying-bundle-"): string {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  cleanupDirs.push(dir);
  return dir;
}

/** Write placeholder bytes and return absolute paths. */
function writeAsset(root: string, rel: string, content: string): string {
  const path = join(root, ...rel.split("/"));
  mkdirSync(join(path, ".."), { recursive: true });
  writeFileSync(path, content, "utf8");
  return path;
}

interface DirectorFixture {
  board: Record<string, unknown>;
  root: string;
  mainVideoPath: string;
  overlays: Record<string, string>;
  srtPath: string;
  bgmPath: string;
  outputDir: string;
}

/** A finance-insurance-like DirectorStoryboard whose three non-passthrough shots overlap in time. */
function financeScenario(): DirectorFixture {
  const root = tempDir("milkfish-finance-media-");
  const mainVideoPath = writeAsset(root, "media/main-talk.mp4", "fake-main-video-bytes");
  const shotIds = ["b-fin-hook", "b-fin-metrics", "b-fin-analogy"];
  const overlays: Record<string, string> = {
    "b-fin-hook": writeAsset(root, "media/overlays/hook.mov", "hook-overlay"),
    "b-fin-metrics": writeAsset(root, "media/overlays/metrics.mov", "metrics-overlay"),
    "b-fin-analogy": writeAsset(root, "media/overlays/analogy.mov", "analogy-overlay"),
  };
  const srtPath = writeAsset(
    root,
    "media/captions.srt",
    [
      "1",
      "00:00:00,200 --> 00:00:02,900",
      "年缴保费1万元，缴费期10年。",
      "",
      "2",
      "00:00:03,000 --> 00:00:05,500",
      "预期收益 6.49%，-3.2% 到 +8.1% 区间仅为演示。",
      "",
    ].join("\n"),
  );
  const bgmPath = writeAsset(root, "media/bgm.wav", "fake-bgm-bytes");
  const board = {
    domainPack: "finance-insurance",
    paletteId: "studio-sage",
    minSpacingMs: 0,
    mode: "rules",
    audit: [],
    transcript: {
      source: "年缴保费1万元，缴费期10年。分红就像奖金按年度派发。保证收益与终期分红要分开看。",
      durationMs: 9000,
      origin: "subtitle",
      sentences: [
        { text: "年缴保费1万元，缴费期10年。", startMs: 0, endMs: 3000, sourceSpan: { start: 0, end: 14 } },
        { text: "分红就像奖金按年度派发。", startMs: 3000, endMs: 6000, sourceSpan: { start: 14, end: 27 } },
        { text: "保证收益与终期分红要分开看。", startMs: 6000, endMs: 9000, sourceSpan: { start: 27, end: 42 } },
      ],
    },
    shots: [
      {
        // Intentionally out of order + overlapping: the adapter must sort and re-track it.
        beatId: "b-fin-metrics",
        startMs: 1000,
        endMs: 4000,
        text: "预期收益 6.49%，-3.2% 到 +8.1% 区间仅为演示。",
        effectId: "insurance-metrics",
        intent: "overview",
        params: { heading: "指标总览", metrics: ["年缴保费=1万元", "缴费期=10年", "预期收益=6.49%"] },
        layoutMode: "full-card",
        sfxHint: "whoosh",
        locked: false,
      },
      {
        beatId: "b-fin-hook",
        startMs: 0,
        endMs: 3500,
        text: "买保险前先看懂这三条？",
        effectId: "hook-title-card",
        intent: "impact",
        params: { headline: "买保险前先看懂这三条？", kicker: "开场" },
        layoutMode: "overlay",
        sfxHint: "impact-boom",
        locked: false,
      },
      {
        beatId: "b-fin-analogy",
        startMs: 2000,
        endMs: 6000,
        text: "保证收益=每月工资，终期分红=年终奖。",
        effectId: "analogy-columns",
        intent: "analogy",
        params: { heading: "概念拆解", columns: ["保证收益=每月工资", "终期分红=年终奖"] },
        layoutMode: "full-card",
        sfxHint: "pop",
        locked: false,
      },
      {
        // Passthrough shot with no rendered layer: never mapped, not counted as a missing asset.
        beatId: "b-fin-hold",
        startMs: 6000,
        endMs: 7600,
        text: "中间停顿，保留原片。",
        effectId: "passthrough",
        intent: "none",
        params: {},
        layoutMode: "overlay",
        sfxHint: null,
        locked: false,
      },
    ],
  };
  void shotIds;
  const outputDir = join(tempDir("milkfish-bundle-out-"), "bundle");
  return { board, root, mainVideoPath, overlays, srtPath, bgmPath, outputDir };
}

/** An AI-media-like DirectorStoryboard with sequential shots (share row 1 legally). */
function aiScenario(): DirectorFixture {
  const root = tempDir("milkfish-ai-media-");
  const mainVideoPath = writeAsset(root, "main.mp4", "ai-main-video");
  const overlays = {
    "b-ai-1": writeAsset(root, "overlays/1.mov", "ai-overlay-1"),
    "b-ai-2": writeAsset(root, "overlays/2.mov", "ai-overlay-2"),
    "b-ai-3": writeAsset(root, "overlays/3.mov", "ai-overlay-3"),
    "b-ai-quote": writeAsset(root, "overlays/4.mov", "ai-overlay-4"),
  };
  const board = {
    domainPack: "ai-creator",
    paletteId: "tech-obsidian",
    minSpacingMs: 0,
    mode: "rules",
    audit: [],
    transcript: {
      source: "写代码哪个模型更快？我用同一份任务跑了两遍。速度对比 3.2x。结论：场景比参数更重要。",
      durationMs: 12000,
      origin: "subtitle",
      sentences: [
        { text: "写代码哪个模型更快？", startMs: 0, endMs: 2500, sourceSpan: { start: 0, end: 11 } },
        { text: "我用同一份任务跑了两遍。", startMs: 2500, endMs: 5500, sourceSpan: { start: 11, end: 24 } },
        { text: "速度对比 3.2x。", startMs: 5500, endMs: 8000, sourceSpan: { start: 24, end: 35 } },
        { text: "结论：场景比参数更重要。", startMs: 8000, endMs: 11000, sourceSpan: { start: 35, end: 47 } },
      ],
    },
    shots: [
      {
        beatId: "b-ai-1",
        startMs: 0,
        endMs: 2500,
        text: "写代码哪个模型更快？",
        effectId: "hook-title-card",
        intent: "impact",
        params: { headline: "写代码哪个模型更快？", kicker: "开场" },
        layoutMode: "overlay",
        sfxHint: "impact-boom",
        locked: false,
      },
      {
        beatId: "b-ai-2",
        startMs: 2500,
        endMs: 5500,
        text: "我用同一份任务跑了两遍。",
        effectId: "host-evidence-dock",
        intent: "evidence",
        params: { title: "实测方法", badge: "2 次" },
        layoutMode: "overlay",
        sfxHint: "ding",
        locked: false,
      },
      {
        beatId: "b-ai-3",
        startMs: 5500,
        endMs: 8000,
        text: "速度对比 3.2x。",
        effectId: "keyword-callout",
        intent: "compare",
        params: { leadText: "参数对比", keyword: "速度对比 3.2x。", annotation: "原文" },
        layoutMode: "split",
        sfxHint: "pop",
        locked: false,
      },
      {
        // Passthrough hold (no rendered layer, not a missing asset), then a late quote shot.
        beatId: "b-ai-hold",
        startMs: 8000,
        endMs: 9500,
        text: "中间停顿，保留原片。",
        effectId: "passthrough",
        intent: "none",
        params: {},
        layoutMode: "overlay",
        sfxHint: null,
        locked: false,
      },
      {
        beatId: "b-ai-quote",
        startMs: 9000,
        endMs: 11500,
        text: "结论：场景比参数更重要。",
        effectId: "quote-spotlight-card",
        intent: "quote",
        params: { quote: "结论：场景比参数更重要。", author: "讲述者" },
        layoutMode: "pip-bl",
        sfxHint: null,
        locked: false,
      },
    ],
  };
  const srtPath = writeAsset(root, "ai.srt", "1\n00:00:00,000 --> 00:00:02,000\n写代码哪个模型更快？\n");
  const bgmPath = writeAsset(root, "bgm.mp3", "fake-mp3");
  const outputDir = join(tempDir("milkfish-ai-bundle-"), "bundle");
  return { board, root, mainVideoPath, overlays, srtPath, bgmPath, outputDir };
}

async function captureCli(argv: string[]): Promise<{ code: number; stdout: string; stderr: string }> {
  let stdout = "";
  let stderr = "";
  const originalStdout = process.stdout.write.bind(process.stdout);
  const originalStderr = process.stderr.write.bind(process.stderr);
  process.stdout.write = ((chunk: string | Uint8Array) => {
    stdout += String(chunk);
    return true;
  }) as typeof process.stdout.write;
  process.stderr.write = ((chunk: string | Uint8Array) => {
    stderr += String(chunk);
    return true;
  }) as typeof process.stderr.write;
  try {
    const code = await cliMain(argv);
    return { code, stdout, stderr };
  } finally {
    process.stdout.write = originalStdout;
    process.stderr.write = originalStderr;
  }
}

/* ----------------------------------------------------------------------------- */
/* 1. Adapter: storyboardToJianyingInput                                          */
/* ----------------------------------------------------------------------------- */

describe("storyboardToJianyingInput — Director storyboard zero-manual adapter", () => {
  it("maps finance-insurance shots in timeline order with non-overlapping overlay rows", () => {
    const f = financeScenario();
    const result = storyboardToJianyingInput(f.board, {
      mainVideoPath: f.mainVideoPath,
      overlayFilesByShotId: f.overlays,
      srtPath: f.srtPath,
      bgmPath: f.bgmPath,
      captions: parseSrtCaptions(readFileSync(f.srtPath, "utf8")),
      id: "finance-insurance-adapter",
    });
    // Timeline order (input order was deliberately scrambled).
    expect(result.mappedShots.map((s) => s.shotId)).toEqual(["b-fin-hook", "b-fin-metrics", "b-fin-analogy"]);
    expect(result.mappedShots.map((s) => s.effectId)).toEqual(["hook-title-card", "insurance-metrics", "analogy-columns"]);
    // First-fit rows, three pairwise overlapping windows must land on distinct rows 1,2,3.
    expect(result.trackAssignments.map((a) => a.overlayTrackIndex)).toEqual([1, 2, 3]);
    for (const track of new Set(result.trackAssignments.map((a) => a.overlayTrackIndex))) {
      const rows = result.trackAssignments.filter((a) => a.overlayTrackIndex === track).sort((a, b) => a.startMs - b.startMs);
      for (let i = 1; i < rows.length; i += 1) expect(rows[i]!.startMs).toBeGreaterThanOrEqual(rows[i - 1]!.endMs);
    }
    // Spec compiles and is schema-valid: captions pass through verbatim (financial digits untouched).
    const plan = compileStoryboard(result.spec, { skipPathExistenceCheck: true, workspaceRoot: f.root });
    expect(plan.domain).toBe("finance-insurance");
    const captionCopy = plan.actions.filter((a) => a.phase === "generate_captions" && a.type === "type_text").map((a) => a.params.text);
    expect(captionCopy).toEqual([
      "年缴保费1万元，缴费期10年。",
      "预期收益 6.49%，-3.2% 到 +8.1% 区间仅为演示。",
    ]);
    const overlayCopy = plan.actions
      .filter((a) => a.phase === "apply_text_or_animation" && a.type === "click_control")
      .map((a) => a.params.text)
      .filter((t): t is string => typeof t === "string");
    expect(overlayCopy).toContain("预期收益 6.49%，-3.2% 到 +8.1% 区间仅为演示。");
    expect(overlayCopy).toContain("保证收益=每月工资，终期分红=年终奖。");
    expect(result.spec.mainAudioPath).toBe(f.bgmPath);
    expect(result.missingAssets).toEqual([]);
    expect(result.warnings).toEqual([]);
    // passthrough hold shot is not a missing asset
    expect(result.excludedShotIds).toEqual([]);
  });

  it("maps AI-media shots: sequential windows legally share row 1, wraps the 4th, keeps native captions", () => {
    const f = aiScenario();
    const result = storyboardToJianyingInput(f.board, {
      mainVideoPath: f.mainVideoPath,
      overlayFilesByShotId: f.overlays,
      id: "ai-media-adapter",
    });
    // Sequential windows legally share row 1; the quote overlaps the 8000-9500 hold window's
    // successor (quote 9000-11500 > 8000 hold), so it wraps to the next free row (row 1 is still
    // free because the hold shot carries no overlay of its own).
    expect(result.mappedShots.map((s) => s.shotId)).toEqual(["b-ai-1", "b-ai-2", "b-ai-3", "b-ai-quote"]);
    expect(result.trackAssignments.map((a) => a.overlayTrackIndex)).toEqual([1, 1, 1, 1]);
    expect(result.spec.domain).toBe("ai-media");
    expect(result.spec.aspectRatio).toBe("9:16");
    expect(result.spec.mainAudioPath).toBeUndefined();
    expect(result.spec.captionStyle?.source).toBe("native");
    // transcript sentences become captions verbatim
    const plan = compileStoryboard(result.spec, { skipPathExistenceCheck: true });
    expect(plan.actions.filter((a) => a.phase === "generate_captions" && a.type === "type_text").map((a) => a.params.text)).toEqual([
      "写代码哪个模型更快？",
      "我用同一份任务跑了两遍。",
      "速度对比 3.2x。",
      "结论：场景比参数更重要。",
    ]);
    // copy: the transcript line is used verbatim when the shot carries no text-bearing param
    expect(result.spec.shots.map((s) => s.text)).toEqual([
      "写代码哪个模型更快？",
      "我用同一份任务跑了两遍。",
      "速度对比 3.2x。",
      "结论：场景比参数更重要。",
    ]);
  });

  it("reports missing overlay renders as warnings + missingAssets and excludes those shots (no fake paths)", () => {
    const f = financeScenario();
    const { [Object.keys(f.overlays)[1]!]: _dropped, ...partial } = f.overlays;
    const result = storyboardToJianyingInput(f.board, {
      mainVideoPath: f.mainVideoPath,
      overlayFilesByShotId: partial,
      id: "finance-missing",
    });
    expect(result.mappedShots.map((s) => s.shotId)).toEqual(["b-fin-hook", "b-fin-analogy"]);
    expect(result.missingAssets).toEqual([
      expect.objectContaining({ kind: "overlay", shotId: "b-fin-metrics", reason: expect.stringContaining("was not provided") }),
    ]);
    expect(result.warnings.map((w) => [w.code, w.shotId])).toContainEqual(["MISSING_OVERLAY", "b-fin-metrics"]);
    expect(result.excludedShotIds).toEqual(["b-fin-metrics"]);
    // The dropped overlay path never appears anywhere in the emitted spec.
    expect(JSON.stringify(result.spec)).not.toContain("metrics.mov");
    expect(result.spec.shots.every((s) => !String(s.overlayClipPath).includes("undefined"))).toBe(true);
    // explicit strict mode refuses instead of silently shrinking
    expect(() =>
      storyboardToJianyingInput(f.board, { mainVideoPath: f.mainVideoPath, overlayFilesByShotId: partial, strictOverlays: true }),
    ).toThrow(/Missing rendered overlays/);
  });

  it("refuses when every shot is missing an overlay render", () => {
    const f = financeScenario();
    expect(() => storyboardToJianyingInput(f.board, { mainVideoPath: f.mainVideoPath, overlayFilesByShotId: {} })).toThrow(/No mappable shots/);
  });

  it("deterministically allocates first-free rows and honours the row cap", () => {
    const placed = [
      { startMs: 0, endMs: 3000, track: 1 },
      { startMs: 1000, endMs: 2500, track: 2 },
    ];
    expect(allocateOverlayTrack(placed, 0, 2000)).toBe(3);
    expect(allocateOverlayTrack(placed, 3000, 4000)).toBe(1); // sequential share row 1
    expect(allocateOverlayTrack(placed, 1000, 2000, 2)).toBe(-1);
  });

  it("drops shots that exceed the overlay track cap with a capacity warning", () => {
    const f = financeScenario();
    const result = storyboardToJianyingInput(f.board, {
      mainVideoPath: f.mainVideoPath,
      overlayFilesByShotId: f.overlays,
      maxOverlayTracks: 2,
    });
    expect(result.mappedShots.map((s) => s.shotId)).toEqual(["b-fin-hook", "b-fin-metrics"]);
    expect(result.warnings.map((w) => w.code)).toContain("TRACK_CAPACITY_EXCEEDED");
    expect(result.missingAssets[0]).toMatchObject({ kind: "overlay", shotId: "b-fin-analogy" });
  });

  it("parses SRT cues (BOM, CRLF, multi-line text, comma/dot milliseconds) verbatim", () => {
    const srt =
      "\uFEFF1\r\n00:00:00,200 --> 00:00:01,500\r\n年缴保费1万元\r\n第二行 -6.49%\r\n\r\n" +
      "2\r\n00:00:01.600 --> 00:00:03.000\r\n区间 0%–6.49%\r\n";
    const cues = parseSrtCaptions(srt);
    expect(cues).toEqual([
      { id: "srt-01", text: "年缴保费1万元\n第二行 -6.49%", startMs: 200, endMs: 1500 },
      { id: "srt-02", text: "区间 0%–6.49%", startMs: 1600, endMs: 3000 },
    ]);
    expect(parseSrtCaptions("")).toEqual([]);
    expect(() => parseSrtCaptions("1\nnot-a-time-line\nx")).toThrow(/Invalid SRT timing/);
    void createHash;
  });

  it("extends duration with a warning when a shot ends beyond durationMs", () => {
    const f = financeScenario();
    // transcript duration is 9000ms; the last mapped shot ends at 6000ms → stays 9000.
    const result = storyboardToJianyingInput(f.board, {
      mainVideoPath: f.mainVideoPath,
      overlayFilesByShotId: f.overlays,
    });
    expect(result.durationMs).toBe(9000);
    // A shorter transcript duration is extended to cover the last mapped shot.
    const shortBoard = { ...f.board, transcript: { ...(f.board.transcript as object), durationMs: 4000 } };
    const extended = storyboardToJianyingInput(shortBoard, {
      mainVideoPath: f.mainVideoPath,
      overlayFilesByShotId: f.overlays,
    });
    // The last Director beat (passthrough hold) ends at 7600ms, so the timeline extends to 7600ms.
    expect(extended.durationMs).toBe(7600);
    expect(extended.warnings.map((w) => w.code)).toContain("DURATION_EXTENDED");
    // Every shot ending beyond the supplied duration was reported as it extended the timeline.
    const extendedMessages = extended.warnings.filter((w) => w.code === "DURATION_EXTENDED").map((w) => w.message);
    expect(extendedMessages.some((m) => m.includes("b-fin-analogy"))).toBe(true);
    expect(extendedMessages.some((m) => m.includes("b-fin-hold"))).toBe(true);
    // An explicit caller duration is a hard bound: shots beyond it are excluded with a warning.
    const bounded = storyboardToJianyingInput(f.board, {
      mainVideoPath: f.mainVideoPath,
      overlayFilesByShotId: f.overlays,
      durationMs: 5000,
    });
    expect(bounded.durationMs).toBe(5000);
    expect(bounded.mappedShots.map((s) => s.shotId)).toEqual(["b-fin-hook", "b-fin-metrics"]);
    // b-fin-analogy (overlay ends at 6000) and the passthrough hold (ends at 7600) are both beyond the bound.
    expect(bounded.excludedShotIds).toEqual(["b-fin-analogy", "b-fin-hold"]);
    expect(bounded.missingAssets[0]).toMatchObject({ kind: "overlay", shotId: "b-fin-analogy", reason: expect.stringContaining("beyond durationMs=5000") });
  });

  it("never lets a param keyword/headline/quote replace the transcript sentence (financial copy is kept verbatim)", () => {
    const f = financeScenario();
    const shots = (f.board as { shots: Array<Record<string, unknown>> }).shots;
    // QA repro: adding params.keyword="ROI" on any shot must not rewrite the copy anywhere.
    const withKeyword = {
      ...f.board,
      shots: shots.map((shot) =>
        shot.beatId === "b-fin-metrics"
          ? { ...shot, params: { ...(shot.params as Record<string, unknown>), keyword: "ROI", headline: "收益亮点", quote: "高回报" } }
          : shot,
      ),
    };
    const result = storyboardToJianyingInput(withKeyword, {
      mainVideoPath: f.mainVideoPath,
      overlayFilesByShotId: f.overlays,
      id: "keyword-conflict",
    });
    const originals = Object.fromEntries(shots.map((s) => [s.beatId as string, s.text as string]));
    expect(result.spec.shots.map((s) => [s.shotId, s.text])).toEqual([
      ["b-fin-hook", originals["b-fin-hook"]],
      ["b-fin-metrics", "预期收益 6.49%，-3.2% 到 +8.1% 区间仅为演示。"],
      ["b-fin-analogy", originals["b-fin-analogy"]],
    ]);
    expect(result.spec.shots.map((s) => s.text)).not.toContain("ROI");
    expect(JSON.stringify(result.spec)).not.toContain("ROI");
    // Effect labels are kept only as separate display metadata.
    expect(result.mappedShots.find((m) => m.shotId === "b-fin-metrics")?.displayLabel).toBe("指标总览");
    // The compiled plan uses the transcript copy in its animation action too.
    const plan = compileStoryboard(result.spec, { skipPathExistenceCheck: true });
    const applied = plan.actions.filter(
      (a) => a.phase === "apply_text_or_animation" && a.type === "click_control" && a.params.shotId === "b-fin-metrics" && typeof a.params.text === "string",
    );
    expect(applied[0]?.params.text).toBe("预期收益 6.49%，-3.2% 到 +8.1% 区间仅为演示。");
    // Inner characters (amounts, signs, ranges) are preserved verbatim; the shot's copy comes from
    // the transcript sentence, never from a param. (Zod trims the schema-level `text` field.)
    const padded = {
      ...f.board,
      shots: shots.map((shot) => (shot.beatId === "b-fin-metrics" ? { ...shot, text: "预期收益 6.49%，-3.2% 到 +8.1% 区间仅为演示。" } : shot)),
    };
    const paddedResult = storyboardToJianyingInput(padded, { mainVideoPath: f.mainVideoPath, overlayFilesByShotId: f.overlays });
    expect(paddedResult.spec.shots.find((s) => s.shotId === "b-fin-metrics")?.text).toBe("预期收益 6.49%，-3.2% 到 +8.1% 区间仅为演示。");
  });

  it("falls back to params only when a shot carries no transcript sentence at all", () => {
    const f = financeScenario();
    const shots = (f.board as { shots: Array<Record<string, unknown>> }).shots;
    const emptyText = {
      ...f.board,
      shots: shots.map((shot) => (shot.beatId === "b-fin-hook" ? { ...shot, text: "", params: { headline: "开场标题", kicker: "开场" } } : shot)),
    };
    const result = storyboardToJianyingInput(emptyText, { mainVideoPath: f.mainVideoPath, overlayFilesByShotId: f.overlays });
    expect(result.spec.shots.find((s) => s.shotId === "b-fin-hook")?.text).toBe("开场标题");
  });

  it("toKebabId is deterministic and ASCII/lowercase", () => {
    expect(toKebabId("AI 自媒体测评：3 款大模型工具横评")).toBe("ai-3");
    expect(toKebabId("!!!")).toBe("director-storyboard");
    expect(toKebabId("Finance_Insurance-Talk 2026")).toBe("finance-insurance-talk-2026");
  });

  it("rejects malformed storyboards (missing shots / wrong types)", () => {
    const f = financeScenario();
    expect(() => storyboardToJianyingInput({ ...f.board, shots: [] }, { mainVideoPath: f.mainVideoPath, overlayFilesByShotId: f.overlays })).toThrow();
    expect(() =>
      storyboardToJianyingInput({ ...f.board, shots: [{ ...(f.board.shots as object[])[0], bogus: true }] }, { mainVideoPath: f.mainVideoPath, overlayFilesByShotId: f.overlays }),
    ).toThrow();
  });
});

/* ----------------------------------------------------------------------------- */
/* 2. Bundle exporter: exportJianyingBundle                                       */
/* ----------------------------------------------------------------------------- */

describe("exportJianyingBundle — self-contained Jianying bundle", () => {
  it("writes manifest / storyboard / plan / dry-run-report / RUN_LIVE_GUIDE and verifies cleanly (finance)", async () => {
    const f = financeScenario();
    const fixedNow = 1_790_000_000_000;
    const result = await exportJianyingBundle({
      storyboard: f.board,
      mainVideoPath: f.mainVideoPath,
      overlayFilesByShotId: f.overlays,
      srtPath: f.srtPath,
      bgmPath: f.bgmPath,
      outputDir: f.outputDir,
      workspaceRoot: f.root,
      id: "finance-bundle-demo",
      clock: () => fixedNow,
    });
    void result;

    // All six files (the 5-piece set + plain-language guide) exist on disk with the expected names.
    for (const name of [BUNDLE_MANIFEST_FILENAME, BUNDLE_CAPTIONS_FILENAME, BUNDLE_PLAN_FILENAME, BUNDLE_DRY_RUN_REPORT_FILENAME, BUNDLE_SPEC_FILENAME, BUNDLE_GUIDE_FILENAME]) {
      expect(existsSync(join(f.outputDir, name)), name).toBe(true);
    }
    expect(BUNDLE_CAPTIONS_FILENAME).toBe("captions.srt");
    expect(BUNDLE_SPEC_FILENAME).toBe("jianying-input.json");
    expect(BUNDLE_PLAN_FILENAME).toBe("cua-plan.json");
    expect(BUNDLE_GUIDE_FILENAME).toBe("使用说明-先看我.md");
    const manifest = JSON.parse(readFileSync(join(f.outputDir, BUNDLE_MANIFEST_FILENAME), "utf8")) as BundleManifest;
    expect(() => BundleManifestSchema.parse(manifest)).not.toThrow();
    expect(manifest.schemaVersion).toBe(BUNDLE_SCHEMA_VERSION);
    expect(manifest.packagedAt).toBe(new Date(fixedNow).toISOString());
    expect(manifest.bundleId).toBe("finance-bundle-demo@1.0.0");
    expect(manifest.source).toMatchObject({
      kind: "director",
      storyboardId: "finance-bundle-demo",
      domainPack: "finance-insurance",
      paletteId: "studio-sage",
      mode: "rules",
      totalDirectorShots: 4,
      mappedShots: 3,
      excludedShotIds: [],
    });
    expect(manifest.generator).toEqual({ tool: "@milkfish/jianying-cua", bundleVersion: BUNDLE_SCHEMA_VERSION });
    // Asset checks: main video + 3 overlays + srt + bgm + the bundled captions.srt — all honestly `ready`.
    expect(manifest.assets.map((a) => a.role).sort()).toEqual(["bgm", "captions", "mainVideo", "overlay", "overlay", "overlay", "srt"]);
    expect(manifest.assets.every((a) => a.status === "ready")).toBe(true);
    expect(manifest.materialStatus).toEqual({ allReady: true, readyCount: 7, missingCount: 0, missingShotIds: [] });
    const mainCheck = manifest.assets.find((a) => a.role === "mainVideo")!;
    expect(mainCheck).toMatchObject({ assetId: "main-video", kind: "video", exists: true, isRegularFile: true, included: true });
    expect(mainCheck.sha256).toBe(createHash("sha256").update("fake-main-video-bytes").digest("hex"));
    expect(mainCheck.bytes).toBe("fake-main-video-bytes".length);
    // Paths recorded in manifest are portable POSIX paths relative to the workspace root.
    // (cua-plan.json keeps absolute local paths because it is executed against the real FS.)
    expect(mainCheck.path).toBe("media/main-talk.mp4");
    expect(manifest.assets.find((a) => a.role === "srt")!.path).toBe("media/captions.srt");
    expect(manifest.assets.filter((a) => a.role === "overlay").every((a) => a.path.startsWith("media/overlays/"))).toBe(true);
    // Plan summary mirrors the written plan.
    const plan = JSON.parse(readFileSync(join(f.outputDir, BUNDLE_PLAN_FILENAME), "utf8"));
    expect(plan.assets["main-video"].path).toBe(mainCheck.localPath);
    expect(manifest.planSummary).toMatchObject({
      planId: "finance-bundle-demo",
      assetCount: Object.keys(plan.assets).length,
      actionCount: plan.actions.length,
    });
    expect(manifest.planSummary.safetyBoundaries).toEqual(plan.safetyBoundaries);
    // Dry-run result: every action simulated, zero desktop input.
    expect(manifest.dryRun).toMatchObject({ passed: true, driver: "dry-run", totalSteps: plan.actions.length, simulatedSteps: plan.actions.length, failedSteps: 0 });
    const report = JSON.parse(readFileSync(join(f.outputDir, BUNDLE_DRY_RUN_REPORT_FILENAME), "utf8"));
    expect(report.ok).toBe(true);
    expect(report.driver).toBe("dry-run");
    expect(report.steps.every((s: { status: string }) => s.status === "simulated")).toBe(true);
    // Files + integrity digests (captions first).
    expect(manifest.files.map((file) => file.path)).toEqual([
      BUNDLE_CAPTIONS_FILENAME,
      BUNDLE_SPEC_FILENAME,
      BUNDLE_PLAN_FILENAME,
      BUNDLE_DRY_RUN_REPORT_FILENAME,
      BUNDLE_GUIDE_FILENAME,
    ]);
    for (const file of manifest.files) {
      const bytes = readFileSync(join(f.outputDir, file.path));
      expect(file.bytes).toBe(bytes.length);
      expect(file.sha256).toBe(createHash("sha256").update(bytes).digest("hex"));
    }
    expect(manifest.integrity.algorithm).toBe("sha256");
    expect(manifest.integrity.bundleDigest).toMatch(/^[0-9a-f]{64}$/);
    // captions.srt parses back into the exact SRT cue copy (drag-into-Jianying fallback asset).
    const captionsSrt = readFileSync(join(f.outputDir, BUNDLE_CAPTIONS_FILENAME), "utf8");
    expect(captionsSrt).toContain("00:00:00,200 --> 00:00:02,900");
    expect(captionsSrt).toContain("年缴保费1万元，缴费期10年。");
    expect(captionsSrt).toContain("预期收益 6.49%，-3.2% 到 +8.1% 区间仅为演示。");
    const parsedCues = parseSrtCaptions(captionsSrt);
    expect(parsedCues).toHaveLength(2);
    expect(parsedCues[0]).toMatchObject({ startMs: 200, endMs: 2900 });
    expect(parsedCues[1]).toMatchObject({ startMs: 3000, endMs: 5500 });
    // Portable spec: workspace-relative POSIX paths + multiline content preserved in JSON.
    const spec = JSON.parse(readFileSync(join(f.outputDir, BUNDLE_SPEC_FILENAME), "utf8"));
    expect(spec.mainVideoPath).toBe("media/main-talk.mp4");
    expect(spec.shots.map((s: { shotId: string; overlayTrackIndex: number }) => [s.shotId, s.overlayTrackIndex])).toEqual([
      ["b-fin-hook", 1],
      ["b-fin-metrics", 2],
      ["b-fin-analogy", 3],
    ]);
    const plan2 = spec.shots.map((s: { overlayClipPath: string }) => s.overlayClipPath);
    expect(plan2).toEqual(["media/overlays/hook.mov", "media/overlays/metrics.mov", "media/overlays/analogy.mov"]);
    // The absolute spec (same content, absolute paths) compiles against the real workspace root.
    expect(plan.assets["main-video"].path).toContain("main-talk.mp4");
    // Guide is plain-language, <= 30 lines, and covers manual drag-in + live checklist + resume.
    const guide = readFileSync(join(f.outputDir, BUNDLE_GUIDE_FILENAME), "utf8");
    const guideLines = guide.replace(/\r\n?/g, "\n").replace(/\n+$/, "").split("\n");
    expect(guideLines.length).toBeLessThanOrEqual(30);
    expect(guide).toContain("--live --window-id");
    expect(guide).toContain("--run-id");
    expect(guide).toContain("断点");
    expect(guide).toContain("不点导出/付费弹窗");
    expect(guide).toContain("手动拖入");
    expect(guide).toContain("captions.srt");
    expect(guide).toContain("verify-bundle");
    // verify-bundle on the fresh directory is clean.
    const verified = verifyJianyingBundle(f.outputDir);
    expect(verified.issues).toEqual([]);
    expect(verified.ok).toBe(true);
    expect(verified.manifest?.bundleId).toBe(manifest.bundleId);
    expect(verified.plan?.actions.length).toBe(plan.actions.length);
    expect(verified.dryRunReport?.ok).toBe(true);
  });

  it("works for AI-media without SRT/BGM and auto-detects the common workspace root", async () => {
    const f = aiScenario();
    const result = await exportJianyingBundle({
      storyboard: f.board,
      mainVideoPath: f.mainVideoPath,
      overlayFilesByShotId: f.overlays,
      outputDir: f.outputDir,
      id: "ai-media-bundle",
    });
    expect(result.manifest.source).toMatchObject({ domainPack: "ai-creator", mappedShots: 4, excludedShotIds: [] });
    expect(result.manifest.assets.map((a) => a.role).sort()).toEqual(["captions", "mainVideo", "overlay", "overlay", "overlay", "overlay"]);
    expect(result.manifest.assets.every((a) => a.status === "ready")).toBe(true);
    expect(result.manifest.materialStatus).toMatchObject({ allReady: true, missingCount: 0 });
    // The bundled captions.srt entry carries its real digest.
    const captionsEntry = result.manifest.assets.find((a) => a.role === "captions")!;
    expect(captionsEntry).toMatchObject({ status: "ready", exists: true, path: BUNDLE_CAPTIONS_FILENAME });
    expect(captionsEntry.sha256).toBe(createHash("sha256").update(readFileSync(join(f.outputDir, BUNDLE_CAPTIONS_FILENAME))).digest("hex"));
    // captions.srt exists even without an SRT input: it is rendered from the transcript cues verbatim.
    const captionsSrt = readFileSync(join(f.outputDir, BUNDLE_CAPTIONS_FILENAME), "utf8");
    expect(parseSrtCaptions(captionsSrt).map((c) => c.text)).toEqual([
      "写代码哪个模型更快？",
      "我用同一份任务跑了两遍。",
      "速度对比 3.2x。",
      "结论：场景比参数更重要。",
    ]);
    expect(result.manifest.warnings).toEqual([]);
    // Auto workspace root = the shared media dir, so paths stay short/relative.
    expect(result.manifest.assets.find((a) => a.role === "mainVideo")!.path).toBe("main.mp4");
    expect(result.plan.domain).toBe("ai-media");
    const verified = verifyJianyingBundle(f.outputDir);
    expect(verified.ok).toBe(true);
    expect(verified.issues).toEqual([]);
  });

  it("propagates missing-asset warnings into manifest + guide but still packages the mappable shots", async () => {
    const f = financeScenario();
    const { [Object.keys(f.overlays)[1]!]: _omitted, ...partial } = f.overlays;
    const result = await exportJianyingBundle({
      storyboard: f.board,
      mainVideoPath: f.mainVideoPath,
      overlayFilesByShotId: partial,
      outputDir: f.outputDir,
      id: "finance-partial",
    });
    expect(result.manifest.source.excludedShotIds).toEqual(["b-fin-metrics"]);
    expect(result.manifest.missingAssets).toEqual([expect.objectContaining({ kind: "overlay", shotId: "b-fin-metrics" })]);
    expect(result.manifest.warnings.map((w) => w.code)).toContain("MISSING_OVERLAY");
    expect(result.manifest.dryRun.passed).toBe(true);
    // Honest manifest: the omitted overlay is an explicit `missing` entry, never a fake "ready".
    expect(result.manifest.materialStatus).toEqual({
      allReady: false,
      readyCount: 4,
      missingCount: 1,
      missingShotIds: ["b-fin-metrics"],
    });
    const missingEntry = result.manifest.assets.find((a) => a.status === "missing")!;
    expect(missingEntry).toMatchObject({ kind: "overlayVideo", role: "overlay", shotId: "b-fin-metrics", exists: false, included: false, sha256: "" });
    // No path was supplied for this overlay, so the manifest records no path at all (never a fake one).
    expect(missingEntry.path).toBe("");
    expect(missingEntry.reason).toMatch(/was not provided/);
    const guide = readFileSync(join(f.outputDir, BUNDLE_GUIDE_FILENAME), "utf8");
    expect(guide).toContain("missing");
    expect(guide).toContain("b-fin-metrics");
    expect(guide.replace(/\r\n?/g, "\n").replace(/\n+$/, "").split("\n").length).toBeLessThanOrEqual(30);
    // spec/plan never reference the omitted overlay
    expect(readFileSync(join(f.outputDir, BUNDLE_PLAN_FILENAME), "utf8")).not.toContain("metrics.mov");
    expect(verifyJianyingBundle(f.outputDir).ok).toBe(true);
  });

  it("rejects an unsafe main video path (relative / traversal / shell metacharacters) without writing the bundle", async () => {
    const f = financeScenario();
    const badMain = ["media/main-talk.mp4", join(f.root, "media", "..", "secret.mp4"), "C:/assets/a$(whoami).mp4", "C:/assets/a'b.mp4"];
    for (const mainVideoPath of badMain) {
      await expect(
        exportJianyingBundle({ storyboard: f.board, mainVideoPath, overlayFilesByShotId: f.overlays, outputDir: f.outputDir, workspaceRoot: f.root }),
      ).rejects.toBeInstanceOf(BundleValidationError);
      expect(existsSync(f.outputDir)).toBe(false);
    }
  });

  it("rejects missing files, wrong extensions and directories supplied as media", async () => {
    const f = financeScenario();
    await expect(
      exportJianyingBundle({ storyboard: f.board, mainVideoPath: join(f.root, "media", "nope.mp4"), overlayFilesByShotId: f.overlays, outputDir: f.outputDir, workspaceRoot: f.root }),
    ).rejects.toThrow(/does not exist/);
    await expect(
      exportJianyingBundle({ storyboard: f.board, mainVideoPath: f.bgmPath, overlayFilesByShotId: f.overlays, outputDir: f.outputDir, workspaceRoot: f.root }),
    ).rejects.toThrow(/Invalid mainVideoPath/);
    await expect(
      exportJianyingBundle({
        storyboard: f.board,
        mainVideoPath: f.mainVideoPath,
        overlayFilesByShotId: { ...f.overlays, "b-fin-hook": join(f.root, "media", "overlays") },
        outputDir: f.outputDir,
        workspaceRoot: f.root,
      }),
    ).rejects.toThrow(/Invalid shot b-fin-hook overlayClipPath/);
    expect(existsSync(f.outputDir)).toBe(false);
  });

  it("rejects an overlay placed outside workspaceRoot and a symlink/junction escape", async () => {
    const f = financeScenario();
    const outside = tempDir("milkfish-outside-");
    const outsideOverlay = writeAsset(outside, "evil.mov", "outside-overlay");
    // 1. Direct outside path
    await expect(
      exportJianyingBundle({
        storyboard: f.board,
        mainVideoPath: f.mainVideoPath,
        overlayFilesByShotId: { ...f.overlays, "b-fin-analogy": outsideOverlay },
        outputDir: f.outputDir,
        workspaceRoot: f.root,
      }),
    ).rejects.toThrow(/escapes workspaceRoot/);
    // 2. Symlink/junction that lexically sits inside the root but resolves outside
    const linkPath = join(f.root, "media", "overlays", "junction.mov");
    try {
      symlinkSync(outside, linkPath, process.platform === "win32" ? "junction" : "dir");
    } catch {
      // Some CI sandboxes disallow symlinks: the lexical workspaceRoot check above still ran.
      expect(existsSync(f.outputDir)).toBe(false);
      return;
    }
    await expect(
      exportJianyingBundle({
        storyboard: f.board,
        mainVideoPath: f.mainVideoPath,
        overlayFilesByShotId: { ...f.overlays, "b-fin-analogy": join(linkPath, "evil.mov") },
        outputDir: f.outputDir,
        workspaceRoot: f.root,
      }),
    ).rejects.toThrow(/escapes workspaceRoot/);
    expect(existsSync(f.outputDir)).toBe(false);
  });

  it("rejects an SRT with traversal or an unsupported extension", async () => {
    const f = financeScenario();
    // A traversal path that actually exists elsewhere still gets refused before any FS read.
    // (Built as a literal '..' segment: path.join would normalize it away on Windows.)
    const traversed = `${join(f.root, "media")}\\..\\media\\captions.srt`;
    await expect(
      exportJianyingBundle({
        storyboard: f.board,
        mainVideoPath: f.mainVideoPath,
        overlayFilesByShotId: f.overlays,
        srtPath: traversed,
        outputDir: f.outputDir,
        workspaceRoot: f.root,
      }),
    ).rejects.toThrow(/traversal/);
    await expect(
      exportJianyingBundle({
        storyboard: f.board,
        mainVideoPath: f.mainVideoPath,
        overlayFilesByShotId: f.overlays,
        srtPath: f.bgmPath,
        outputDir: f.outputDir,
        workspaceRoot: f.root,
      }),
    ).rejects.toThrow(/not accepted for srt assets/);
    expect(existsSync(f.outputDir)).toBe(false);
  });

  it("rejects an invalid outputDir (empty or the current working directory)", async () => {
    const f = financeScenario();
    await expect(exportJianyingBundle({ storyboard: f.board, mainVideoPath: f.mainVideoPath, overlayFilesByShotId: f.overlays, outputDir: "   " })).rejects.toThrow(/outputDir is required/);
    await expect(exportJianyingBundle({ storyboard: f.board, mainVideoPath: f.mainVideoPath, overlayFilesByShotId: f.overlays, outputDir: process.cwd() })).rejects.toThrow(/must not be the current working directory/);
  });

  it("a storyboard with no transcript cues still bundles captions.srt honestly as a missing caption reference", async () => {
    const f = financeScenario();
    const noCues = {
      ...(f.board as Record<string, unknown>),
      transcript: { ...((f.board as { transcript: Record<string, unknown> }).transcript), source: "", sentences: [], durationMs: 9000 },
    };
    const result = await exportJianyingBundle({
      storyboard: noCues,
      mainVideoPath: f.mainVideoPath,
      overlayFilesByShotId: f.overlays,
      outputDir: f.outputDir,
      id: "no-cues",
    });
    // The file still exists (empty SRT) so the 5-piece set is complete, but manifest is honest.
    expect(existsSync(join(f.outputDir, BUNDLE_CAPTIONS_FILENAME))).toBe(true);
    expect(readFileSync(join(f.outputDir, BUNDLE_CAPTIONS_FILENAME), "utf8")).toBe("");
    const captionEntry = result.manifest.assets.find((a) => a.role === "captions")!;
    expect(captionEntry).toMatchObject({ status: "missing", exists: false, sha256: "", path: BUNDLE_CAPTIONS_FILENAME });
    expect(result.manifest.materialStatus.allReady).toBe(false);
    expect(result.manifest.materialStatus.missingCount).toBe(1);
    expect(verifyJianyingBundle(f.outputDir).ok).toBe(true);
  });

  it("marks dryRun.passed false when the injected assertion rejects the dry-run report", async () => {
    const f = financeScenario();
    const result = await exportJianyingBundle({
      storyboard: f.board,
      mainVideoPath: f.mainVideoPath,
      overlayFilesByShotId: f.overlays,
      outputDir: f.outputDir,
      id: "failed-assert",
      dryRunAssert: () => false,
    });
    expect(result.manifest.dryRun.passed).toBe(false);
    const verified = verifyJianyingBundle(f.outputDir);
    expect(verified.ok).toBe(false);
    expect(verified.issues.map((i) => i.code)).toContain("DRY_RUN_FAILED");
  });

  it("dryRunAssert that passes keeps the bundle valid", async () => {
    const f = financeScenario();
    const result = await exportJianyingBundle({
      storyboard: f.board,
      mainVideoPath: f.mainVideoPath,
      overlayFilesByShotId: f.overlays,
      outputDir: f.outputDir,
      id: "ok-assert",
      dryRunAssert: (report) => report.driver === "dry-run" && report.steps.every((s) => s.status === "simulated"),
    });
    expect(result.manifest.dryRun.passed).toBe(true);
    expect(verifyJianyingBundle(f.outputDir).ok).toBe(true);
  });
});

/* ----------------------------------------------------------------------------- */
/* 3. verifyJianyingBundle integrity breakdown                                    */
/* ----------------------------------------------------------------------------- */

describe("verifyJianyingBundle — tamper / corruption detection", () => {
  async function builtBundle(): Promise<DirectorFixture> {
    const f = financeScenario();
    await exportJianyingBundle({
      storyboard: f.board,
      mainVideoPath: f.mainVideoPath,
      overlayFilesByShotId: f.overlays,
      srtPath: f.srtPath,
      outputDir: f.outputDir,
      workspaceRoot: f.root,
      id: "verify-fixture",
    });
    return f;
  }

  it("reports MISSING_FILE for each absent bundle file (captions.srt included)", async () => {
    const f = await builtBundle();
    const allFiles = [BUNDLE_MANIFEST_FILENAME, BUNDLE_CAPTIONS_FILENAME, BUNDLE_PLAN_FILENAME, BUNDLE_GUIDE_FILENAME, BUNDLE_DRY_RUN_REPORT_FILENAME, BUNDLE_SPEC_FILENAME];
    for (const name of allFiles) {
      const copy = tempDir("verify-missing-");
      for (const other of allFiles) {
        if (other === name) continue;
        writeFileSync(join(copy, other), readFileSync(join(f.outputDir, other)));
      }
      const verified = verifyJianyingBundle(copy);
      expect(verified.ok, name).toBe(false);
      expect(verified.issues.map((i) => i.code), name).toContain("MISSING_FILE");
      if (name === BUNDLE_MANIFEST_FILENAME) expect(verified.manifest).toBeUndefined();
    }
  });

  it("rejects a swapped manifest entry whose verified file is not the real spec/plan reference (deleted main video)", async () => {
    const f = await builtBundle();
    const manifestPath = join(f.outputDir, BUNDLE_MANIFEST_FILENAME);
    const manifest = JSON.parse(readFileSync(manifestPath, "utf8")) as BundleManifest;
    const overlay = manifest.assets.find((a) => a.assetId === "overlay:b-fin-hook")!;
    const mainEntry = manifest.assets.find((a) => a.assetId === "main-video")!;
    // Deliberately break the real source: delete it on disk while keeping the manifest paths.
    rmSync(f.mainVideoPath, { force: true });
    // Copy the surviving overlay's real path/digest into the main-video entry (QA's P1 repro).
    for (const key of ["localPath", "realPath", "bytes", "sha256"] as const) {
      (mainEntry as unknown as Record<string, unknown>)[key] = (overlay as unknown as Record<string, unknown>)[key];
    }
    writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
    const verified = verifyJianyingBundle(f.outputDir);
    expect(verified.ok).toBe(false);
    const codes = verified.issues.map((i) => i.code);
    expect(codes).toContain("MATERIAL_UNVERIFIED");
    expect(codes).toContain("MANIFEST_MISMATCH");
    const messages = verified.issues.map((i) => i.message).join("\n");
    expect(messages).toMatch(/main-video.*(cannot be resolved|realPath|sha256|does not reference)/);
    expect(messages).toMatch(/plan (imports|asset|main-video)/);
    // The plan's own reference to main-video is still the real (now-deleted) source path, so the
    // manifest swap cannot pass as if it were the plan's file.
    expect(verified.issues.some((i) => i.file === BUNDLE_PLAN_FILENAME && /main-video/.test(i.message))).toBe(true);
  });

  it("rejects extra/renamed ready entries outside the spec/captions set and forged path fields", async () => {
    // Missing b-fin-hook forged as ready by copying an existing overlay's identity fields.
    const partial = financeScenario();
    const { [Object.keys(partial.overlays)[0]!]: _omitted, ...rest } = partial.overlays;
    await exportJianyingBundle({
      storyboard: partial.board,
      mainVideoPath: partial.mainVideoPath,
      overlayFilesByShotId: rest,
      outputDir: partial.outputDir,
      id: "forge-identity",
    });
    const mp = join(partial.outputDir, BUNDLE_MANIFEST_FILENAME);
    const m = JSON.parse(readFileSync(mp, "utf8")) as BundleManifest;
    const survivor = m.assets.find((a) => a.shotId === "b-fin-metrics")!;
    const forged = m.assets.find((a) => a.status === "missing")!;
    for (const k of ["path", "localPath", "realPath", "bytes", "sha256"] as const) {
      (forged as unknown as Record<string, unknown>)[k] = (survivor as unknown as Record<string, unknown>)[k];
    }
    Object.assign(forged, { status: "ready", exists: true, isRegularFile: true, included: true });
    delete forged.reason;
    writeFileSync(mp, JSON.stringify(m, null, 2));
    const forBroken = verifyJianyingBundle(partial.outputDir);
    expect(forBroken.ok).toBe(false);
    const msg = forBroken.issues.map((i) => i.message).join("\n");
    expect(msg).toMatch(/b-fin-hook.*(cannot be resolved|sha256|realPath|not referenced|≠|!=)/);
    expect(forBroken.issues.map((i) => i.code)).toContain("MATERIAL_UNVERIFIED");

    // Extra (renamed) ready entry outside the spec set is refused even with a valid-looking path.
    const f = await builtBundle();
    const mp2 = join(f.outputDir, BUNDLE_MANIFEST_FILENAME);
    const m2 = JSON.parse(readFileSync(mp2, "utf8")) as BundleManifest;
    const anyOverlay = m2.assets.find((a) => a.role === "overlay")!;
    m2.assets.push({
      ...anyOverlay,
      assetId: "overlay:extra-unknown",
      shotId: "extra-unknown",
      localPath: f.overlays[Object.keys(f.overlays)[0]!]!,
      realPath: f.overlays[Object.keys(f.overlays)[0]!]!,
    });
    m2.materialStatus.readyCount += 1;
    writeFileSync(mp2, JSON.stringify(m2, null, 2));
    const verifiedExtra = verifyJianyingBundle(f.outputDir);
    expect(verifiedExtra.ok).toBe(false);
    expect(verifiedExtra.issues.map((i) => i.code)).toContain("MATERIAL_UNVERIFIED");
  });

  it("refuses a junction/symlink on the read side (verifyJianyingBundle) as well", async () => {
    const f = await builtBundle();
    const aliasBase = tempDir("milkfish-verify-alias-");
    const alias = join(aliasBase, "alias");
    symlinkSync(f.outputDir, alias, process.platform === "win32" ? "junction" : "dir");
    const verified = verifyJianyingBundle(alias);
    expect(verified.ok).toBe(false);
    expect(verified.issues.map((i) => i.code)).toContain("MISSING_FILE");
    expect(verified.issues[0]?.message).toMatch(/symlink\/junction/);
    // The real directory still verifies cleanly.
    expect(verifyJianyingBundle(f.outputDir).ok).toBe(true);
  });

  it("detects a forged `ready` entry: flipped missing material, fake digest, and deleted real source", async () => {
    // Build a bundle where one overlay is genuinely missing, then forge it as ready the way the QA
    // review did (status/exists/included/bytes/sha256 + counter + missingAssets all rewritten).
    const partial = financeScenario();
    const { [Object.keys(partial.overlays)[1]!]: _omitted, ...rest } = partial.overlays;
    await exportJianyingBundle({
      storyboard: partial.board,
      mainVideoPath: partial.mainVideoPath,
      overlayFilesByShotId: rest,
      outputDir: partial.outputDir,
      id: "forged-ready",
    });
    const manifestPath = join(partial.outputDir, BUNDLE_MANIFEST_FILENAME);
    const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
    const missingEntry = manifest.assets.find((a: { status: string }) => a.status === "missing");
    Object.assign(missingEntry, {
      status: "ready",
      exists: true,
      isRegularFile: true,
      included: true,
      bytes: 10,
      sha256: "a".repeat(64),
      path: "media/overlays/metrics.mov",
      localPath: "media/overlays/metrics.mov",
      realPath: "media/overlays/metrics.mov",
    });
    manifest.materialStatus = { allReady: true, readyCount: 6, missingCount: 0, missingShotIds: [] };
    manifest.missingAssets = [];
    writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
    const forged = verifyJianyingBundle(partial.outputDir);
    expect(forged.ok).toBe(false);
    const codes = forged.issues.map((i) => i.code);
    // The forged entry has no real file on disk / wrong bytes+digest / empty-path history -> refused.
    expect(codes.some((c) => c === "MATERIAL_MISSING" || c === "MATERIAL_UNVERIFIED")).toBe(true);

    // Complete bundle: flip ONE real digest to 64 zeros -> schema passes, re-check must fail.
    const f = financeScenario();
    await exportJianyingBundle({
      storyboard: f.board,
      mainVideoPath: f.mainVideoPath,
      overlayFilesByShotId: f.overlays,
      srtPath: f.srtPath,
      outputDir: f.outputDir,
      workspaceRoot: f.root,
      id: "digest-flip",
    });
    const mp = join(f.outputDir, BUNDLE_MANIFEST_FILENAME);
    const m = JSON.parse(readFileSync(mp, "utf8"));
    m.assets[0].sha256 = "0".repeat(64);
    writeFileSync(mp, JSON.stringify(m, null, 2));
    const flipped = verifyJianyingBundle(f.outputDir);
    expect(flipped.ok).toBe(false);
    expect(flipped.issues.map((i) => i.code)).toContain("MATERIAL_UNVERIFIED");

    // Fresh bundle, then delete a real source file: an honestly-marked ready material must be re-verified.
    const f2 = financeScenario();
    await exportJianyingBundle({
      storyboard: f2.board,
      mainVideoPath: f2.mainVideoPath,
      overlayFilesByShotId: f2.overlays,
      outputDir: f2.outputDir,
      workspaceRoot: f2.root,
      id: "deleted-source",
    });
    expect(verifyJianyingBundle(f2.outputDir).ok).toBe(true);
    rmSync(f2.mainVideoPath, { force: true });
    const missing = verifyJianyingBundle(f2.outputDir);
    expect(missing.ok).toBe(false);
    expect(missing.issues.map((i) => i.code)).toContain("MATERIAL_MISSING");
  });

  it("rejects an output directory that is a junction, or contains a file the exporter does not own", async () => {
    const f = financeScenario();
    const linkBase = tempDir("milkfish-output-link-");
    const outside = tempDir("milkfish-output-outside-");
    const linkPath = join(linkBase, "link");
    symlinkSync(outside, linkPath, process.platform === "win32" ? "junction" : "dir");
    await expect(
      exportJianyingBundle({
        storyboard: f.board,
        mainVideoPath: f.mainVideoPath,
        overlayFilesByShotId: f.overlays,
        outputDir: linkPath,
      }),
    ).rejects.toThrow(/symlink\/junction/);
    // Nothing was written through the junction.
    expect(existsSync(join(outside, BUNDLE_MANIFEST_FILENAME))).toBe(false);
    expect(existsSync(join(outside, BUNDLE_PLAN_FILENAME))).toBe(false);

    // Sibling escape via a raw `..` segment is refused before any resolution.
    const rawEscape = `${f.outputDir}\\..\\other`;
    await expect(
      exportJianyingBundle({
        storyboard: f.board,
        mainVideoPath: f.mainVideoPath,
        overlayFilesByShotId: f.overlays,
        outputDir: rawEscape,
      }),
    ).rejects.toThrow(/\.\./);
    expect(existsSync(join(f.outputDir, "..", "other"))).toBe(false);

    // A directory with foreign files is refused instead of clobbering them.
    const occupied = tempDir("milkfish-output-occupied-");
    writeFileSync(join(occupied, "my-notes.txt"), "keep me");
    await expect(
      exportJianyingBundle({
        storyboard: f.board,
        mainVideoPath: f.mainVideoPath,
        overlayFilesByShotId: f.overlays,
        outputDir: occupied,
      }),
    ).rejects.toThrow(/does not own/);
    expect(readFileSync(join(occupied, "my-notes.txt"), "utf8")).toBe("keep me");
    expect(existsSync(join(occupied, BUNDLE_MANIFEST_FILENAME))).toBe(false);
  });

  it("rejects a string with traversal on verify too (reads stay inside the requested bundle dir)", async () => {
    const f = await builtBundle();
    const escaped = `${f.outputDir}\\..\\elsewhere`;
    const verified = verifyJianyingBundle(escaped);
    expect(verified.ok).toBe(false);
    expect(verified.issues[0]?.code).toBe("INVALID_PATH");
  });

  it("detects tampered cua-plan.json (integrity + schema + manifest mismatch) and tampered report", async () => {
    const f = await builtBundle();
    const planPath = join(f.outputDir, BUNDLE_PLAN_FILENAME);
    const plan = JSON.parse(readFileSync(planPath, "utf8"));
    plan.draftTitle = "tampered title · Milkfish";
    writeFileSync(planPath, JSON.stringify(plan, null, 2));
    const verified = verifyJianyingBundle(f.outputDir);
    expect(verified.ok).toBe(false);
    expect(verified.issues.map((i) => i.code)).toContain("INTEGRITY_MISMATCH");
    expect(verified.issues.map((i) => i.code)).toContain("MANIFEST_MISMATCH");

    const f2 = await builtBundle();
    const reportPath = join(f2.outputDir, BUNDLE_DRY_RUN_REPORT_FILENAME);
    const report = JSON.parse(readFileSync(reportPath, "utf8"));
    report.steps[0].status = "failed";
    report.ok = false;
    writeFileSync(reportPath, JSON.stringify(report, null, 2));
    const verified2 = verifyJianyingBundle(f2.outputDir);
    expect(verified2.ok).toBe(false);
    expect(verified2.issues.map((i) => i.code)).toEqual(expect.arrayContaining(["INTEGRITY_MISMATCH", "DRY_RUN_FAILED"]));
  });

  it("detects missing materials disguised as ready, tampered captions.srt and an overlong guide", async () => {
    const f = await builtBundle();
    const manifestPath = join(f.outputDir, BUNDLE_MANIFEST_FILENAME);
    const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
    // Disguise a missing asset as ready: schema must refuse exists=false + status=ready.
    manifest.assets.push({ assetId: "overlay:ghost", kind: "overlayVideo", role: "overlay", status: "ready", path: "media/overlays/ghost.mov", localPath: "media/overlays/ghost.mov", realPath: "media/overlays/ghost.mov", exists: false, isRegularFile: false, bytes: 0, sha256: "0".repeat(64), included: true, shotId: "ghost" });
    writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
    const disguised = verifyJianyingBundle(f.outputDir);
    expect(disguised.ok).toBe(false);
    expect(disguised.issues.map((i) => i.code)).toContain("SCHEMA_ERROR");

    // Tampered captions.srt: one cue removed -> parse mismatch + integrity mismatch.
    const f2 = await builtBundle();
    writeFileSync(join(f2.outputDir, BUNDLE_CAPTIONS_FILENAME), "1\n00:00:00,200 --> 00:00:02,900\n年缴保费1万元，缴费期10年。\n");
    const captionsVerified = verifyJianyingBundle(f2.outputDir);
    expect(captionsVerified.ok).toBe(false);
    expect(captionsVerified.issues.map((i) => i.code)).toEqual(expect.arrayContaining(["MANIFEST_MISMATCH", "INTEGRITY_MISMATCH"]));

    // Overlong guide -> GUIDE_TOO_LONG.
    const f3 = await builtBundle();
    writeFileSync(join(f3.outputDir, BUNDLE_GUIDE_FILENAME), Array.from({ length: 31 }, (_, i) => `line ${i}`).join("\n"));
    expect(verifyJianyingBundle(f3.outputDir).issues.map((i) => i.code)).toContain("GUIDE_TOO_LONG");
  });

  it("rejects invalid JSON and inconsistent manifest integrity digest", async () => {
    const f = await builtBundle();
    writeFileSync(join(f.outputDir, BUNDLE_PLAN_FILENAME), "{not json");
    expect(verifyJianyingBundle(f.outputDir).issues.map((i) => i.code)).toContain("INVALID_JSON");

    const f2 = await builtBundle();
    const manifestPath = join(f2.outputDir, BUNDLE_MANIFEST_FILENAME);
    const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
    manifest.integrity.bundleDigest = "0".repeat(64);
    writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
    const verified2 = verifyJianyingBundle(f2.outputDir);
    expect(verified2.ok).toBe(false);
    expect(verified2.issues.map((i) => i.code)).toContain("INTEGRITY_MISMATCH");
  });

  it("handles a nonexistent directory gracefully", () => {
    const verified = verifyJianyingBundle(join(tmpdir(), "definitely-not-there-" + Date.now()));
    expect(verified.ok).toBe(false);
    expect(verified.issues[0]!.code).toBe("MISSING_FILE");
  });
});

/* ----------------------------------------------------------------------------- */
/* 4. CLI: bundle / verify-bundle (no desktop access)                              */
/* ----------------------------------------------------------------------------- */

describe("CLI bundle & verify-bundle", () => {
  it("parses repeatable --overlays pairs and rejects malformed pairs", () => {
    expect(parseOverlayPairs(["a=/x/1.mov,b=/x/2.mov", "c=/x/3.mov"])).toEqual({
      overlays: { a: "/x/1.mov", b: "/x/2.mov", c: "/x/3.mov" },
      errors: [],
    });
    expect(parseOverlayPairs(["novalue"]).errors).toHaveLength(1);
    expect(parseOverlayPairs(["=/x/1.mov"]).errors).toHaveLength(1);
    expect(parseOverlayPairs(["a=/x/1.mov", "a=/x/2.mov"]).errors[0]).toContain("duplicate");
  });

  it("accepts bundle / verify-bundle commands and their flags, still refuses unknown flags", () => {
    const parsed = parseCliArgs([
      "bundle",
      "--director", "board.json",
      "--video", "/abs/main.mp4",
      "--overlays", "a=/abs/1.mov",
      "--overlays=b=/abs/2.mov",
      "--srt", "/abs/c.srt",
      "--bgm", "/abs/bgm.wav",
      "--out-dir", "/abs/out",
      "--workspace-root", "/abs",
      "--aspect", "16:9",
      "--fps", "30",
      "--max-overlay-tracks", "4",
      "--id", "my-id",
    ]);
    expect(parsed.command).toBe("bundle");
    expect(parsed.errors).toEqual([]);
    expect(parsed.lists.get("overlays")).toEqual(["a=/abs/1.mov", "b=/abs/2.mov"]);
    expect(parsed.flags.get("director")).toBe("board.json");
    expect(parsed.flags.get("max-overlay-tracks")).toBe("4");
    const verify = parseCliArgs(["verify-bundle", "--bundle", "/abs/out"]);
    expect(verify.command).toBe("verify-bundle");
    expect(verify.errors).toEqual([]);
    expect(parseCliArgs(["verify-bundle", "--bogus", "1"]).errors).toEqual([expect.stringContaining("unknown flag"), expect.any(String)]);
  });

  it("bundle → verify-bundle round-trip through the CLI writes and validates the full bundle", async () => {
    const f = financeScenario();
    const directorPath = writeAsset(tempDir("milkfish-cli-dir-"), "director.json", JSON.stringify(f.board));
    const overlaysArg = Object.entries(f.overlays).map(([k, v]) => `${k}=${v}`).join(",");
    const bundled = await captureCli([
      "bundle",
      "--director", resolve(directorPath),
      "--video", resolve(f.mainVideoPath),
      "--overlays", overlaysArg,
      "--srt", resolve(f.srtPath),
      "--bgm", resolve(f.bgmPath),
      "--out-dir", resolve(f.outputDir),
      "--workspace-root", resolve(f.root),
      "--id", "cli-finance-bundle",
      "--aspect", "9:16",
      "--fps", "30",
    ]);
    expect(bundled.code, bundled.stderr).toBe(0);
    expect(bundled.stdout).toContain("Bundle written");
    expect(bundled.stdout).toContain("no desktop input was issued");
    const manifest = JSON.parse(readFileSync(join(f.outputDir, BUNDLE_MANIFEST_FILENAME), "utf8"));
    expect(manifest.bundleId).toBe("cli-finance-bundle@1.0.0");
    expect(manifest.dryRun.passed).toBe(true);

    const verified = await captureCli(["verify-bundle", "--bundle", resolve(f.outputDir)]);
    expect(verified.code, verified.stderr).toBe(0);
    expect(verified.stdout).toContain("Bundle OK: cli-finance-bundle@1.0.0");
  });

  it("CLI exits non-zero for an unsafe/missing input and reports verify failures on stderr", async () => {
    const f = financeScenario();
    const directorPath = writeAsset(tempDir("milkfish-cli-dir-"), "director.json", JSON.stringify(f.board));
    const bad = await captureCli([
      "bundle",
      "--director", resolve(directorPath),
      "--video", "relative/main.mp4",
      "--out-dir", resolve(f.outputDir),
    ]);
    expect(bad.code).toBe(2);
    expect(bad.stderr).toContain("bundle export failed");
    expect(existsSync(f.outputDir)).toBe(false);

    const missingVerify = await captureCli(["verify-bundle", "--bundle", resolve(join(tempDir(), "nope"))]);
    expect(missingVerify.code).toBe(1);
    expect(missingVerify.stderr).toContain("Bundle FAILED");

    const missingFlags = await captureCli(["bundle", "--director", resolve(directorPath)]);
    expect(missingFlags.code).toBe(2);
    expect(missingFlags.stderr).toContain("bundle requires");
  });
});
