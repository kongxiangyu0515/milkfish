/**
 * @milkfish/jianying-cua — full behavioural coverage.
 *
 * Guarantees: nothing here touches the real desktop, mouse or Jianying client. All inputs are
 * in-memory values, `DryRunDriver` is a pure state machine, and `OrcaComputerDriver` is always
 * constructed with an injected in-memory `CommandInvoker` (never the real `execFile` one).
 */
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { describe, expect, it } from "vitest";
import {
  COMPILER_VERSION,
  CUA_PHASE_ORDER,
  CuaActionPlanSchema,
  DELETE_PATTERNS,
  DESTRUCTIVE_SHORTCUTS,
  DriverError,
  DryRunDriver,
  EXPORT_OR_PAY_PATTERNS,
  FileCheckpointStore,
  JIANYING_FOCUS_CHECK,
  MAX_WAIT_TIMEOUT_MS,
  MemoryCheckpointStore,
  OrcaComputerDriver,
  RunReportSchema,
  RunnerError,
  SAFETY_BOUNDARY_DESCRIPTIONS,
  SafetyViolationError,
  aiMediaReviewStoryboard,
  assertActionSafety,
  assertAssetPath,
  assertNoOverlayTrackCollisions,
  compileStoryboard,
  cuaDriverStateArgs,
  defaultSafetyPolicy,
  draftTitleFor,
  evaluateActionSafety,
  evaluateUiTextSafety,
  financeInsuranceStoryboard,
  findElementIndex,
  isAllowedJianyingApp,
  materializeFixture,
  msToFrame,
  parseAccessibilityTree,
  phaseOrderIsCanonical,
  resolveSafeTargetElement,
  resolveShotTimings,
  runPlan,
  toLocalFilePath,
  validateAssetPath,
  type CommandInvokeOptions,
  type CuaAction,
  type CuaActionPlan,
  type JianyingStoryboardSpec,
  type JianyingStoryboardSpecInput,
  type RunReport,
} from "./index.js";
import { isDirectCliRun, main as cliMain, parseCliArgs } from "./cli.js";

/* ----------------------------------------------------------------------------- */
/* Helpers                                                                       */
/* ----------------------------------------------------------------------------- */

type FixtureFactory = () => JianyingStoryboardSpecInput;
/** [label, factory, expected action count] */
const FIXTURES: Array<[string, FixtureFactory, number]> = [
  ["finance-insurance", financeInsuranceStoryboard, 40],
  ["ai-media", aiMediaReviewStoryboard, 38],
];

const asSpec = (input: JianyingStoryboardSpecInput): JianyingStoryboardSpec => input as unknown as JianyingStoryboardSpec;

function financePlan(): CuaActionPlan {
  return compileStoryboard(financeInsuranceStoryboard(), { skipPathExistenceCheck: true });
}

/** Plan made of the first `count` finance actions, with all pre/post/focus requirements stripped. */
function headPlan(count: number, mutate: (action: CuaAction) => CuaAction = (a) => a): CuaActionPlan {
  const base = financePlan();
  const actions = base.actions
    .slice(0, count)
    .map((a) =>
      mutate({
        ...a,
        preconditions: [],
        postconditions: [],
        retry: { maxAttempts: 1, backoffMs: 0, retryOn: [] },
        focusCheck: { ...a.focusCheck, required: false },
      }),
    );
  const phaseCounts = Object.fromEntries(
    CUA_PHASE_ORDER.map((p) => [p, actions.filter((a) => a.phase === p).length]),
  ) as CuaActionPlan["phaseCounts"];
  return { ...base, actions, phaseCounts };
}

/** One-action plan reusing a compiled finance action as its template. */
function oneActionPlan(patch: Partial<CuaAction> = {}): CuaActionPlan {
  const base = financePlan();
  const template = base.actions[1]!;
  const action: CuaAction = {
    ...template,
    id: "create_draft:00",
    index: 0,
    preconditions: [],
    postconditions: [],
    retry: { maxAttempts: 1, backoffMs: 0, retryOn: [] },
    focusCheck: { ...template.focusCheck, required: false },
    ...patch,
  };
  const phaseCounts = Object.fromEntries(CUA_PHASE_ORDER.map((p) => [p, p === action.phase ? 1 : 0])) as CuaActionPlan["phaseCounts"];
  return { ...base, actions: [action], phaseCounts };
}

interface RecordedCall {
  command: string;
  args: string[];
  stdin?: string;
}

interface RecordingInvokerPolicy {
  tree?: string;
  window?: Record<string, unknown> | null;
  state?: Record<string, unknown>;
  ok?: boolean;
  error?: string;
  session?: string;
  snapshotId?: string | null;
  apps?: Array<string | Record<string, unknown>>;
  rawStdout?: string;
}

/** Fake `orca computer` / `cua-driver` invoker that records argv + stdin and never spawns a process. */
function recordingInvoker(policy: RecordingInvokerPolicy = {}): {
  calls: RecordedCall[];
  invoker: (command: string, args: string[], options: CommandInvokeOptions) => Promise<{ stdout: string; stderr: string; exitCode: number }>;
} {
  const calls: RecordedCall[] = [];
  const invoker = async (command: string, args: string[], options: CommandInvokeOptions) => {
    calls.push({ command, args: [...args], ...(options.stdin !== undefined ? { stdin: options.stdin } : {}) });
    const isListApps = args[1] === "list-apps" || args[0] === "list_apps";
    if (isListApps) {
      return {
        stdout: JSON.stringify({ ok: true, apps: policy.apps ?? [{ name: "JianyingPro", processName: "JianyingPro.exe" }] }),
        stderr: "",
        exitCode: 0,
      };
    }
    const isStateRead = args[1] === "get-app-state" || args[0] === "get_window_state";
    if (isStateRead) {
      if (policy.rawStdout !== undefined) {
        return { stdout: policy.rawStdout, stderr: "", exitCode: 0 };
      }
      const envelope: Record<string, unknown> = {
        ok: policy.ok ?? true,
        treeText:
          policy.tree !== undefined
            ? policy.tree
            : '[1] button "新建项目"\n[2] button "保存"\n[3] edit "草稿名称"\n[4] statictext "JianyingPro"',
      };
      if (policy.error !== undefined) envelope.error = policy.error;
      if (policy.session !== undefined) envelope.session = policy.session;
      if (policy.snapshotId !== null) envelope.snapshot_id = policy.snapshotId ?? "s0001";
      if (policy.window !== null) {
        envelope.window = policy.window ?? {
          id: "42",
          app: "JianyingPro",
          processName: "JianyingPro.exe",
          title: "剪映专业版",
          focused: true,
        };
      }
      if (policy.state !== undefined) envelope.state = policy.state;
      return { stdout: JSON.stringify(envelope), stderr: "", exitCode: 0 };
    }
    return { stdout: JSON.stringify({ ok: true }), stderr: "", exitCode: 0 };
  };
  return { calls, invoker };
}

/** Capture everything a CLI invocation writes to stdout/stderr, restoring the streams afterwards. */
async function captureCli(argv: string[]): Promise<{ code: number; output: string }> {
  let output = "";
  const originalStdout = process.stdout.write.bind(process.stdout);
  const originalStderr = process.stderr.write.bind(process.stderr);
  const sink = ((chunk: string | Uint8Array) => {
    output += String(chunk);
    return true;
  }) as typeof process.stdout.write;
  process.stdout.write = sink;
  process.stderr.write = sink as typeof process.stderr.write;
  try {
    const code = await cliMain(argv);
    return { code, output };
  } finally {
    process.stdout.write = originalStdout;
    process.stderr.write = originalStderr;
  }
}

const stripTimings = (report: RunReport): unknown => ({
  ...report,
  steps: report.steps.map(({ durationMs: _durationMs, ...rest }) => rest),
});

/* ----------------------------------------------------------------------------- */
/* 1. Asset path validation                                                      */
/* ----------------------------------------------------------------------------- */

describe("validateAssetPath", () => {
  it("accepts Windows, UNC, POSIX and file URLs with matching extensions (case-insensitive)", () => {
    expect(validateAssetPath("C:/milkfish-assets/finance/main-talk.mp4", "video")).toEqual({ ok: true });
    expect(validateAssetPath("C:\\milkfish-assets\\finance\\main-talk.MP4", "video")).toEqual({ ok: true });
    expect(validateAssetPath("\\\\server\\share\\clip.mov", "video")).toEqual({ ok: true });
    expect(validateAssetPath("/home/user/clip.webm", "video")).toEqual({ ok: true });
    expect(validateAssetPath("file:///C:/assets/audio.wav", "audio")).toEqual({ ok: true });
    expect(validateAssetPath("D:/素材/海报 01.png", "image")).toEqual({ ok: true });
    expect(validateAssetPath("C:/assets/overlay-(1)+v2,4%.mov", "overlayVideo")).toEqual({ ok: true });
  });

  it("rejects empty, padded and relative paths", () => {
    expect(validateAssetPath("", "video")).toMatchObject({ ok: false, reason: "path is empty" });
    expect(validateAssetPath("   ", "video")).toMatchObject({ ok: false, reason: "path is empty" });
    expect(validateAssetPath(" C:/a.mp4", "video")).toMatchObject({ ok: false, reason: "path has leading/trailing whitespace" });
    expect(validateAssetPath("C:/a.mp4 ", "video")).toMatchObject({ ok: false, reason: "path has leading/trailing whitespace" });
    expect(validateAssetPath("assets/a.mp4", "video").ok).toBe(false);
    expect(validateAssetPath("./a.mp4", "video").ok).toBe(false);
    expect(validateAssetPath("C:a.mp4", "video").ok).toBe(false);
  });

  it("rejects '~', traversal and unsafe shell metacharacters", () => {
    expect(validateAssetPath("~/a.mp4", "video")).toMatchObject({ ok: false, reason: expect.stringContaining("~") });
    expect(validateAssetPath("C:/assets/../secret/a.mp4", "video")).toMatchObject({ ok: false, reason: expect.stringContaining("..") });
    const unsafe = [
      "C:/a b/a.mp4;rm -rf /",
      "C:/a$(whoami).mp4",
      "C:/a`id`.mp4",
      "C:/a'b.mp4",
      'C:/a"b.mp4',
      "C:/a|b.mp4",
      "C:/a<b.mp4",
      "C:/a>b.mp4",
      "C:/a?b.mp4",
      "C:/a\u0000b.mp4",
      "C:/a\nb.mp4",
      "C:/a${HOME}/b.mp4",
    ];
    for (const bad of unsafe) expect(validateAssetPath(bad, "video"), bad).toMatchObject({ ok: false });
  });

  it("rejects illegal file-name characters (stray colon, asterisk) and missing file names", () => {
    expect(validateAssetPath("C:/dir/a:b.mp4", "video")).toMatchObject({ ok: false, reason: "path contains characters illegal in file names" });
    expect(validateAssetPath("C:/dir/a*b.mp4", "video")).toMatchObject({ ok: false, reason: "path contains characters illegal in file names" });
    expect(validateAssetPath("C:/dir/", "video")).toMatchObject({ ok: false, reason: "path has no file name" });
    expect(validateAssetPath("C:/dir/..", "video").ok).toBe(false);
    // a stray colon inside a file URL is still illegal
    expect(validateAssetPath("file:///C:/dir/a:b.mp4", "video").ok).toBe(false);
  });

  it("rejects wrong or missing extensions per media kind", () => {
    expect(validateAssetPath("C:/dir/clip.mp4", "audio")).toMatchObject({ ok: false, reason: expect.stringContaining("extension '.mp4'") });
    expect(validateAssetPath("C:/dir/clip", "video")).toMatchObject({ ok: false, reason: "path has no video extension" });
    expect(validateAssetPath("C:/dir/noext", "video").ok).toBe(false);
    expect(validateAssetPath("C:/dir/clip.gif", "overlayVideo").ok).toBe(false);
    expect(validateAssetPath("C:/dir/clip.png", "image")).toEqual({ ok: true });
    expect(validateAssetPath("C:/dir/clip.mp4", "overlayVideo")).toEqual({ ok: true });
  });

  it("assertAssetPath returns the path or throws a descriptive error", () => {
    expect(assertAssetPath("C:/a/b.mp4", "video", "mainVideoPath")).toBe("C:/a/b.mp4");
    expect(() => assertAssetPath("assets/a.mp4", "video", "mainVideoPath")).toThrow(/Invalid mainVideoPath path 'assets\/a\.mp4': path must be absolute/);
  });
});

/* ----------------------------------------------------------------------------- */
/* 2. Fixtures                                                                   */
/* ----------------------------------------------------------------------------- */

describe("storyboard fixtures (finance-insurance + ai-media)", () => {
  it.each(FIXTURES)("%s fixture is a valid, deterministic storyboard that compiles", (_label, factory, expectedActions) => {
    expect(factory()).toEqual(factory());
    const spec = factory();
    expect(spec.shots).toHaveLength(3);
    expect(spec.shots.every((s) => s.animation !== undefined)).toBe(true);
    expect((spec.captions ?? []).length).toBeGreaterThan(0);
    const plan = compileStoryboard(spec, { skipPathExistenceCheck: true });
    expect(plan.actions).toHaveLength(expectedActions);
    expect(plan).toEqual(compileStoryboard(factory(), { skipPathExistenceCheck: true }));
  });

  it("materializes placeholder files under a temp root and never touches C:/milkfish-assets", () => {
    const { spec, root } = materializeFixture(financeInsuranceStoryboard());
    const tempBase = tmpdir().replace(/\\/g, "/").toLowerCase();
    expect(root.replace(/\\/g, "/").toLowerCase().startsWith(tempBase)).toBe(true);
    expect(spec.mainVideoPath.replace(/\\/g, "/").startsWith(root.replace(/\\/g, "/"))).toBe(true);
    expect(spec.mainAudioPath?.endsWith(".wav")).toBe(true);
    expect(spec.shots[0]?.overlayClipPath.endsWith(".mov")).toBe(true);
    // default options (existence check ON) accept the materialized fixture
    const plan = compileStoryboard(spec, { workspaceRoot: root });
    expect(plan.actions).toHaveLength(40);
    rmSync(root, { recursive: true, force: true });
  });
});

/* ----------------------------------------------------------------------------- */
/* 3. Compiler                                                                   */
/* ----------------------------------------------------------------------------- */

describe("compileStoryboard", () => {
  it.each(FIXTURES)("%s compiles to a schema-valid, canonical, complete plan", (_label, factory, expectedActions) => {
    const plan = compileStoryboard(factory(), { skipPathExistenceCheck: true });
    expect(() => CuaActionPlanSchema.parse(plan)).not.toThrow();
    expect(plan.actions).toHaveLength(expectedActions);
    expect(phaseOrderIsCanonical(plan)).toBe(true);

    plan.actions.forEach((action, position) => {
      expect(action.index).toBe(position);
      expect(action.id.startsWith(`${action.phase}:`)).toBe(true);
      expect(action.safety.forbidPaidExport).toBe(true);
      expect(action.safety.forbidDeleteExistingDraft).toBe(true);
      expect(action.safety.forbidDestructiveShortcuts).toBe(true);
      expect(action.safety.allowOutsideWindow).toBe(false);
      // only the launch action opts out of the focus check (it establishes focus itself)
      if (action.phase === "launch_or_focus") {
        expect(action.focusCheck).toEqual({ ...JIANYING_FOCUS_CHECK, required: false });
        expect(action.preconditions).toHaveLength(0);
      } else {
        expect(action.focusCheck).toEqual(JIANYING_FOCUS_CHECK);
      }
      expect(evaluateActionSafety(action)).toEqual({ ok: true });
    });

    for (const phase of CUA_PHASE_ORDER) {
      expect(plan.phaseCounts[phase]).toBe(plan.actions.filter((a) => a.phase === phase).length);
      expect(plan.phaseCounts[phase]).toBeGreaterThan(0);
    }

    expect(Object.keys(plan.assets).length).toBeGreaterThan(0);
    for (const [id, asset] of Object.entries(plan.assets)) {
      expect(asset.assetId).toBe(id);
      expect(validateAssetPath(asset.path, asset.kind).ok).toBe(true);
    }

    expect(plan.draftTitle).toContain("· Milkfish");
    expect(/[\\/:*?"<>|]/.test(plan.draftTitle)).toBe(false);
    expect(plan.safetyBoundaries).toEqual([...SAFETY_BOUNDARY_DESCRIPTIONS]);
    expect(plan.audit).toEqual({ compilerVersion: COMPILER_VERSION, shots: 3, captions: (factory().captions ?? []).length });
  });

  it("finance-insurance and ai-media share the pipeline shape and differ only in data", () => {
    const finance = compileStoryboard(financeInsuranceStoryboard(), { skipPathExistenceCheck: true });
    const media = compileStoryboard(aiMediaReviewStoryboard(), { skipPathExistenceCheck: true });
    const phases = (p: CuaActionPlan) => [...new Set(p.actions.map((a) => a.phase))];
    expect(phases(finance)).toEqual([...CUA_PHASE_ORDER]);
    expect(phases(media)).toEqual([...CUA_PHASE_ORDER]);
    expect(Object.keys(finance.phaseCounts)).toEqual(Object.keys(media.phaseCounts));
    const types = (p: CuaActionPlan) => p.actions.map((a) => a.type);
    expect(types(finance).filter((t) => t === "import_assets")).toHaveLength(5); // main + audio + 3 overlays
    expect(types(media).filter((t) => t === "import_assets")).toHaveLength(4); // main + 3 overlays
    expect(types(media)).not.toContain("hotkey");
    // domain is documentation-only metadata
    expect(finance.domain).toBe("finance-insurance");
    expect(media.domain).toBe("ai-media");
  });

  it("places overlay clips on their rows with deterministic even-split timings and allows shared rows", () => {
    const plan = compileStoryboard(aiMediaReviewStoryboard(), { skipPathExistenceCheck: true });
    const drags = plan.actions.filter((a) => a.phase === "place_overlay_clip" && a.type === "drag_to_track");
    expect(drags.map((d) => [d.params.shotId, d.params.trackIndex, d.params.startMs, d.params.endMs])).toEqual([
      ["hook-title", 1, 0, 15000],
      ["bar-compare", 1, 15000, 30000],
      ["quote-verdict", 2, 30000, 45000],
    ]);
    expect(drags[0]!.target?.name).toBe("画中画 1");
    expect(drags[2]!.target?.name).toBe("画中画 2");
    // two non-overlapping shots share overlay row 1 — that is legal
    expect(drags.filter((d) => d.params.trackIndex === 1)).toHaveLength(2);
  });

  it("honours explicit shot startMs/endMs and validates their bounds", () => {
    const base = financeInsuranceStoryboard();
    const explicit: JianyingStoryboardSpecInput = {
      ...base,
      shots: base.shots.map((s, i) => ({ ...s, startMs: [0, 20000, 40000][i], endMs: [20000, 40000, 60000][i] })),
    };
    const plan = compileStoryboard(explicit, { skipPathExistenceCheck: true });
    expect(plan.actions.filter((a) => a.type === "drag_to_track" && a.phase === "place_overlay_clip").map((a) => [a.params.startMs, a.params.endMs])).toEqual([
      [0, 20000],
      [20000, 40000],
      [40000, 60000],
    ]);
    const zeroLength = { ...explicit, shots: explicit.shots.map((s, i) => (i === 0 ? { ...s, startMs: 5000, endMs: 5000 } : s)) };
    expect(() => compileStoryboard(zeroLength, { skipPathExistenceCheck: true })).toThrow();
    const outOfRange = { ...explicit, shots: explicit.shots.map((s, i) => (i === 0 ? { ...s, startMs: 70000, endMs: 80000 } : s)) };
    expect(() => compileStoryboard(outOfRange, { skipPathExistenceCheck: true })).toThrow();
  });

  it("rejects overlapping shots on one overlay row but accepts them on separate rows", () => {
    const base = financeInsuranceStoryboard();
    const sameRow: JianyingStoryboardSpecInput = {
      ...base,
      shots: base.shots.map((s, i) => ({
        ...s,
        overlayTrackIndex: 1,
        startMs: [0, 10000, 40000][i],
        endMs: [30000, 50000, 60000][i],
      })),
    };
    expect(() => compileStoryboard(sameRow, { skipPathExistenceCheck: true })).toThrow(/overlapping shots/);
    const distinctRows: JianyingStoryboardSpecInput = {
      ...sameRow,
      shots: sameRow.shots.map((s, i) => ({ ...s, overlayTrackIndex: i + 1 })),
    };
    expect(compileStoryboard(distinctRows, { skipPathExistenceCheck: true }).actions).toHaveLength(40);
  });

  it("resolveShotTimings splits evenly and honours partial explicit values", () => {
    const shots = [{ shotId: "a" }, { shotId: "b" }, { shotId: "c" }];
    expect(resolveShotTimings(shots, 45000)).toEqual(
      new Map([
        ["a", { startMs: 0, endMs: 15000 }],
        ["b", { startMs: 15000, endMs: 30000 }],
        ["c", { startMs: 30000, endMs: 45000 }],
      ]),
    );
    expect(resolveShotTimings([{ shotId: "a", startMs: 1000 }], 5000).get("a")).toEqual({ startMs: 1000, endMs: 5000 });
    expect(resolveShotTimings([{ shotId: "a", startMs: 1000, endMs: 2000 }], 5000).get("a")).toEqual({ startMs: 1000, endMs: 2000 });
    expect(resolveShotTimings([], 1000).size).toBe(0);
    expect(resolveShotTimings([{ shotId: "a", startMs: 0 }, { shotId: "b", endMs: 3000 }], 4000).get("b")).toEqual({ startMs: 2000, endMs: 3000 });
  });

  it("assertNoOverlayTrackCollisions allows sequential sharing and refuses overlap", () => {
    const sequential = new Map([
      ["a", { startMs: 0, endMs: 10 }],
      ["b", { startMs: 10, endMs: 20 }],
    ]);
    expect(() => assertNoOverlayTrackCollisions([{ shotId: "a" }, { shotId: "b" }], sequential)).not.toThrow();
    expect(() =>
      assertNoOverlayTrackCollisions(
        [{ shotId: "a", overlayTrackIndex: 2 }, { shotId: "b", overlayTrackIndex: 2 }],
        new Map([
          ["a", { startMs: 0, endMs: 15 }],
          ["b", { startMs: 10, endMs: 20 }],
        ]),
      ),
    ).toThrow(/overlay track 2 has overlapping shots/);
  });

  it("generates native speech recognition only for source=native and manual captions otherwise", () => {
    const native = compileStoryboard(financeInsuranceStoryboard(), { skipPathExistenceCheck: true });
    expect(native.actions.some((a) => a.type === "click_control" && a.target?.name === "识别字幕")).toBe(true);
    expect(native.actions.filter((a) => a.type === "type_text" && a.phase === "generate_captions").map((a) => a.params.text)).toEqual([
      "买保险之前，先看懂这三条",
      "第一，等待期有多长",
      "第二，免责条款写清楚",
    ]);

    const manualSpec: JianyingStoryboardSpecInput = {
      ...financeInsuranceStoryboard(),
      captionStyle: { styleId: "manual", position: "top", source: "manual" },
    };
    const manual = compileStoryboard(manualSpec, { skipPathExistenceCheck: true });
    expect(manual.actions.some((a) => a.type === "click_control" && a.target?.name === "识别字幕")).toBe(false);
    expect(manual.actions.some((a) => a.target?.name === "文本")).toBe(false);
    expect(manual.actions.filter((a) => a.type === "type_text" && a.phase === "generate_captions")).toHaveLength(3);
    const expected = native.actions.filter((a) => !(a.phase === "generate_captions" && a.type !== "type_text")).length;
    expect(manual.actions).toHaveLength(expected);
  });

  it("fails schema validation on bad ids, duplicates, caption overflow, unknown keys and bad styles", () => {
    const base = financeInsuranceStoryboard();
    const badCases: Array<[string, unknown]> = [
      ["non-kebab id", { ...base, id: "Finance_Insurance" }],
      ["duplicate shotId", { ...base, shots: [...base.shots.slice(0, 2), { ...base.shots[1]! }] }],
      ["caption past duration", { ...base, captions: [{ id: "x", text: "t", startMs: 59000, endMs: 61000 }] }],
      ["caption end <= start", { ...base, captions: [{ id: "x", text: "t", startMs: 500, endMs: 500 }] }],
      ["unknown top-level key", { ...base, extra: true }],
      ["unknown shot key", { ...base, shots: [{ ...base.shots[0]!, bogus: 1 }] }],
      ["bad color", { ...base, captionStyle: { ...base.captionStyle!, color: "white" } }],
      ["fontSize out of range", { ...base, captionStyle: { ...base.captionStyle!, fontSize: 4 } }],
      ["empty shots", { ...base, shots: [] }],
      ["bad aspect ratio", { ...base, aspectRatio: "4:3" }],
      ["zero duration", { ...base, durationMs: 0 }],
      ["unknown domain", { ...base, domain: "crypto" }],
    ];
    for (const [label, value] of badCases) {
      expect(() => compileStoryboard(value, { skipPathExistenceCheck: true }), label).toThrow();
    }
  });

  it("enforces maxSteps, path existence and workspaceRoot containment", () => {
    expect(() => compileStoryboard(financeInsuranceStoryboard(), { skipPathExistenceCheck: true, maxSteps: 10 })).toThrow(/exceeds maxSteps/);
    expect(() => compileStoryboard(financeInsuranceStoryboard())).toThrow(/does not exist on disk/);

    const { spec, root } = materializeFixture(financeInsuranceStoryboard());
    const other = mkdtempSync(join(tmpdir(), "milkfish-root-"));
    try {
      expect(() => compileStoryboard(spec, { workspaceRoot: other })).toThrow(/escapes workspaceRoot/);
      expect(() => compileStoryboard(spec, { workspaceRoot: join(root, "nested-root") })).toThrow(/escapes workspaceRoot/);
      expect(compileStoryboard(spec, { workspaceRoot: root }).actions).toHaveLength(40);
    } finally {
      rmSync(root, { recursive: true, force: true });
      rmSync(other, { recursive: true, force: true });
    }
  });

  it("rejects unsafe paths embedded in the storyboard", () => {
    const base = financeInsuranceStoryboard();
    expect(() => compileStoryboard({ ...base, mainVideoPath: "assets/clip.mp4" }, { skipPathExistenceCheck: true })).toThrow(/Invalid mainVideoPath/);
    expect(() => compileStoryboard({ ...base, mainAudioPath: "C:/a/b.mp4" }, { skipPathExistenceCheck: true })).toThrow(/Invalid mainAudioPath/);
    expect(() =>
      compileStoryboard({ ...base, shots: [{ ...base.shots[0]!, overlayClipPath: "C:/evil;rm/a.mov" }] }, { skipPathExistenceCheck: true }),
    ).toThrow(/overlayClipPath/);
  });

  it("phaseOrderIsCanonical detects out-of-order phases", () => {
    const plan = financePlan();
    expect(phaseOrderIsCanonical(plan)).toBe(true);
    const reordered = [...plan.actions];
    [reordered[0], reordered[reordered.length - 1]] = [reordered[reordered.length - 1]!, reordered[0]!];
    expect(phaseOrderIsCanonical({ ...plan, actions: reordered })).toBe(false);
  });

  it("draftTitleFor and msToFrame are pure deterministic helpers", () => {
    const spec = financeInsuranceStoryboard();
    expect(draftTitleFor(asSpec(spec))).toBe("保险口播：保单核心条款 3 分钟讲清 · Milkfish");
    expect(draftTitleFor(asSpec({ ...spec, saveAsTitle: "My:Plan?" }), "2026-01-01")).toBe("My Plan · Milkfish-2026-01-01");
    expect(draftTitleFor(asSpec({ ...spec, title: "x".repeat(200) }))).toHaveLength("x".repeat(96).length + " · Milkfish".length);
    expect(msToFrame(1000, 30)).toBe(30);
    expect(msToFrame(333, 30)).toBe(10);
    expect(msToFrame(0, 60)).toBe(0);
  });
});

/* ----------------------------------------------------------------------------- */
/* 4. Safety red lines                                                           */
/* ----------------------------------------------------------------------------- */

describe("safety boundaries", () => {
  const template = financePlan().actions[1]!;
  const withAction = (patch: Partial<CuaAction>): CuaAction => ({ ...template, ...patch });

  it("default policy keeps every red line enabled and any relaxed flag is refused", () => {
    expect(defaultSafetyPolicy()).toEqual({
      forbidPaidExport: true,
      forbidDeleteExistingDraft: true,
      forbidDestructiveShortcuts: true,
      allowOutsideWindow: false,
      denyPatterns: [],
      readonlyPhase: false,
    });
    for (const patch of [{ forbidPaidExport: false }, { forbidDeleteExistingDraft: false }, { forbidDestructiveShortcuts: false }, { allowOutsideWindow: true }]) {
      const policy = { ...defaultSafetyPolicy(), ...patch } as unknown as CuaAction["safety"];
      expect(evaluateActionSafety(withAction({}), policy), JSON.stringify(patch)).toMatchObject({ ok: false, code: "SAFETY_VIOLATION" });
    }
  });

  it("every compiled action passes the gate", () => {
    expect(EXPORT_OR_PAY_PATTERNS.length).toBeGreaterThanOrEqual(10);
    expect(DELETE_PATTERNS.length).toBeGreaterThanOrEqual(5);
    const plan = financePlan();
    expect(plan.actions.length).toBeGreaterThan(30);
    for (const action of plan.actions) {
      expect(evaluateActionSafety(action)).toEqual({ ok: true });
      expect(() => assertActionSafety(action)).not.toThrow();
    }
  });

  it("refuses paid / export / upgrade surfaces in title, description, target name and string params", () => {
    const probes = ["导出", "付费", "会员", "购买", "充值", "升级", "解锁", "去水印", "开通", "Export", "Upgrade", "Pay Now", "purchase", "subscribe", "Pro Unlock", "Buy Now"];
    for (const probe of probes) {
      expect(evaluateActionSafety(withAction({ title: probe })), `title:${probe}`).toMatchObject({ ok: false, code: "SAFETY_VIOLATION" });
      expect(evaluateActionSafety(withAction({ params: { label: probe } })), `param:${probe}`).toMatchObject({ ok: false, code: "SAFETY_VIOLATION" });
      expect(evaluateActionSafety(withAction({ target: { kind: "accessibility", name: probe } })), `target:${probe}`).toMatchObject({ ok: false, code: "SAFETY_VIOLATION" });
    }
    expect(() => assertActionSafety(withAction({ description: "点击导出按钮" }))).toThrow(SafetyViolationError);
  });

  it("refuses draft deletion surfaces", () => {
    for (const probe of ["删除", "删掉", "清空", "移除草稿", "Delete draft", "Remove Draft", "Clear all", "Discard draft"]) {
      expect(evaluateActionSafety(withAction({ title: probe })), probe).toMatchObject({ ok: false, code: "SAFETY_VIOLATION" });
    }
  });

  it("honours custom denyPatterns and reports invalid regexes", () => {
    const policy = defaultSafetyPolicy({ denyPatterns: ["badword"] });
    expect(evaluateActionSafety(withAction({ title: "a badword here" }), policy)).toMatchObject({ ok: false, reason: expect.stringContaining("deny pattern") });
    expect(evaluateActionSafety(withAction({}), policy)).toEqual({ ok: true });
    expect(evaluateActionSafety(withAction({}), defaultSafetyPolicy({ denyPatterns: ["("] }))).toMatchObject({
      ok: false,
      reason: expect.stringContaining("invalid deny pattern"),
    });
  });

  it("refuses destructive shortcuts and modified delete/backspace", () => {
    for (const combo of DESTRUCTIVE_SHORTCUTS) {
      expect(evaluateActionSafety(withAction({ type: "hotkey", params: { keys: combo } })), combo).toMatchObject({ ok: false, code: "SAFETY_VIOLATION" });
    }
    expect(DESTRUCTIVE_SHORTCUTS).toContain("ctrl+shift+delete");
    expect(evaluateActionSafety(withAction({ type: "hotkey", params: { keys: "Ctrl+Z" } })).ok).toBe(true);
    expect(evaluateActionSafety(withAction({ type: "hotkey", params: { keys: "ctrl+delete" } })).ok).toBe(false);
    expect(evaluateActionSafety(withAction({ type: "press_key", params: { key: "ctrl+backspace" } })).ok).toBe(false);
    expect(evaluateActionSafety(withAction({ type: "press_key", params: { key: "enter" } })).ok).toBe(true);
    expect(evaluateActionSafety(withAction({ type: "press_key", params: { key: "delete" } })).ok).toBe(true); // bare delete, no modifier
    expect(evaluateActionSafety(withAction({ type: "hotkey", params: {} })).ok).toBe(false); // keyboard action without keys
  });

  it("refuses coordinate gestures without coordinates or outside window scope", () => {
    const rect = { x: 0, y: 0.8, width: 1, height: 0.2 };
    expect(evaluateActionSafety(withAction({ target: { kind: "coordinate", rect }, params: { scope: "desktop" } }))).toMatchObject({
      ok: false,
      reason: expect.stringContaining("scope='desktop'"),
    });
    expect(evaluateActionSafety(withAction({ target: { kind: "coordinate" }, params: {} }))).toMatchObject({
      ok: false,
      reason: expect.stringContaining("without coordinates"),
    });
    expect(evaluateActionSafety(withAction({ target: { kind: "coordinate", rect }, params: { scope: "window" } })).ok).toBe(true);
  });

  it("DryRunDriver independently refuses unsafe actions", async () => {
    const driver = new DryRunDriver();
    await expect(driver.execute(withAction({ title: "导出" }), { runId: "r", timeoutMs: 1000 })).rejects.toMatchObject({ code: "SAFETY_VIOLATION" });
    await expect(driver.execute(withAction({ type: "hotkey", params: { keys: "ctrl+delete" } }), { runId: "r", timeoutMs: 1000 })).rejects.toMatchObject({
      code: "SAFETY_VIOLATION",
    });
    expect(driver.log).toHaveLength(0);
  });
});

/* ----------------------------------------------------------------------------- */
/* 5. Dry-run rehearsal for both samples                                         */
/* ----------------------------------------------------------------------------- */

describe("dry-run rehearsal of both sample storyboards", () => {
  it.each(FIXTURES)("%s: every action executes, evidence is produced and the final state is complete", async (_label, factory, expectedActions) => {
    const { spec, root } = materializeFixture(factory());
    try {
      const plan = compileStoryboard(spec, { workspaceRoot: root });
      const driver = new DryRunDriver();
      const store = new MemoryCheckpointStore();
      const seen: string[] = [];
      const report = await runPlan(plan, driver, { runId: "dry-1", store, timeoutMs: 5000, onStep: (s) => seen.push(s.status) });

      expect(report.ok).toBe(true);
      expect(report.driver).toBe("dry-run");
      expect(report.completedActions).toBe(expectedActions);
      expect(report.totalActions).toBe(expectedActions);
      expect(report.steps).toHaveLength(expectedActions);
      expect(report.steps.every((s) => s.status === "simulated")).toBe(true);
      expect(report.steps.every((s) => s.postconditionsChecked.length >= 0 && s.preconditionsChecked.length >= 0)).toBe(true);
      expect(() => RunReportSchema.parse(report)).not.toThrow();
      expect(seen).toHaveLength(expectedActions);
      expect(driver.log).toHaveLength(expectedActions);
      expect(driver.executed.size).toBe(expectedActions);

      const snapshot = driver.snapshot();
      expect(snapshot.focused).toBe(true);
      expect(snapshot.foregrounded).toBe(true);
      expect(snapshot.draftCreated).toBe(true);
      expect(snapshot.saved).toBe(true);
      expect(snapshot.draftTitle).toBe(plan.draftTitle);
      expect(snapshot.imported).toEqual(expect.arrayContaining(Object.keys(plan.assets)));
      expect(snapshot.clips.find((c) => c.assetId === "main-video")).toEqual({ assetId: "main-video", track: "main", startMs: 0, endMs: plan.durationMs });
      expect(snapshot.clips.filter((c) => c.track.startsWith("overlay-"))).toHaveLength(3);
      expect(snapshot.animations).toHaveLength(3);
      expect(snapshot.captions.filter((c) => c.id !== "auto")).toHaveLength((spec.captions ?? []).length);
      expect([...store.checkpoints.keys()]).toEqual([`${plan.storyboardId}::dry-1`]);
      expect(store.checkpoints.get(`${plan.storyboardId}::dry-1`)?.completedActionIds).toHaveLength(expectedActions);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("finance sample lands the storyboard caption copy with exact timings", async () => {
    const plan = compileStoryboard(financeInsuranceStoryboard(), { skipPathExistenceCheck: true });
    const driver = new DryRunDriver();
    await runPlan(plan, driver, { runId: "dry-finance", timeoutMs: 5000 });
    expect(driver.snapshot().captions).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: "c1", text: "买保险之前，先看懂这三条", startMs: 600, endMs: 3200 }),
        expect.objectContaining({ id: "c3", text: "第二，免责条款写清楚", startMs: 6800, endMs: 9600 }),
      ]),
    );
  });

  it("ai-media sample has no main audio, uses an exit animation and center captions", async () => {
    const plan = compileStoryboard(aiMediaReviewStoryboard(), { skipPathExistenceCheck: true });
    expect(plan.assets["main-audio"]).toBeUndefined();
    const driver = new DryRunDriver();
    await runPlan(plan, driver, { runId: "dry-ai", timeoutMs: 5000 });
    const snapshot = driver.snapshot();
    expect(snapshot.animations).toContainEqual({ subject: "quote-verdict", kind: "exit", presetId: "quote-spotlight-card" });
    expect(snapshot.captions.filter((c) => /^a\d$/.test(c.id))).toHaveLength(2);
    expect(snapshot.draftTitle).toContain("AI 自媒体测评");
  });

  it("two identical runs on fresh drivers produce the same report (modulo timings)", async () => {
    const plan = compileStoryboard(financeInsuranceStoryboard(), { skipPathExistenceCheck: true });
    const clock = () => 1700000000000;
    const first = await runPlan(plan, new DryRunDriver(), { runId: "same", timeoutMs: 5000, clock });
    const second = await runPlan(plan, new DryRunDriver(), { runId: "same", timeoutMs: 5000, clock });
    expect(stripTimings(second)).toEqual(stripTimings(first));
  });
});

/* ----------------------------------------------------------------------------- */
/* 6. Retry, failure semantics, circuit breaker                                  */
/* ----------------------------------------------------------------------------- */

describe("runner retry & failure semantics", () => {
  it("retries a transient failure once on a read-only step and records both attempts", async () => {
    const plan = compileStoryboard(financeInsuranceStoryboard(), { skipPathExistenceCheck: true });
    // Read-only wait_for step retries safely on TIMEOUT.
    const driver = new DryRunDriver({ failOnce: { "create_draft:03": 1 } });
    const report = await runPlan(plan, driver, { runId: "retry", timeoutMs: 5000 });
    expect(report.ok).toBe(true);
    expect(report.completedActions).toBe(plan.actions.length);
    const steps = report.steps.filter((s) => s.actionId === "create_draft:03");
    expect(steps.map((s) => s.status)).toEqual(["failed", "simulated"]);
    expect(steps[0]!.error).toMatchObject({ code: "TIMEOUT", retryable: true });
    expect(steps[1]!.attempt).toBe(2);
  });

  it("injectTransientFailure affects the next attempt only (pre-write FOCUS_LOST retry)", async () => {
    const plan = oneActionPlan({ type: "create_draft", retry: { maxAttempts: 2, backoffMs: 0, retryOn: ["FOCUS_LOST"] } });
    const driver = new DryRunDriver();
    driver.injectTransientFailure("create_draft:00", "FOCUS_LOST");
    const report = await runPlan(plan, driver, { runId: "inj", timeoutMs: 2000 });
    expect(report.ok).toBe(true);
    expect(report.steps.map((s) => s.status)).toEqual(["failed", "simulated"]);
  });

  it("fails fast with RunnerError and persists a resumable checkpoint", async () => {
    const plan = compileStoryboard(aiMediaReviewStoryboard(), { skipPathExistenceCheck: true });
    const store = new MemoryCheckpointStore();
    const driver = new DryRunDriver({ failOnce: { "place_overlay_clip:01": 5 } });
    let caught: unknown;
    try {
      await runPlan(plan, driver, { runId: "resume-me", timeoutMs: 5000, store });
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(RunnerError);
    const failure = caught as RunnerError;
    expect(failure.code).toBe("TIMEOUT");
    expect(failure.actionId).toBe("place_overlay_clip:01");
    expect(failure.report.ok).toBe(false);
    expect(failure.report.failedActionId).toBe("place_overlay_clip:01");
    const expectedCompleted = plan.actions.findIndex((a) => a.id === "place_overlay_clip:01");
    expect(failure.report.completedActions).toBe(expectedCompleted);
    expect(store.checkpoints.get(`${plan.storyboardId}::resume-me`)?.completedActionIds).toEqual(plan.actions.slice(0, expectedCompleted).map((a) => a.id));
  });

  it("reports PRECONDITION_FAILED when state is not ready", async () => {
    const plan = oneActionPlan({ preconditions: [{ check: "asset_on_track", subject: "main-video", description: "main video must already be placed" }] });
    await expect(runPlan(plan, new DryRunDriver(), { runId: "pre", timeoutMs: 1000 })).rejects.toMatchObject({ code: "PRECONDITION_FAILED" });
  });

  it("reports POSTCONDITION_FAILED when the action produced no evidence", async () => {
    const plan = oneActionPlan({
      id: "save_draft:00",
      phase: "save_draft",
      type: "verify_timeline",
      params: { draftTitle: "x" },
      postconditions: [{ check: "draft_saved", subject: "x", description: "must be saved" }],
    });
    await expect(runPlan(plan, new DryRunDriver(), { runId: "post", timeoutMs: 1000 })).rejects.toMatchObject({ code: "POSTCONDITION_FAILED" });
  });

  it("blocks a tampered unsafe action before the driver is called", async () => {
    const plan = oneActionPlan({ title: "点击导出", retry: { maxAttempts: 2, backoffMs: 0, retryOn: ["TIMEOUT"] } });
    const driver = new DryRunDriver();
    let caught: RunnerError | undefined;
    try {
      await runPlan(plan, driver, { runId: "tamper", timeoutMs: 1000 });
    } catch (error) {
      caught = error as RunnerError;
    }
    expect(caught).toBeInstanceOf(RunnerError);
    expect(caught!.code).toBe("SAFETY_VIOLATION");
    expect(caught!.report.steps[0]!.status).toBe("blocked");
    expect(driver.log).toHaveLength(0);
  });

  it("stops at the first permanent failure by default", async () => {
    const plan = headPlan(3);
    const driver = new DryRunDriver({ failOnce: { "create_draft:00": 1 } });
    let caught: RunnerError | undefined;
    try {
      await runPlan(plan, driver, { runId: "stop", timeoutMs: 1000 });
    } catch (error) {
      caught = error as RunnerError;
    }
    expect(caught?.code).toBe("TIMEOUT");
    // the launch action completed, then create_draft:00 failed permanently: the run stops there
    expect(caught?.report.completedActions).toBe(1);
    expect(caught?.report.steps.map((s) => s.status)).toEqual(["simulated", "failed"]);
    expect(caught?.report.failedActionId).toBe("create_draft:00");
    expect(driver.log).toHaveLength(1);
  });

  it("continues after failures when maxConsecutiveFailures allows it", async () => {
    const plan = headPlan(3);
    const driver = new DryRunDriver({ failOnce: { "create_draft:00": 1 } });
    let caught: RunnerError | undefined;
    try {
      await runPlan(plan, driver, { runId: "continue", timeoutMs: 1000, maxConsecutiveFailures: 2 });
    } catch (error) {
      caught = error as RunnerError;
    }
    expect(caught?.report.completedActions).toBe(2);
    expect(caught?.report.steps.map((s) => s.status)).toEqual(["simulated", "failed", "simulated"]);
    expect(driver.log).toHaveLength(2);
  });

  it("opens the circuit when maxRunMs is exhausted", async () => {
    let now = 0;
    const clock = () => (now += 1000);
    await expect(runPlan(oneActionPlan(), new DryRunDriver(), { runId: "circuit", timeoutMs: 500, maxRunMs: 100, clock })).rejects.toMatchObject({
      code: "CIRCUIT_OPEN",
    });
  });

  it("rejects an invalid plan before touching the driver", async () => {
    const invalid = { ...financePlan(), actions: [] } as unknown as CuaActionPlan;
    const driver = new DryRunDriver();
    await expect(runPlan(invalid, driver, { runId: "invalid", timeoutMs: 1000 })).rejects.toThrow();
    expect(driver.log).toHaveLength(0);
  });
});

/* ----------------------------------------------------------------------------- */
/* 7. Resume / checkpointing                                                     */
/* ----------------------------------------------------------------------------- */

describe("resume from checkpoint", () => {
  it("skips completed actions, runs only the remainder and reports resumedFrom", async () => {
    const plan = compileStoryboard(financeInsuranceStoryboard(), { skipPathExistenceCheck: true });
    const cut = 12;
    const store = new MemoryCheckpointStore();
    const driver = new DryRunDriver();

    // First run: a prefix of the plan completes and is checkpointed.
    const partial = { ...plan, actions: plan.actions.slice(0, cut) };
    const first = await runPlan(partial, driver, { runId: "ckpt", store, timeoutMs: 5000 });
    expect(first.ok).toBe(true);
    expect(store.checkpoints.get(`${plan.storyboardId}::ckpt`)?.completedActionIds).toEqual(plan.actions.slice(0, cut).map((a) => a.id));

    // Second run: same runId resumes with the desktop state still in place (same driver).
    const executedBefore = driver.log.length;
    const resumed = await runPlan(plan, driver, { runId: "ckpt", store, timeoutMs: 5000 });
    expect(resumed.ok).toBe(true);
    expect(resumed.resumedFrom).toBe(plan.actions[cut]!.id);
    expect(resumed.completedActions).toBe(plan.actions.length);
    expect(resumed.steps).toHaveLength(plan.actions.length);
    expect(resumed.steps.filter((s) => s.status === "skipped")).toHaveLength(cut);
    expect(resumed.steps.find((s) => s.status === "skipped")?.detail).toMatchObject({ resumed: true });
    expect(driver.log.length - executedBefore).toBe(plan.actions.length - cut);
    expect(driver.log[executedBefore]!.actionId).toBe(plan.actions[cut]!.id);
  });

  it("replays a fully checkpointed run as skipped on the SAME verified driver session without re-executing", async () => {
    const plan = compileStoryboard(aiMediaReviewStoryboard(), { skipPathExistenceCheck: true });
    const store = new MemoryCheckpointStore();
    const driver = new DryRunDriver();
    const first = await runPlan(plan, driver, { runId: "done", store, timeoutMs: 5000 });
    expect(first.ok).toBe(true);
    const callsAfterFirst = driver.log.length;

    const replay = await runPlan(plan, driver, { runId: "done", store, timeoutMs: 5000 });
    expect(replay.ok).toBe(true);
    expect(replay.resumedFrom).toBeUndefined();
    expect(replay.steps.every((s) => s.status === "skipped")).toBe(true);
    expect(driver.log).toHaveLength(callsAfterFirst);
  });

  it("resumes exactly at the action that failed, without redoing the completed prefix", async () => {
    const plan = compileStoryboard(financeInsuranceStoryboard(), { skipPathExistenceCheck: true });
    const store = new MemoryCheckpointStore();
    const driver = new DryRunDriver();
    const targetId = "place_overlay_clip:01";
    const failIndex = plan.actions.findIndex((a) => a.id === targetId);
    // Disable retries for the injected failure so the first run stops there.
    const flakyPlan: CuaActionPlan = {
      ...plan,
      actions: plan.actions.map((a) => (a.id === targetId ? { ...a, retry: { maxAttempts: 1, backoffMs: 0, retryOn: [] } } : a)),
    };
    driver.injectTransientFailure(targetId);
    let threw = false;
    try {
      await runPlan(flakyPlan, driver, { runId: "flaky", store, timeoutMs: 5000 });
    } catch {
      threw = true;
    }
    expect(threw).toBe(true);
    expect(store.checkpoints.get(`${plan.storyboardId}::flaky`)?.completedActionIds).toEqual(plan.actions.slice(0, failIndex).map((a) => a.id));

    const executedBefore = driver.log.length;
    const resumed = await runPlan(plan, driver, { runId: "flaky", store, timeoutMs: 5000 });
    expect(resumed.ok).toBe(true);
    expect(resumed.resumedFrom).toBe(targetId);
    expect(driver.log[executedBefore]!.actionId).toBe(targetId);
    expect(driver.log.length - executedBefore).toBe(plan.actions.length - failIndex);
  });

  it("different runIds never share checkpoints", async () => {
    const plan = compileStoryboard(aiMediaReviewStoryboard(), { skipPathExistenceCheck: true });
    const store = new MemoryCheckpointStore();
    await runPlan(plan, new DryRunDriver(), { runId: "A", store, timeoutMs: 5000 });
    const driverB = new DryRunDriver();
    const runB = await runPlan(plan, driverB, { runId: "B", store, timeoutMs: 5000 });
    expect(runB.resumedFrom).toBeUndefined();
    expect(driverB.log).toHaveLength(plan.actions.length);
  });
});

/* ----------------------------------------------------------------------------- */
/* 8. DryRunDriver edge branches + runner timeout circuit                        */
/* ----------------------------------------------------------------------------- */

describe("DryRunDriver state-machine edges", () => {
  const template: CuaAction = financePlan().actions.find((a) => a.type === "drag_to_track")!;

  it("refuses a second draft creation while one is open", async () => {
    const driver = new DryRunDriver();
    await driver.execute({ ...template, type: "create_draft", phase: "create_draft", params: { draftTitle: "a" } }, { runId: "r", timeoutMs: 1000 });
    await expect(driver.execute({ ...template, type: "create_draft", phase: "create_draft", params: { draftTitle: "b" } }, { runId: "r", timeoutMs: 1000 })).rejects.toMatchObject({
      code: "DRIVER_ERROR",
    });
  });

  it("refuses to place or trim a clip that was never imported", async () => {
    const driver = new DryRunDriver();
    await expect(driver.execute({ ...template, type: "drag_to_track", params: { assetId: "ghost", track: "main", startMs: 0, endMs: 10 } }, { runId: "r", timeoutMs: 1000 })).rejects.toMatchObject({
      code: "PRECONDITION_FAILED",
    });
    await expect(driver.execute({ ...template, type: "set_duration", params: { assetId: "ghost" } }, { runId: "r", timeoutMs: 1000 })).rejects.toMatchObject({
      code: "PRECONDITION_FAILED",
    });
  });

  it("records keyboard actions and read-only primitives without changing the timeline", async () => {
    const driver = new DryRunDriver();
    await driver.execute({ ...template, type: "hotkey", params: { keys: "ctrl+z" } }, { runId: "r", timeoutMs: 1000 });
    await driver.execute({ ...template, type: "press_key", params: { key: "space" } }, { runId: "r", timeoutMs: 1000 });
    await driver.execute({ ...template, type: "wait_for", params: { text: "媒体", timeoutMs: 10 } }, { runId: "r", timeoutMs: 1000 });
    await driver.execute({ ...template, type: "screenshot", params: {} }, { runId: "r", timeoutMs: 1000 });
    await driver.execute({ ...template, type: "verify_timeline", params: {} }, { runId: "r", timeoutMs: 1000 });
    expect(driver.log.map((l) => l.type)).toEqual(["hotkey", "press_key", "wait_for", "screenshot", "verify_timeline"]);
    const snapshot = driver.snapshot();
    expect(snapshot.clips).toHaveLength(0);
    expect(snapshot.saved).toBe(false);
    expect(snapshot.focused).toBe(false);
    expect(snapshot.foregrounded).toBe(false);
  });

  it("rejects unsupported primitives loudly", async () => {
    const driver = new DryRunDriver();
    await expect(driver.execute({ ...template, type: "not_a_primitive" as never }, { runId: "r", timeoutMs: 1000 })).rejects.toMatchObject({ code: "DRIVER_ERROR" });
    expect(driver.log).toHaveLength(0);
  });

  it("observe handles subject-less assertions against an empty state", async () => {
    const driver = new DryRunDriver();
    expect(await driver.observe({ check: "asset_imported", description: "d" })).toBe(false);
    expect(await driver.observe({ check: "asset_on_track", description: "d" })).toBe(false);
    expect(await driver.observe({ check: "clip_selected", description: "d" })).toBe(false);
    expect(await driver.observe({ check: "clip_duration_set", description: "d" })).toBe(false);
    expect(await driver.observe({ check: "animation_applied", description: "d" })).toBe(false);
    expect(await driver.observe({ check: "timeline_matches", description: "d" })).toBe(false);
    expect(await driver.observe({ check: "draft_created", description: "d" })).toBe(false);
  });

  it("runs a custom driver end-to-end and marks steps completed (not simulated)", async () => {
    const plan = oneActionPlan({ type: "create_draft", params: { draftTitle: "x" } });
    const inner = new DryRunDriver();
    const driver = {
      name: "fake-live",
      execute: (action: CuaAction, context: { runId: string; timeoutMs: number }) => inner.execute(action, context),
      observe: (assertion: Parameters<DryRunDriver["observe"]>[0]) => inner.observe(assertion),
    };
    const report = await runPlan(plan, driver, { runId: "custom", timeoutMs: 1000 });
    expect(report.ok).toBe(true);
    expect(report.driver).toBe("fake-live");
    expect(report.steps.map((s) => s.status)).toEqual(["completed"]);
  });

  it("times out a hung driver through the per-action circuit", async () => {
    const plan = oneActionPlan({ type: "create_draft", params: { draftTitle: "x" } });
    const driver = {
      name: "hung",
      execute: () => new Promise<void>(() => undefined),
      observe: async () => true,
    };
    await expect(runPlan(plan, driver, { runId: "hung", timeoutMs: 30 })).rejects.toMatchObject({ code: "TIMEOUT" });
  });
});

/* ----------------------------------------------------------------------------- */
/* 9. OrcaComputerDriver transport (injected invoker — no real processes)        */
/* ----------------------------------------------------------------------------- */

describe("OrcaComputerDriver with an injected invoker", () => {
  const template: CuaAction = financePlan().actions.find((a) => a.type === "click_control")!;

  it("builds canonical argv and exposes transport metadata", () => {
    const { invoker } = recordingInvoker();
    const driver = new OrcaComputerDriver({ invoker, windowId: "42", orcaCommand: "orca" });
    expect(driver.buildOrcaArgs("click", ["--app", "JianyingPro", "--element-index", "3"])).toEqual([
      "computer",
      "click",
      "--app",
      "JianyingPro",
      "--element-index",
      "3",
      "--json",
    ]);
    expect(driver.name).toBe("orca-computer");
    expect(new OrcaComputerDriver({ invoker, transport: "cua-driver" }).name).toBe("cua-driver");
    expect(cuaDriverStateArgs("JianyingPro")).toEqual([
      "get_window_state",
      JSON.stringify({ app: "JianyingPro", max_elements: 120, include_screenshot: false }),
    ]);
  });

  it("getAppState calls get-app-state with app/window scope and parses the tree", async () => {
    const { calls, invoker } = recordingInvoker();
    const driver = new OrcaComputerDriver({ invoker, windowId: "42" });
    const envelope = await driver.getAppState();
    expect(calls).toHaveLength(1);
    expect(calls[0]!.args).toEqual(expect.arrayContaining(["computer", "get-app-state", "--app", "JianyingPro", "--window-id", "42", "--json", "--no-screenshot"]));
    expect((envelope as { treeText: string }).treeText).toContain("新建项目");
  });

  it("launch_or_focus only reads state (list-apps + get-app-state), never foregrounds anything", async () => {
    const { calls, invoker } = recordingInvoker();
    const driver = new OrcaComputerDriver({ invoker, windowId: "42" });
    await driver.execute({ ...template, type: "launch_or_focus" }, { runId: "r", timeoutMs: 2000 });
    expect(calls.map((c) => c.args[1])).toEqual(["list-apps", "get-app-state"]);
  });

  it("refuses unsafe actions before invoking anything", async () => {
    const { calls, invoker } = recordingInvoker();
    const driver = new OrcaComputerDriver({ invoker, windowId: "42" });
    await expect(driver.execute({ ...template, title: "导出" }, { runId: "r", timeoutMs: 2000 })).rejects.toMatchObject({ code: "SAFETY_VIOLATION" });
    expect(calls).toHaveLength(0);
  });

  it("click_control resolves the element index from a fresh tree and clicks it", async () => {
    const { calls, invoker } = recordingInvoker();
    const driver = new OrcaComputerDriver({ invoker, windowId: "42" });
    await driver.execute({ ...template, type: "click_control", target: { kind: "accessibility", role: "button", name: "新建项目" } }, { runId: "r", timeoutMs: 2000 });
    const click = calls.find((c) => c.args[1] === "click");
    expect(click?.args).toEqual(expect.arrayContaining(["--element-index", "1", "--window-id", "42"]));
  });

  it("click_control raises retryable ELEMENT_NOT_FOUND and refuses coordinate gestures", async () => {
    const { invoker } = recordingInvoker({ tree: '[1] button "其他"' });
    const driver = new OrcaComputerDriver({ invoker, windowId: "42" });
    await expect(
      driver.execute({ ...template, type: "click_control", target: { kind: "accessibility", role: "button", name: "不存在的按钮" } }, { runId: "r", timeoutMs: 2000 }),
    ).rejects.toMatchObject({ code: "ELEMENT_NOT_FOUND", retryable: true });
    await expect(
      driver.execute({ ...template, type: "click_control", target: { kind: "coordinate", rect: { x: 0, y: 0.8, width: 1, height: 0.2 } } }, { runId: "r", timeoutMs: 2000 }),
    ).rejects.toMatchObject({ code: "DRIVER_ERROR" });
  });

  it("type_text resolves fresh editable element index; read-only primitives only read state", async () => {
    const { calls, invoker } = recordingInvoker();
    const driver = new OrcaComputerDriver({ invoker, windowId: "42" });
    await driver.execute({ ...template, type: "type_text", params: { text: "hello" }, target: { kind: "accessibility", role: "edit", name: "草稿名称" } }, { runId: "r", timeoutMs: 2000 });
    const typeCall = calls.find((c) => c.args[1] === "type-text");
    expect(typeCall?.args).toEqual(expect.arrayContaining(["--text", "hello", "--element-index", "3", "--window-id", "42"]));

    await driver.execute({ ...template, type: "wait_for", params: { text: "媒体", timeoutMs: 1500 } }, { runId: "r", timeoutMs: 2000 });
    expect(calls.some((c) => c.args[1] === "wait" && c.args.includes("媒体") && c.args.includes("1500"))).toBe(true);

    const before = calls.length;
    await driver.execute({ ...template, type: "verify_timeline" }, { runId: "r", timeoutMs: 2000 });
    await driver.execute({ ...template, type: "screenshot" }, { runId: "r", timeoutMs: 2000 });
    expect(calls.slice(before).every((c) => c.args[1] === "get-app-state")).toBe(true);
  });

  it("unimplemented live primitives fail loudly instead of guessing", async () => {
    const { calls, invoker } = recordingInvoker();
    const driver = new OrcaComputerDriver({ invoker, windowId: "42" });
    for (const type of ["drag_to_track", "set_duration", "import_assets", "create_draft", "save_draft"] as const) {
      await expect(driver.execute({ ...template, type }, { runId: "r", timeoutMs: 2000 }), type).rejects.toMatchObject({ code: "DRIVER_ERROR" });
    }
    await expect(driver.execute({ ...template, type: "hotkey", params: { keys: "ctrl+z" } }, { runId: "r", timeoutMs: 2000 })).rejects.toMatchObject({
      code: "DRIVER_ERROR",
    });
    await expect(driver.execute({ ...template, type: "press_key", params: { key: "enter" } }, { runId: "r", timeoutMs: 2000 })).rejects.toMatchObject({
      code: "DRIVER_ERROR",
    });
    expect(calls).toHaveLength(0);
  });

  it("observe proves focus only for an owned window with live metadata and refuses error/missing evidence", async () => {
    const owned = new OrcaComputerDriver({ invoker: recordingInvoker().invoker, windowId: "42" });
    expect(await owned.observe({ check: "window_foregrounded", description: "d" }, { runId: "r", timeoutMs: 2000 })).toBe(true);
    expect(await owned.observe({ check: "asset_imported", subject: "main-video", description: "d" }, { runId: "r", timeoutMs: 2000 })).toBe(false);
    expect(await owned.observe({ check: "draft_saved", description: "d" }, { runId: "r", timeoutMs: 2000 })).toBe(false);

    const noWindow = new OrcaComputerDriver({ invoker: recordingInvoker().invoker });
    expect(await noWindow.observe({ check: "window_foregrounded", description: "d" }, { runId: "r", timeoutMs: 2000 })).toBe(false);

    const gone = new OrcaComputerDriver({ invoker: recordingInvoker({ tree: "window not found" }).invoker, windowId: "42" });
    expect(await gone.observe({ check: "window_foregrounded", description: "d" }, { runId: "r", timeoutMs: 2000 })).toBe(false);
    expect(await gone.observe({ check: "draft_saved", description: "d" }, { runId: "r", timeoutMs: 2000 })).toBe(false);
    expect(await gone.observe({ check: "bogus_check" as never, description: "d" }, { runId: "r", timeoutMs: 2000 })).toBe(false);
  });

  it("findElementIndex parses both tree formats and returns undefined on misses", () => {
    const tree = '[12] button "保存"\n3: listitem "主轨"\nnot numbered';
    expect(findElementIndex(tree, "保存")).toBe(12);
    expect(findElementIndex(tree, "主轨")).toBe(3);
    expect(findElementIndex(tree, "不存在")).toBeUndefined();
    expect(findElementIndex(tree, "")).toBeUndefined();
    expect(findElementIndex("nothing here 保存", "保存")).toBeUndefined();
  });
});

/* ----------------------------------------------------------------------------- */
/* 9. CLI guard rails                                                            */
/* ----------------------------------------------------------------------------- */

describe("CLI", () => {
  it("parses dry-run/execute flags and falls back to help", () => {
    expect(parseCliArgs(["dry-run", "--storyboard", "a.json", "--out", "plan.json"]).command).toBe("dry-run");
    const exec = parseCliArgs(["execute", "--storyboard", "a.json", "--live", "--run-id", "r1", "--transport", "cua-driver"]);
    expect(exec.command).toBe("execute");
    expect(exec.flags.get("live")).toBe(true);
    expect(exec.flags.get("run-id")).toBe("r1");
    expect(exec.flags.get("transport")).toBe("cua-driver");
    expect(parseCliArgs([]).command).toBe("help");
    expect(parseCliArgs(["bogus"]).command).toBe("help");
    expect(parseCliArgs(["dry-run", "--storyboard", "a.json"]).flags.get("storyboard")).toBe("a.json");
  });

  it("prints help, and errors on a missing or unreadable storyboard", async () => {
    const help = await captureCli(["--help"]);
    expect(help.code).toBe(0);
    expect(help.output).toContain("jianying-cua dry-run --storyboard");

    const missing = await captureCli(["dry-run"]);
    expect(missing.code).toBe(2);
    expect(missing.output).toContain("--storyboard <file.json> is required");

    const unreadable = await captureCli(["execute", "--storyboard", join(tmpdir(), "definitely-missing-storyboard.json"), "--live"]);
    expect(unreadable.code).toBe(2);
    expect(unreadable.output).toContain("cannot read storyboard JSON");
  });

  it("dry-run writes the plan and report, then exits 0", async () => {
    const { spec, root } = materializeFixture(financeInsuranceStoryboard());
    try {
      const storyboardPath = join(root, "storyboard.json");
      writeFileSync(storyboardPath, JSON.stringify(spec));
      const outPath = join(root, "plan.json");
      const reportPath = join(root, "report.json");
      const { code, output } = await captureCli(["dry-run", "--storyboard", storyboardPath, "--out", outPath, "--report", reportPath, "--run-id", "cli-test", "--timeout-ms", "5000"]);
      expect(code).toBe(0);
      expect(output).toContain("Dry-run complete: no real desktop input was issued.");
      expect(output).toContain("Plan finance-insurance-talk");
      const plan = JSON.parse(readFileSync(outPath, "utf8")) as CuaActionPlan;
      expect(() => CuaActionPlanSchema.parse(plan)).not.toThrow();
      const report = JSON.parse(readFileSync(reportPath, "utf8")) as { ok: boolean; completedActions: number };
      expect(report.ok).toBe(true);
      expect(report.completedActions).toBe(40);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("execute without --live refuses with exit 3 before constructing a driver", async () => {
    const { spec, root } = materializeFixture(financeInsuranceStoryboard());
    try {
      const storyboardPath = join(root, "storyboard.json");
      writeFileSync(storyboardPath, JSON.stringify(spec));
      const { code, output } = await captureCli(["execute", "--storyboard", storyboardPath]);
      expect(code).toBe(3);
      expect(output).toContain("refuses to touch the real desktop without --live");
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("live execute requires --window-id and a known transport", async () => {
    const { spec, root } = materializeFixture(financeInsuranceStoryboard());
    try {
      const storyboardPath = join(root, "storyboard.json");
      writeFileSync(storyboardPath, JSON.stringify(spec));
      const noWindow = await captureCli(["execute", "--storyboard", storyboardPath, "--live"]);
      expect(noWindow.code).toBe(3);
      expect(noWindow.output).toContain("--window-id");

      const badTransport = await captureCli(["execute", "--storyboard", storyboardPath, "--live", "--transport", "bogus", "--window-id", "42"]);
      expect(badTransport.code).toBe(2);
      expect(badTransport.output).toContain("--transport must be 'orca' or 'cua-driver'");
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});

/* ----------------------------------------------------------------------------- */
/* 10. Determinism & hygiene                                                     */
/* ----------------------------------------------------------------------------- */

describe("determinism & hygiene", () => {
  it("public constants are stable", () => {
    expect(COMPILER_VERSION).toBe("1.0.0");
    expect(JIANYING_FOCUS_CHECK).toEqual({ required: true, appName: "JianyingPro", windowTitlePattern: "剪映", mustBeOwnedWindow: true });
    expect(SAFETY_BOUNDARY_DESCRIPTIONS).toHaveLength(5);
    expect([...CUA_PHASE_ORDER]).toEqual([
      "launch_or_focus",
      "create_draft",
      "import_media_batch",
      "place_main_track",
      "place_overlay_clip",
      "generate_captions",
      "apply_text_or_animation",
      "save_draft",
    ]);
  });

  it("compiling never mutates the source storyboard objects", () => {
    const finance = financeInsuranceStoryboard();
    const media = aiMediaReviewStoryboard();
    const hashFinance = createHash("sha256").update(JSON.stringify(finance)).digest("hex");
    const hashMedia = createHash("sha256").update(JSON.stringify(media)).digest("hex");
    compileStoryboard(finance, { skipPathExistenceCheck: true });
    compileStoryboard(media, { skipPathExistenceCheck: true });
    expect(createHash("sha256").update(JSON.stringify(finance)).digest("hex")).toBe(hashFinance);
    expect(createHash("sha256").update(JSON.stringify(media)).digest("hex")).toBe(hashMedia);
  });

  it("DriverError carries code/retryable/name", () => {
    const error = new DriverError("TIMEOUT", "boom", true);
    expect(error.code).toBe("TIMEOUT");
    expect(error.retryable).toBe(true);
    expect(error.name).toBe("DriverError");
    expect(error.message).toBe("boom");
    expect(error).toBeInstanceOf(Error);
  });
});

/* ----------------------------------------------------------------------------- */
/* 11. QA Regression Suite (P0 / P1 / P2 Counterexamples)                        */
/* ----------------------------------------------------------------------------- */

describe("QA P0 regression: prevent clicking paid/delete controls and unmatched typing", () => {
  const clickTemplate: CuaAction = financePlan().actions.find((a) => a.type === "click_control")!;
  const typeTemplate: CuaAction = financePlan().actions.find((a) => a.type === "type_text")!;

  const writeCalls = (calls: RecordedCall[]): RecordedCall[] =>
    calls.filter((c) => c.args[1] === "click" || c.args[1] === "type-text" || c.args[0] === "click" || c.args[0] === "type_text");

  it("QA counterexample: refuses target 'Confirm' when '[9] button \"Delete Draft Confirm\"' precedes '[10] button \"Confirm\"' with ZERO write calls", async () => {
    const tree = '[9] button "Delete Draft Confirm"\n[10] button "Confirm"';
    const { calls, invoker } = recordingInvoker({ tree });
    const driver = new OrcaComputerDriver({ invoker, windowId: "42" });

    await expect(
      driver.execute(
        { ...clickTemplate, type: "click_control", target: { kind: "accessibility", role: "button", name: "Confirm" } },
        { runId: "r-p0", timeoutMs: 2000 },
      ),
    ).rejects.toMatchObject({ code: "SAFETY_VIOLATION" });
    expect(writeCalls(calls)).toHaveLength(0);
    // findElementIndex also never matches substring "Delete Draft Confirm" for "Confirm"
    expect(findElementIndex('[9] button "Delete Draft Confirm"', "Confirm")).toBeUndefined();
  });

  it("refuses clicking 'Confirm'/'确定' inside a delete dialog or paid upsell dialog with ZERO write calls", async () => {
    const deleteDialogTree = [
      '[1] dialog "删除草稿"',
      '  [2] statictext "确定要永久删除该草稿吗？"',
      '  [3] button "取消"',
      '  [4] button "确定"',
    ].join("\n");
    const payDialogTree = [
      '[1] dialog "升级会员解锁导出"',
      '  [2] statictext "开通 VIP 会员去水印"',
      '  [3] button "Confirm"',
    ].join("\n");

    for (const [label, tree, targetName] of [
      ["delete-dialog", deleteDialogTree, "确定"],
      ["paywall-dialog", payDialogTree, "Confirm"],
    ] as const) {
      const { calls, invoker } = recordingInvoker({ tree });
      const driver = new OrcaComputerDriver({ invoker, windowId: "42" });
      await expect(
        driver.execute(
          { ...clickTemplate, type: "click_control", target: { kind: "accessibility", role: "button", name: targetName } },
          { runId: label, timeoutMs: 2000 },
        ),
        label,
      ).rejects.toMatchObject({ code: "SAFETY_VIOLATION" });
      expect(writeCalls(calls), label).toHaveLength(0);
    }
  });

  it("refuses generic 'Confirm' without a verified safe dialog context, ambiguous duplicates, and role mismatches (ZERO write calls)", async () => {
    const cases: Array<[string, string, CuaAction["target"], string]> = [
      ["generic confirm without dialog", '[10] button "Confirm"', { kind: "accessibility", role: "button", name: "Confirm" }, "SAFETY_VIOLATION"],
      ["ambiguous duplicate buttons", '[10] button "创建"\n[11] button "创建"', { kind: "accessibility", role: "button", name: "创建" }, "DRIVER_ERROR"],
      ["wrong role statictext instead of button", '[10] statictext "创建"', { kind: "accessibility", role: "button", name: "创建" }, "ELEMENT_NOT_FOUND"],
      ["disabled target button", '[10] button "创建" (disabled)', { kind: "accessibility", role: "button", name: "创建" }, "DRIVER_ERROR"],
    ];
    for (const [label, tree, target, expectedCode] of cases) {
      const { calls, invoker } = recordingInvoker({ tree });
      const driver = new OrcaComputerDriver({ invoker, windowId: "42" });
      await expect(
        driver.execute({ ...clickTemplate, type: "click_control", target }, { runId: label, timeoutMs: 2000 }),
        label,
      ).rejects.toMatchObject({ code: expectedCode });
      expect(writeCalls(calls), label).toHaveLength(0);
    }
  });

  it("allows clicking a unique safe button inside a verified safe dialog", async () => {
    const safeDialogTree = [
      '[1] dialog "新建项目"',
      '  [2] edit "草稿名称"',
      '  [3] button "创建"',
    ].join("\n");
    const { calls, invoker } = recordingInvoker({ tree: safeDialogTree });
    const driver = new OrcaComputerDriver({ invoker, windowId: "42" });
    await driver.execute(
      { ...clickTemplate, type: "click_control", target: { kind: "accessibility", role: "button", name: "创建" } },
      { runId: "safe-dialog", timeoutMs: 2000 },
    );
    expect(writeCalls(calls)).toHaveLength(1);
    expect(writeCalls(calls)[0]!.args).toEqual(expect.arrayContaining(["--element-index", "3"]));
  });

  it("type_text refuses unmatched or non-editable inputs and NEVER sends index-less type-text", async () => {
    const missingInputTree = '[1] button "新建项目"\n[2] button "保存"';
    const nonEditableTree = '[1] button "草稿名称"';
    for (const [label, tree] of [
      ["missing input", missingInputTree],
      ["non-editable button", nonEditableTree],
    ] as const) {
      const { calls, invoker } = recordingInvoker({ tree });
      const driver = new OrcaComputerDriver({ invoker, windowId: "42" });
      await expect(
        driver.execute(
          { ...typeTemplate, type: "type_text", params: { text: "Draft A" }, target: { kind: "accessibility", role: "edit", name: "草稿名称" } },
          { runId: label, timeoutMs: 2000 },
        ),
        label,
      ).rejects.toMatchObject({ code: "ELEMENT_NOT_FOUND" });
      expect(writeCalls(calls), label).toHaveLength(0);
    }

    // Missing target altogether is also refused before any write
    const { calls, invoker } = recordingInvoker();
    const driver = new OrcaComputerDriver({ invoker, windowId: "42" });
    await expect(
      driver.execute({ ...typeTemplate, type: "type_text", params: { text: "Draft A" }, target: undefined }, { runId: "no-target", timeoutMs: 2000 }),
    ).rejects.toMatchObject({ code: "DRIVER_ERROR" });
    expect(writeCalls(calls)).toHaveLength(0);

    // Direct helper verification
    expect(parseAccessibilityTree('[1] dialog "新建项目"\n  [2] edit "草稿名称"')).toHaveLength(2);
    expect(evaluateUiTextSafety("Delete Draft Confirm").ok).toBe(false);
    expect(resolveSafeTargetElement('[1] dialog "新建项目"\n  [2] button "创建"', { role: "button", name: "创建" }).index).toBe(2);
  });

  it("QA re-review #1: refuses generic confirm button ('确定') inside non-allowlisted safe-title dialog ('提示') with ZERO write calls", async () => {
    const genericPromptTree = [
      '[1] dialog "提示"',
      '  [2] button "确定"',
      '  [3] button "取消"',
    ].join("\n");
    const { calls, invoker } = recordingInvoker({ tree: genericPromptTree });
    const driver = new OrcaComputerDriver({ invoker, windowId: "42" });

    await expect(
      driver.execute(
        { ...clickTemplate, type: "click_control", target: { kind: "accessibility", role: "button", name: "确定" } },
        { runId: "r-generic-dialog", timeoutMs: 2000 },
      ),
    ).rejects.toMatchObject({ code: "SAFETY_VIOLATION" });
    expect(writeCalls(calls)).toHaveLength(0);

    // Allowlisted non-destructive dialog title ("新建项目") still permits explicit confirmation
    const allowlistedTree = [
      '[1] dialog "新建项目"',
      '  [2] edit "草稿名称"',
      '  [3] button "确定"',
    ].join("\n");
    expect(resolveSafeTargetElement(allowlistedTree, { role: "button", name: "确定" }).index).toBe(3);
  });

  it("QA re-review #2: refuses writes whenever a non-dialog paid/VIP banner or statictext is visible (ZERO write calls)", async () => {
    const bannerTree = [
      '[1] region "工作区"',
      '  [2] banner "限时优惠 开通会员去水印"',
      '  [5] button "新建项目"',
    ].join("\n");
    const staticUpsellTree = [
      '[1] pane "主窗口"',
      '  [2] statictext "立即开通 VIP 会员去水印"',
      '  [5] button "保存"',
    ].join("\n");

    for (const [label, tree, targetName] of [
      ["paid-banner", bannerTree, "新建项目"],
      ["paid-statictext", staticUpsellTree, "保存"],
    ] as const) {
      const { calls, invoker } = recordingInvoker({ tree });
      const driver = new OrcaComputerDriver({ invoker, windowId: "42" });
      await expect(
        driver.execute(
          { ...clickTemplate, type: "click_control", target: { kind: "accessibility", role: "button", name: targetName } },
          { runId: label, timeoutMs: 2000 },
        ),
        label,
      ).rejects.toMatchObject({ code: "SAFETY_VIOLATION" });
      expect(writeCalls(calls), label).toHaveLength(0);
    }
  });

  it("QA re-review #3: rejects duplicate [index] across containers to prevent clicking wrong element (ZERO write calls)", async () => {
    const dangerousCollisionTree = [
      '[1] listitem "Delete Draft template"',
      '  [3] button "重命名"',
      '[2] dialog "新建项目"',
      '  [3] button "创建"',
    ].join("\n");
    const benignCollisionTree = [
      '[1] group "素材面板"',
      '  [3] button "重命名"',
      '[2] dialog "新建项目"',
      '  [3] button "创建"',
    ].join("\n");

    for (const [label, tree] of [
      ["dangerous-index-collision", dangerousCollisionTree],
      ["benign-index-collision", benignCollisionTree],
    ] as const) {
      const { calls, invoker } = recordingInvoker({ tree });
      const driver = new OrcaComputerDriver({ invoker, windowId: "42" });
      await expect(
        driver.execute(
          { ...clickTemplate, type: "click_control", target: { kind: "accessibility", role: "button", name: "创建" } },
          { runId: label, timeoutMs: 2000 },
        ),
        label,
      ).rejects.toMatchObject({ code: "DRIVER_ERROR" });
      expect(writeCalls(calls), label).toHaveLength(0);
      expect(findElementIndex(tree, "创建"), label).toBeUndefined();
    }
  });
});

describe("QA P1 regression: window ownership, authorization, dryInvoke, CLI strict parsing & entrypoint", () => {
  const clickTemplate: CuaAction = financePlan().actions.find((a) => a.type === "click_control")!;

  it("CLI rejects --live false / --live=false, invalid --live, unknown flags, bad --timeout-ms, and non-Jianying --app", async () => {
    expect(parseCliArgs(["execute", "--storyboard", "a.json", "--live", "false"]).flags.get("live")).toBe(false);
    expect(parseCliArgs(["execute", "--storyboard", "a.json", "--live=false"]).flags.get("live")).toBe(false);
    expect(parseCliArgs(["execute", "--storyboard", "a.json", "--live", "maybe"]).errors.length).toBeGreaterThan(0);
    expect(parseCliArgs(["execute", "--storyboard", "a.json", "--bogus", "1"]).errors.length).toBeGreaterThan(0);
    expect(parseCliArgs(["execute", "--storyboard", "a.json", "--window-id"]).errors.length).toBeGreaterThan(0);

    const { spec, root } = materializeFixture(financeInsuranceStoryboard());
    try {
      const storyboardPath = join(root, "storyboard.json");
      writeFileSync(storyboardPath, JSON.stringify(spec));

      const liveFalseSpace = await captureCli(["execute", "--storyboard", storyboardPath, "--live", "false", "--window-id", "42"]);
      expect(liveFalseSpace.code).toBe(3);
      expect(liveFalseSpace.output).toContain("refuses to touch the real desktop without --live");

      const liveFalseEq = await captureCli(["execute", "--storyboard", storyboardPath, "--live=false", "--window-id", "42"]);
      expect(liveFalseEq.code).toBe(3);

      const badLive = await captureCli(["execute", "--storyboard", storyboardPath, "--live=maybe", "--window-id", "42"]);
      expect(badLive.code).toBe(2);

      const foreignApp = await captureCli(["execute", "--storyboard", storyboardPath, "--live", "--window-id", "42", "--app", "Notepad"]);
      expect(foreignApp.code).toBe(3);
      expect(foreignApp.output).toContain("restricted to JianyingPro");

      const badTimeout = await captureCli(["dry-run", "--storyboard", storyboardPath, "--timeout-ms", "200000"]);
      expect(badTimeout.code).toBe(2);
      expect(badTimeout.output).toContain("--timeout-ms");

      // Live execute with a full compiled plan refuses at preflight BEFORE touching any desktop process
      const livePreflight = await captureCli([
        "execute",
        "--storyboard",
        storyboardPath,
        "--live",
        "--window-id",
        "42",
        "--checkpoint-dir",
        join(root, "ckpts"),
      ]);
      expect(livePreflight.code).toBe(1);
      expect(livePreflight.output).toContain("preflight refused before desktop access");
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("isDirectCliRun uses exact file identity and NEVER triggers on paths merely containing 'jianying-cua'", () => {
    const cliUrl = pathToFileURL(join(process.cwd(), "packages", "jianying-cua", "src", "cli.ts")).href;
    const testFilePath = join(process.cwd(), "packages", "jianying-cua", "src", "jianying-cua.test.ts");
    const exactCliPath = join(process.cwd(), "packages", "jianying-cua", "src", "cli.ts");

    expect(isDirectCliRun(testFilePath, cliUrl)).toBe(false);
    expect(isDirectCliRun(undefined, cliUrl)).toBe(false);
    expect(isDirectCliRun(exactCliPath, cliUrl)).toBe(true);
  });

  it("rejects non-Jianying app targets, direct writes without windowId, and honors dryInvoke=true", async () => {
    expect(isAllowedJianyingApp("JianyingPro")).toBe(true);
    expect(isAllowedJianyingApp("pid:1234")).toBe(true);
    expect(isAllowedJianyingApp("Notepad")).toBe(false);
    expect(() => new OrcaComputerDriver({ app: "Notepad", windowId: "42" })).toThrow(/non-Jianying/);

    // Direct write without windowId -> 0 invoker calls
    const { calls: noWinCalls, invoker: noWinInvoker } = recordingInvoker();
    const noWinDriver = new OrcaComputerDriver({ invoker: noWinInvoker });
    await expect(
      noWinDriver.execute({ ...clickTemplate, type: "click_control", target: { kind: "accessibility", role: "button", name: "新建项目" } }, { runId: "r", timeoutMs: 2000 }),
    ).rejects.toMatchObject({ code: "FOCUS_LOST" });
    expect(noWinCalls).toHaveLength(0);

    // dryInvoke: true suppresses all invoker/process execution and records the suppressed invocation
    const { calls: dryCalls, invoker: dryInvoker } = recordingInvoker();
    const dryDriver = new OrcaComputerDriver({ invoker: dryInvoker, windowId: "42", dryInvoke: true });
    await expect(dryDriver.getAppState({ runId: "r", timeoutMs: 2000 })).rejects.toMatchObject({ code: "DRIVER_ERROR" });
    expect(dryCalls).toHaveLength(0);
    expect(dryDriver.dryInvocations).toHaveLength(1);
    expect(dryDriver.dryInvocations[0]!.args).toContain("get-app-state");
  });

  it("stops on missing window metadata, wrong windowId, cross-app process/title, unfocused/minimized state, session mismatch, or empty tree", async () => {
    const badEnvelopes: Array<[string, RecordingInvokerPolicy, string]> = [
      ["missing window metadata (non-empty tree only)", { window: null }, "FOCUS_LOST"],
      ["wrong windowId", { window: { id: "99", app: "JianyingPro", title: "剪映专业版", focused: true } }, "FOCUS_LOST"],
      ["cross-app process", { window: { id: "42", processName: "Notepad.exe", title: "剪映专业版", focused: true } }, "SAFETY_VIOLATION"],
      ["cross-app title", { window: { id: "42", processName: "JianyingPro.exe", title: "无标题 - 记事本", focused: true } }, "FOCUS_LOST"],
      ["unfocused window", { window: { id: "42", processName: "JianyingPro.exe", title: "剪映专业版", focused: false } }, "FOCUS_LOST"],
      ["minimized window", { window: { id: "42", processName: "JianyingPro.exe", title: "剪映专业版", focused: true, minimized: true } }, "FOCUS_LOST"],
      ["session mismatch", { session: "foreign-session" }, "FOCUS_LOST"],
      ["empty tree", { tree: "" }, "FOCUS_LOST"],
    ];

    for (const [label, policy, expectedCode] of badEnvelopes) {
      const { calls, invoker } = recordingInvoker(policy);
      const driver = new OrcaComputerDriver({ invoker, windowId: "42", sessionId: "owned-session" });
      await expect(
        driver.execute(
          { ...clickTemplate, type: "click_control", target: { kind: "accessibility", role: "button", name: "新建项目" } },
          { runId: "owned-session", timeoutMs: 2000 },
        ),
        label,
      ).rejects.toMatchObject({ code: expectedCode });
      expect(calls.some((c) => c.args[1] === "click"), label).toBe(false);
    }
  });
});

describe("QA P1 regression: eliminate observe false positives (save, timeline, stale snapshot, error response)", () => {
  it("never reports draft_saved or timeline_matches on error responses, generic trees, unsaved status, or stale snapshots", async () => {
    // 1. Error response with misleading tree text
    const errorDriver = new OrcaComputerDriver({
      windowId: "42",
      invoker: recordingInvoker({ ok: false, error: "window closed", tree: '[1] statictext "已保存"' }).invoker,
    });
    expect(await errorDriver.observe({ check: "draft_saved", description: "d" }, { runId: "r", timeoutMs: 2000 })).toBe(false);

    // 2. Unsaved / save failed indicators
    const unsavedDriver = new OrcaComputerDriver({
      windowId: "42",
      invoker: recordingInvoker({ tree: '[1] statictext "未保存"\n[2] button "保存"' }).invoker,
    });
    expect(await unsavedDriver.observe({ check: "draft_saved", description: "d" }, { runId: "r", timeoutMs: 2000 })).toBe(false);

    // 3. Structured save state checks title match
    const savedDriver = new OrcaComputerDriver({
      windowId: "42",
      invoker: recordingInvoker({ state: { draft: { created: true, saved: true, title: "My Draft · Milkfish" } } }).invoker,
    });
    expect(await savedDriver.observe({ check: "draft_saved", subject: "My Draft · Milkfish", description: "d" }, { runId: "r", timeoutMs: 2000 })).toBe(true);
    expect(await savedDriver.observe({ check: "draft_saved", subject: "Other Draft", description: "d" }, { runId: "r", timeoutMs: 2000 })).toBe(false);

    // 4. timeline_matches refuses generic tree and explicit matches:false
    const genericDriver = new OrcaComputerDriver({ windowId: "42", invoker: recordingInvoker().invoker });
    expect(await genericDriver.observe({ check: "timeline_matches", subject: "main-track", description: "d" }, { runId: "r", timeoutMs: 2000 })).toBe(false);
    const badTimelineDriver = new OrcaComputerDriver({
      windowId: "42",
      invoker: recordingInvoker({ state: { timeline: { matches: false, tracks: ["main-track"] } } }).invoker,
    });
    expect(await badTimelineDriver.observe({ check: "timeline_matches", subject: "main-track", description: "d" }, { runId: "r", timeoutMs: 2000 })).toBe(false);

    // 5. Stale snapshot must NOT be reused when the second capture returns an empty tree
    let callNum = 0;
    const staleTestDriver = new OrcaComputerDriver({
      windowId: "42",
      invoker: async () => {
        callNum += 1;
        if (callNum === 1) {
          return {
            stdout: JSON.stringify({
              ok: true,
              window: { id: "42", app: "JianyingPro", title: "剪映专业版", focused: true },
              treeText: '[1] statictext "已保存"',
              state: { draft: { saved: true, title: "Draft 1" } },
            }),
            stderr: "",
            exitCode: 0,
          };
        }
        return {
          stdout: JSON.stringify({
            ok: true,
            window: { id: "42", app: "JianyingPro", title: "剪映专业版", focused: true },
            treeText: "",
          }),
          stderr: "",
          exitCode: 0,
        };
      },
    });
    expect(await staleTestDriver.observe({ check: "draft_saved", subject: "Draft 1", description: "d" }, { runId: "r", timeoutMs: 2000 })).toBe(true);
    expect(await staleTestDriver.observe({ check: "draft_saved", subject: "Draft 1", description: "d" }, { runId: "r", timeoutMs: 2000 })).toBe(false);
  });

  it("QA re-review #4: isolated statictext 'Saved'/'saved'/'已保存' NEVER satisfies draft_saved", async () => {
    for (const label of ["Saved", "saved", "已保存"]) {
      const driver = new OrcaComputerDriver({
        windowId: "42",
        invoker: recordingInvoker({ tree: `[7] statictext "${label}"` }).invoker,
      });
      expect(await driver.observe({ check: "draft_saved", description: "d" }, { runId: "r", timeoutMs: 2000 }), label).toBe(false);
      expect(
        await driver.observe({ check: "draft_saved", subject: "My Draft · Milkfish", description: "d" }, { runId: "r", timeoutMs: 2000 }),
        `${label}-with-subject`,
      ).toBe(false);
    }

    // Scoped statusbar + matching draft title satisfies draft_saved
    const contextualSaved = new OrcaComputerDriver({
      windowId: "42",
      invoker: recordingInvoker({
        tree: [
          '[1] statusbar "草稿状态"',
          '  [2] status "已保存"',
          '  [3] statictext "My Draft · Milkfish"',
        ].join("\n"),
      }).invoker,
    });
    expect(await contextualSaved.observe({ check: "draft_saved", subject: "My Draft · Milkfish", description: "d" }, { runId: "r", timeoutMs: 2000 })).toBe(true);
    expect(await contextualSaved.observe({ check: "draft_saved", subject: "Other Draft", description: "d" }, { runId: "r", timeoutMs: 2000 })).toBe(false);
  });

  it("QA re-review #5: media-bin listitem NEVER satisfies asset_on_track (direct observe and runPlan postcondition)", async () => {
    const mediaBinOnlyTree = [
      '[1] region "媒体"',
      '  [2] listitem "main-video"',
      '[3] button "新建项目"',
      '[4] statictext "JianyingPro"',
    ].join("\n");
    const mediaDriver = new OrcaComputerDriver({
      windowId: "42",
      invoker: recordingInvoker({ tree: mediaBinOnlyTree }).invoker,
    });

    // Media-bin item satisfies asset_imported, NEVER asset_on_track
    expect(await mediaDriver.observe({ check: "asset_imported", subject: "main-video", description: "d" }, { runId: "r", timeoutMs: 2000 })).toBe(true);
    expect(await mediaDriver.observe({ check: "asset_on_track", subject: "main-video", description: "d" }, { runId: "r", timeoutMs: 2000 })).toBe(false);

    // End-to-end through runPlan: click_control followed by postcondition asset_on_track:main-video MUST fail
    const plan = oneActionPlan({
      type: "click_control",
      target: { kind: "accessibility", role: "button", name: "新建项目" },
      postconditions: [{ check: "asset_on_track", subject: "main-video", description: "main video must be on timeline" }],
    });
    await expect(runPlan(plan, mediaDriver, { runId: "r-media-vs-track", timeoutMs: 2000 })).rejects.toMatchObject({
      code: "POSTCONDITION_FAILED",
    });

    // Timeline-scoped listitem DOES satisfy asset_on_track and NOT asset_imported
    const timelineTree = [
      '[1] region "时间轴"',
      '  [2] listitem "main-video"',
    ].join("\n");
    const timelineDriver = new OrcaComputerDriver({
      windowId: "42",
      invoker: recordingInvoker({ tree: timelineTree }).invoker,
    });
    expect(await timelineDriver.observe({ check: "asset_on_track", subject: "main-video", description: "d" }, { runId: "r", timeoutMs: 2000 })).toBe(true);
    expect(await timelineDriver.observe({ check: "asset_imported", subject: "main-video", description: "d" }, { runId: "r", timeoutMs: 2000 })).toBe(false);
  });
});

describe("QA P1 regression: checkpoint binding, live-state verification & persistent CLI store", () => {
  it("QA counterexample: replacing mainVideoPath while reusing store/runId with a fresh driver refuses to skip steps", async () => {
    const spec1 = financeInsuranceStoryboard();
    const plan1 = compileStoryboard(spec1, { skipPathExistenceCheck: true });
    const store = new MemoryCheckpointStore();

    const first = await runPlan(plan1, new DryRunDriver(), { runId: "shared-run", store, timeoutMs: 5000 });
    expect(first.ok).toBe(true);

    // Swap ONLY mainVideoPath and reuse store + runId + fresh DryRunDriver
    const spec2: JianyingStoryboardSpecInput = { ...spec1, mainVideoPath: "C:/milkfish-assets/finance/main-talk-v2.mp4" };
    const plan2 = compileStoryboard(spec2, { skipPathExistenceCheck: true });
    const freshDriver = new DryRunDriver();

    await expect(runPlan(plan2, freshDriver, { runId: "shared-run", store, timeoutMs: 5000 })).rejects.toMatchObject({
      code: "PRECONDITION_FAILED",
    });
    expect(freshDriver.log).toHaveLength(0);
  });

  it("refuses checkpoint reuse across fresh driver sessions, different driver modes, different draft titles, or non-contiguous checkpoints", async () => {
    const plan = financePlan();
    const store = new MemoryCheckpointStore();
    const driver1 = new DryRunDriver({ sessionId: "sess-1" });
    await runPlan(plan, driver1, { runId: "r-bind", store, timeoutMs: 5000 });

    // 1. Fresh blank DryRunDriver (even with same plan) -> refused (session mismatch)
    await expect(runPlan(plan, new DryRunDriver({ sessionId: "sess-2" }), { runId: "r-bind", store, timeoutMs: 5000 })).rejects.toMatchObject({
      code: "PRECONDITION_FAILED",
    });

    // 2. Fresh blank DryRunDriver even with forged matching sessionId -> refused (live state verification fails!)
    await expect(runPlan(plan, new DryRunDriver({ sessionId: "sess-1" }), { runId: "r-bind", store, timeoutMs: 5000 })).rejects.toMatchObject({
      code: "PRECONDITION_FAILED",
    });

    // 3. Different driver name -> refused
    const customDriver = {
      name: "custom-live",
      sessionId: "sess-1",
      execute: (action: CuaAction, ctx: { runId: string; timeoutMs: number }) => driver1.execute(action, ctx),
      observe: (assertion: Parameters<DryRunDriver["observe"]>[0]) => driver1.observe(assertion),
    };
    await expect(runPlan(plan, customDriver, { runId: "r-bind", store, timeoutMs: 5000 })).rejects.toMatchObject({
      code: "PRECONDITION_FAILED",
    });

    // 4. Non-contiguous gapped checkpoint -> refused
    const gapStore = new MemoryCheckpointStore();
    const saved = (await store.load(plan.storyboardId, "r-bind"))!;
    await gapStore.save({
      ...saved,
      completedActionIds: [plan.actions[0]!.id, plan.actions[2]!.id],
    });
    await expect(runPlan(plan, driver1, { runId: "r-bind", store: gapStore, timeoutMs: 5000 })).rejects.toMatchObject({
      code: "PRECONDITION_FAILED",
    });
  });

  it("FileCheckpointStore persists checkpoints on disk across separate store instances", async () => {
    const dir = mkdtempSync(join(tmpdir(), "milkfish-ckpt-store-"));
    try {
      const plan = financePlan();
      const cut = 8;
      const driver = new DryRunDriver({ sessionId: "persisted-sess" });

      // Process 1 writes partial checkpoint
      const store1 = new FileCheckpointStore(dir);
      const partial = { ...plan, actions: plan.actions.slice(0, cut) };
      await runPlan(partial, driver, { runId: "cross-proc", store: store1, timeoutMs: 5000 });

      // Process 2 creates a brand new FileCheckpointStore pointing to the same dir and resumes
      const store2 = new FileCheckpointStore(dir);
      const before = driver.log.length;
      const resumed = await runPlan(plan, driver, { runId: "cross-proc", store: store2, timeoutMs: 5000 });
      expect(resumed.ok).toBe(true);
      expect(resumed.resumedFrom).toBe(plan.actions[cut]!.id);
      expect(resumed.steps.filter((s) => s.status === "skipped")).toHaveLength(cut);
      expect(driver.log.length - before).toBe(plan.actions.length - cut);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe("QA P1 regression: abortable timeouts and zero blind replay of mutating steps", () => {
  it("compiled mutating steps never allow blind TIMEOUT retry", () => {
    const plan = financePlan();
    const mutatingTypes = new Set(["create_draft", "type_text", "click_control", "import_assets", "drag_to_track", "set_duration", "save_draft"]);
    for (const action of plan.actions) {
      if (mutatingTypes.has(action.type)) {
        expect(action.retry.retryOn, `${action.id}(${action.type})`).not.toContain("TIMEOUT");
      }
    }
  });

  it("delayed success: mutating step times out after committing -> aborts signal, verifies postconditions, reconciles with executeCalls === 1", async () => {
    const plan = oneActionPlan({
      type: "create_draft",
      postconditions: [{ check: "draft_created", subject: "Draft", description: "draft exists" }],
      retry: { maxAttempts: 3, backoffMs: 0, retryOn: ["TIMEOUT"] },
    });

    let executeCalls = 0;
    let draftCreated = false;
    let observedSignalAborted = false;

    const driver = {
      name: "delayed-success-driver",
      sessionId: "s-delayed",
      async execute(_action: CuaAction, context: { runId: string; timeoutMs: number; signal?: AbortSignal }) {
        executeCalls += 1;
        // Write lands, then transport stalls past timeoutMs
        draftCreated = true;
        await new Promise<void>((resolve) => {
          context.signal?.addEventListener("abort", () => {
            observedSignalAborted = true;
            resolve();
          });
        });
      },
      async observe(assertion: { check: string }) {
        return assertion.check === "draft_created" && draftCreated;
      },
    };

    const report = await runPlan(plan, driver, { runId: "delayed-ok", timeoutMs: 25 });
    expect(report.ok).toBe(true);
    expect(executeCalls).toBe(1);
    expect(observedSignalAborted).toBe(true);
    expect(report.steps[0]!.detail).toMatchObject({ reconciledAfterTimeout: true });
  });

  it("ambiguous mutating timeout: aborts signal and forbids blind replay even when action.retry includes TIMEOUT", async () => {
    const plan = oneActionPlan({
      type: "type_text",
      params: { text: "Draft title" },
      postconditions: [{ check: "draft_created", subject: "Draft", description: "must hold" }],
      retry: { maxAttempts: 3, backoffMs: 0, retryOn: ["TIMEOUT"] },
    });

    let executeCalls = 0;
    let aborted = false;
    const driver = {
      name: "ambiguous-timeout-driver",
      sessionId: "s-ambig",
      async execute(_action: CuaAction, context: { runId: string; timeoutMs: number; signal?: AbortSignal }) {
        executeCalls += 1;
        await new Promise<void>((resolve) => {
          context.signal?.addEventListener("abort", () => {
            aborted = true;
            resolve();
          });
        });
      },
      async observe() {
        return false;
      },
    };

    await expect(runPlan(plan, driver, { runId: "ambig", timeoutMs: 25 })).rejects.toMatchObject({ code: "TIMEOUT" });
    expect(executeCalls).toBe(1);
    expect(aborted).toBe(true);
  });

  it("post-write observe timeout: aborts observe signal and NEVER re-executes the mutating step", async () => {
    const plan = oneActionPlan({
      type: "create_draft",
      postconditions: [{ check: "draft_created", subject: "Draft", description: "draft exists" }],
      retry: { maxAttempts: 3, backoffMs: 0, retryOn: ["TIMEOUT", "DRIVER_ERROR"] },
    });

    let executeCalls = 0;
    let observeAborted = false;
    const driver = {
      name: "post-observe-timeout-driver",
      sessionId: "s-post-to",
      async execute() {
        executeCalls += 1;
      },
      async observe(_assertion: unknown, context: { runId: string; timeoutMs: number; signal?: AbortSignal }) {
        return new Promise<boolean>((resolve) => {
          context.signal?.addEventListener("abort", () => {
            observeAborted = true;
            resolve(false);
          });
        });
      },
    };

    await expect(runPlan(plan, driver, { runId: "post-to", timeoutMs: 25 })).rejects.toMatchObject({ code: "POSTCONDITION_FAILED" });
    expect(executeCalls).toBe(1);
    expect(observeAborted).toBe(true);
  });
});

describe("QA P1 regression: reject inverted/zero-length timings and sort out-of-order explicit shots", () => {
  it("QA counterexample: finance shot 2 omitting startMs with endMs=1 is rejected instead of compiling [20000, 1]", () => {
    const base = financeInsuranceStoryboard();
    const bad: JianyingStoryboardSpecInput = {
      ...base,
      shots: base.shots.map((s, i) => (i === 1 ? { ...s, startMs: undefined, endMs: 1 } : s)),
    };
    expect(() => compileStoryboard(bad, { skipPathExistenceCheck: true })).toThrow(/invalid timing \[20000, 1\]/);
  });

  it("rejects endMs=0 and ultra-short durationMs that would round into zero-length shots", () => {
    const base = financeInsuranceStoryboard();
    const zeroEnd: JianyingStoryboardSpecInput = {
      ...base,
      shots: base.shots.map((s, i) => (i === 0 ? { ...s, endMs: 0 } : s)),
    };
    expect(() => compileStoryboard(zeroEnd, { skipPathExistenceCheck: true })).toThrow();

    const ultraShort: JianyingStoryboardSpecInput = {
      ...base,
      durationMs: 1,
      captions: [],
    };
    expect(() => compileStoryboard(ultraShort, { skipPathExistenceCheck: true })).toThrow(/invalid timing/);
  });

  it("sorts out-of-order explicit shot timings into canonical timeline order and still detects overlaps", () => {
    const base = financeInsuranceStoryboard();
    const outOfOrder: JianyingStoryboardSpecInput = {
      ...base,
      shots: [
        { ...base.shots[2]!, overlayTrackIndex: 1, startMs: 40000, endMs: 60000 },
        { ...base.shots[0]!, overlayTrackIndex: 1, startMs: 0, endMs: 20000 },
        { ...base.shots[1]!, overlayTrackIndex: 1, startMs: 20000, endMs: 40000 },
      ],
    };
    const plan = compileStoryboard(outOfOrder, { skipPathExistenceCheck: true });
    const drags = plan.actions.filter((a) => a.phase === "place_overlay_clip" && a.type === "drag_to_track");
    expect(drags.map((d) => [d.params.shotId, d.params.startMs, d.params.endMs])).toEqual([
      ["hook-title", 0, 20000],
      ["kpi-premium", 20000, 40000],
      ["checklist-claims", 40000, 60000],
    ]);

    const outOfOrderOverlap: JianyingStoryboardSpecInput = {
      ...base,
      shots: [
        { ...base.shots[2]!, overlayTrackIndex: 1, startMs: 15000, endMs: 40000 },
        { ...base.shots[0]!, overlayTrackIndex: 1, startMs: 0, endMs: 20000 },
        { ...base.shots[1]!, overlayTrackIndex: 1, startMs: 40000, endMs: 60000 },
      ],
    };
    expect(() => compileStoryboard(outOfOrderOverlap, { skipPathExistenceCheck: true })).toThrow(/overlapping shots/);
  });
});

describe("QA P1 regression: dual-transport real argv, preflight refusal, --text-stdin & wait cap", () => {
  const template: CuaAction = financePlan().actions.find((a) => a.type === "click_control")!;

  it("preflight refuses unsupported compiled live plans BEFORE any desktop access (0 invoker calls) on both transports", async () => {
    const plan = financePlan();
    for (const transport of ["orca", "cua-driver"] as const) {
      const { calls, invoker } = recordingInvoker();
      const driver = new OrcaComputerDriver({ invoker, transport, windowId: "42" });
      await expect(runPlan(plan, driver, { runId: `pf-${transport}`, timeoutMs: 2000 })).rejects.toMatchObject({
        code: "DRIVER_ERROR",
      });
      expect(calls, transport).toHaveLength(0);
    }

    expect(() => new OrcaComputerDriver({ transport: "bogus" as never, windowId: "42" })).toThrow(/unsupported transport/);
  });

  it("orca transport emits exact argv, uses --text-stdin for '--' prefixed text, and caps wait timeout at 120000ms", async () => {
    const { calls, invoker } = recordingInvoker();
    const driver = new OrcaComputerDriver({ invoker, transport: "orca", orcaCommand: "orca", windowId: "42", sessionId: "s-orca", timeoutMs: 200000 });

    await driver.execute(
      { ...template, type: "type_text", params: { text: "--flag-like-title" }, target: { kind: "accessibility", role: "edit", name: "草稿名称" } },
      { runId: "s-orca", timeoutMs: 2000 },
    );
    const typeCall = calls.find((c) => c.args[1] === "type-text");
    expect(typeCall?.command).toBe("orca");
    expect(typeCall?.args).toContain("--text-stdin");
    expect(typeCall?.args).not.toContain("--text");
    expect(typeCall?.stdin).toBe("--flag-like-title");
    expect(typeCall?.args).toEqual(expect.arrayContaining(["--element-index", "3", "--window-id", "42", "--session", "s-orca"]));

    await driver.execute({ ...template, type: "wait_for", params: { text: "媒体", timeoutMs: 999999 } }, { runId: "s-orca", timeoutMs: 200000 });
    const waitCall = calls.find((c) => c.args[1] === "wait");
    expect(waitCall?.command).toBe("orca");
    const timeoutIdx = waitCall!.args.indexOf("--timeout");
    expect(Number(waitCall!.args[timeoutIdx + 1])).toBe(MAX_WAIT_TIMEOUT_MS);
  });

  it("cua-driver transport invokes cua-driver binary with snapshot element_token JSON payloads (never orca computer)", async () => {
    const { calls, invoker } = recordingInvoker({ snapshotId: "s0000002a" });
    const driver = new OrcaComputerDriver({
      invoker,
      transport: "cua-driver",
      cuaDriverCommand: "cua-driver",
      windowId: "42",
      sessionId: "s-cua",
      timeoutMs: 200000,
    });

    await driver.execute({ ...template, type: "launch_or_focus" }, { runId: "s-cua", timeoutMs: 2000 });
    await driver.execute(
      { ...template, type: "click_control", target: { kind: "accessibility", role: "button", name: "新建项目" } },
      { runId: "s-cua", timeoutMs: 2000 },
    );
    await driver.execute(
      { ...template, type: "type_text", params: { text: "标题" }, target: { kind: "accessibility", role: "edit", name: "草稿名称" } },
      { runId: "s-cua", timeoutMs: 2000 },
    );
    await driver.execute({ ...template, type: "wait_for", params: { text: "媒体", timeoutMs: 500000 } }, { runId: "s-cua", timeoutMs: 200000 });

    expect(calls.every((c) => c.command === "cua-driver")).toBe(true);
    expect(calls.some((c) => c.args[0] === "computer")).toBe(false);

    const clickCall = calls.find((c) => c.args[0] === "click")!;
    expect(JSON.parse(clickCall.args[1]!)).toEqual({
      app: "JianyingPro",
      window_id: "42",
      element_token: "s0000002a:1",
      session: "s-cua",
    });

    const typeCall = calls.find((c) => c.args[0] === "type_text")!;
    expect(JSON.parse(typeCall.args[1]!)).toEqual({
      app: "JianyingPro",
      window_id: "42",
      element_token: "s0000002a:3",
      text: "标题",
      session: "s-cua",
    });

    const waitCall = calls.find((c) => c.args[0] === "verify_state")!;
    expect(JSON.parse(waitCall.args[1]!)).toEqual({
      app: "JianyingPro",
      window_id: "42",
      expect: { text: "媒体" },
      timeout_ms: MAX_WAIT_TIMEOUT_MS,
      session: "s-cua",
    });
  });
});

describe("QA P2 regression: fileURLToPath, regular-file check, workspaceRoot separation & junction escape", () => {
  it("converts file:/// URLs (including Chinese & spaces) via fileURLToPath and verifies existence on disk", () => {
    const root = mkdtempSync(join(tmpdir(), "milkfish-url-中文 空格-"));
    try {
      const videoPath = join(root, "主视频 素材 01.mp4");
      const overlayPath = join(root, "镜头 01.mov");
      writeFileSync(videoPath, "video-bytes");
      writeFileSync(overlayPath, "overlay-bytes");

      const videoUrl = pathToFileURL(videoPath).href;
      const overlayUrl = pathToFileURL(overlayPath).href;

      expect(validateAssetPath(videoUrl, "video")).toEqual({ ok: true });
      expect(toLocalFilePath(videoUrl)).toBe(videoPath);

      const base = financeInsuranceStoryboard();
      const spec: JianyingStoryboardSpecInput = {
        ...base,
        mainVideoPath: videoUrl,
        mainAudioPath: undefined,
        shots: [{ ...base.shots[0]!, overlayClipPath: overlayUrl }],
      };

      const plan = compileStoryboard(spec, { workspaceRoot: root });
      expect(plan.assets["main-video"]!.path).toBe(videoPath);
      expect(plan.assets["overlay-01-hook-title"]!.path).toBe(overlayPath);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("supports Windows Chinese/space paths and UNC paths, while rejecting encoded traversal/query in file URLs", () => {
    expect(validateAssetPath("D:\\素材 目录\\保险 口播 01.mp4", "video")).toEqual({ ok: true });
    expect(validateAssetPath("\\\\fileserver\\share\\素材 目录\\clip 01.mov", "overlayVideo")).toEqual({ ok: true });
    expect(validateAssetPath("file://fileserver/share/clip%2001.mov", "overlayVideo")).toEqual({ ok: true });
    expect(validateAssetPath("file:///C:/assets/%2e%2e/secret.mp4", "video").ok).toBe(false);
    expect(validateAssetPath("file:///C:/assets/clip.mp4?download=1", "video").ok).toBe(false);

    const base = financeInsuranceStoryboard();
    const uncSpec: JianyingStoryboardSpecInput = {
      ...base,
      mainVideoPath: "\\\\fileserver\\share\\素材 目录\\main talk.mp4",
      mainAudioPath: undefined,
      shots: [{ ...base.shots[0]!, overlayClipPath: "\\\\fileserver\\share\\素材 目录\\hook 01.mov" }],
    };
    const plan = compileStoryboard(uncSpec, { skipPathExistenceCheck: true });
    expect(plan.assets["main-video"]!.path).toBe("\\\\fileserver\\share\\素材 目录\\main talk.mp4");
  });

  it("rejects directories masquerading as media files and enforces workspaceRoot even with skipPathExistenceCheck=true", () => {
    const root = mkdtempSync(join(tmpdir(), "milkfish-regfile-"));
    const outside = mkdtempSync(join(tmpdir(), "milkfish-outside-"));
    try {
      const fakeVideoDir = join(root, "dir-not-file.mp4");
      mkdirSync(fakeVideoDir);
      const realOverlay = join(root, "overlay.mov");
      writeFileSync(realOverlay, "ok");

      const base = financeInsuranceStoryboard();
      const dirSpec: JianyingStoryboardSpecInput = {
        ...base,
        mainVideoPath: fakeVideoDir,
        mainAudioPath: undefined,
        shots: [{ ...base.shots[0]!, overlayClipPath: realOverlay }],
      };
      expect(() => compileStoryboard(dirSpec, { workspaceRoot: root })).toThrow(/not a regular file/);

      // skipPathExistenceCheck=true MUST STILL enforce workspaceRoot!
      const escapingSpec: JianyingStoryboardSpecInput = {
        ...base,
        mainVideoPath: join(outside, "nonexistent.mp4"),
        mainAudioPath: undefined,
        shots: [{ ...base.shots[0]!, overlayClipPath: join(root, "nonexistent.mov") }],
      };
      expect(() => compileStoryboard(escapingSpec, { workspaceRoot: root, skipPathExistenceCheck: true })).toThrow(/escapes workspaceRoot/);
    } finally {
      rmSync(root, { recursive: true, force: true });
      rmSync(outside, { recursive: true, force: true });
    }
  });

  it("rejects Windows directory junction / symlink escapes outside workspaceRoot (both with and without existence check)", () => {
    const root = mkdtempSync(join(tmpdir(), "milkfish-junc-root-"));
    const outside = mkdtempSync(join(tmpdir(), "milkfish-junc-outside-"));
    try {
      const secretVideo = join(outside, "secret.mp4");
      writeFileSync(secretVideo, "secret");
      const validOverlay = join(root, "overlay.mov");
      writeFileSync(validOverlay, "ok");

      const junctionDir = join(root, "linked-outside");
      symlinkSync(outside, junctionDir, process.platform === "win32" ? "junction" : "dir");

      const base = financeInsuranceStoryboard();
      const escapedViaJunction: JianyingStoryboardSpecInput = {
        ...base,
        mainVideoPath: join(junctionDir, "secret.mp4"),
        mainAudioPath: undefined,
        shots: [{ ...base.shots[0]!, overlayClipPath: validOverlay }],
      };

      expect(() => compileStoryboard(escapedViaJunction, { workspaceRoot: root })).toThrow(/escapes workspaceRoot/);
      expect(() => compileStoryboard(escapedViaJunction, { workspaceRoot: root, skipPathExistenceCheck: true })).toThrow(/escapes workspaceRoot/);
    } finally {
      rmSync(root, { recursive: true, force: true });
      rmSync(outside, { recursive: true, force: true });
    }
  });
});
