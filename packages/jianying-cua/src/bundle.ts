/**
 * @milkfish/jianying-cua — self-contained Jianying draft bundle exporter.
 *
 * Turns a Director storyboard + a media mapping table into a directory that a user (or a host
 * after explicit authorization) can feed straight to `jianying-cua execute --live --window-id <ID>`:
 *
 *   <outputDir>/
 *     manifest.json      packaging time, source storyboard summary, asset checks + SHA-256, warnings
 *     plan.json          compiled CuaActionPlan (every action passed the safety red lines)
 *     storyboard.json    normalized JianyingStoryboardSpec (workspace-relative paths)
 *     dry-run-report.json  result of one full `DryRunDriver` rehearsal, step by step
 *     RUN_LIVE_GUIDE.md  short Chinese operator guide: pre-flight checklist + resume instructions
 *
 * Nothing here touches the desktop, mouse or keyboard. Validation is strict: traversal segments,
 * `file://` URLs with dot segments, shell metacharacters, symlink/junction escapes and workspace
 * escapes are all refused before anything is written.
 */
import { createHash } from "node:crypto";
import { existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, realpathSync, statSync, writeFileSync } from "node:fs";
import { dirname, isAbsolute, join, relative, resolve as resolvePath, sep } from "node:path";
import { z } from "zod";
import { parseSrtCaptions, storyboardToJianyingInput, type StoryboardToJianyingResult } from "./adapter.js";
import { compileStoryboard, normalizePathForComparison, toLocalFilePath, verifyAssetPathWithinRoot, verifyExtraAssetPathWithinRoot } from "./compiler.js";
import { DryRunDriver } from "./driver.js";
import { computePlanHash, runPlan, type CheckpointStore } from "./runner.js";
import {
  CuaActionPlanSchema,
  JianyingStoryboardSpecSchema,
  RunReportSchema,
  type CuaActionPlan,
  type JianyingStoryboardSpec,
  type RunReport,
} from "./types.js";

export const BUNDLE_SCHEMA_VERSION = "1.0.0" as const;
export const BUNDLE_MANIFEST_FILENAME = "manifest.json";
export const BUNDLE_PLAN_FILENAME = "cua-plan.json";
export const BUNDLE_SPEC_FILENAME = "jianying-input.json";
export const BUNDLE_DRY_RUN_REPORT_FILENAME = "dry-run-report.json";
export const BUNDLE_CAPTIONS_FILENAME = "captions.srt";
export const BUNDLE_GUIDE_FILENAME = "使用说明-先看我.md";
/** Legacy filenames kept as aliases for callers that still read the pre-5-piece naming. */
export const LEGACY_BUNDLE_PLAN_FILENAME = "plan.json";
export const LEGACY_BUNDLE_SPEC_FILENAME = "storyboard.json";
export const LEGACY_BUNDLE_GUIDE_FILENAME = "RUN_LIVE_GUIDE.md";

export interface ExportJianyingBundleOptions {
  /** Director storyboard (JSON-compatible `DirectorStoryboard`). */
  storyboard: unknown;
  /** Absolute path to the talking-head main video. */
  mainVideoPath: string;
  /** beatId -> absolute path of that shot's rendered transparent overlay clip. */
  overlayFilesByShotId: Record<string, string>;
  /** Optional absolute SRT path; its cues become the caption copy verbatim. */
  srtPath?: string;
  /** Optional absolute BGM audio path (imported into the draft as an audio asset). */
  bgmPath?: string;
  /** Output directory for the self-contained bundle (must be a non-empty path). */
  outputDir: string;
  /**
   * Media root for containment checks. When omitted, the deepest common parent directory of all
   * supplied input assets is used. Every input must resolve (after realpath) inside this root.
   */
  workspaceRoot?: string;
  /** Storyboard id (defaults to a deterministic kebab-case id derived from the title). */
  id?: string;
  title?: string;
  saveAsTitle?: string;
  aspectRatio?: "16:9" | "9:16" | "1:1";
  fps?: number;
  durationMs?: number;
  captionSource?: "native" | "manual";
  captionStyleId?: string;
  captionPosition?: "bottom" | "top" | "center";
  captionFontSize?: number;
  captionColor?: string;
  maxOverlayTracks?: number;
  /** Optional assertion predicate evaluated against the dry-run report (default: report.ok). */
  dryRunAssert?: (report: RunReport) => boolean;
  /** Injectable clock for deterministic tests (defaults to Date.now). */
  clock?: () => number;
}

/** A media/extra file reference as recorded in the manifest. */
export interface BundleAssetCheck {
  assetId: string;
  kind: "video" | "audio" | "image" | "overlayVideo" | "subtitle";
  role: "mainVideo" | "bgm" | "overlay" | "srt" | "captions";
  /** Honest material status: `ready` = verified real file on disk; `missing` = absent, never faked. */
  status: "ready" | "missing";
  /** Path relative to the media workspace root (portable POSIX path). */
  path: string;
  /** Canonical local path on this machine at packaging time. */
  localPath: string;
  /** Real path after resolving symlinks/junctions. */
  realPath: string;
  exists: boolean;
  isRegularFile: boolean;
  bytes: number;
  sha256: string;
  /** False for assets intentionally omitted / reported as missing. */
  included: boolean;
  shotId?: string;
  /** For `missing` entries: why the material is absent. */
  reason?: string;
}

export interface BundleWarning {
  code: string;
  message: string;
  shotId?: string;
}

export interface BundleManifest {
  schemaVersion: typeof BUNDLE_SCHEMA_VERSION;
  bundleId: string;
  packagedAt: string;
  generator: { tool: "@milkfish/jianying-cua"; bundleVersion: string };
  source: {
    kind: "director";
    storyboardId: string;
    title: string;
    domainPack: string;
    paletteId: string;
    mode: string;
    durationMs: number;
    fps: number;
    aspectRatio: string;
    totalDirectorShots: number;
    mappedShots: number;
    excludedShotIds: string[];
    effectIds: string[];
    digitsPreserved: number;
  };
  /** Every material reference: verified `ready` files first, then honest `missing` entries. */
  assets: BundleAssetCheck[];
  /** Summary of material readiness (`allReady` is false whenever anything is missing). */
  materialStatus: {
    allReady: boolean;
    readyCount: number;
    missingCount: number;
    missingShotIds: string[];
  };
  warnings: BundleWarning[];
  missingAssets: Array<{ kind: string; shotId?: string; path?: string; reason: string }>;
  planSummary: {
    planId: string;
    assetCount: number;
    actionCount: number;
    phaseCounts: CuaActionPlan["phaseCounts"];
    planHash: string;
    draftTitle: string;
    safetyBoundaries: string[];
  };
  dryRun: {
    passed: boolean;
    driver: string;
    totalSteps: number;
    simulatedSteps: number;
    failedSteps: number;
    assertionsChecked: number;
  };
  files: Array<{ path: string; bytes: number; sha256: string }>;
  /** Integrity digests of the bundle's own files (all except manifest.json). */
  integrity: { algorithm: "sha256"; entries: Record<string, string>; bundleDigest: string };
}

export interface ExportJianyingBundleResult {
  outputDir: string;
  manifest: BundleManifest;
  plan: CuaActionPlan;
  spec: JianyingStoryboardSpec;
  dryRunReport: RunReport;
  adapter: StoryboardToJianyingResult;
  /** Human-readable captions SRT written to captions.srt (exact copy of the chosen cues). */
  captionsSrt: string;
  files: string[];
}

export const BundleManifestSchema = z
  .object({
    schemaVersion: z.literal(BUNDLE_SCHEMA_VERSION),
    bundleId: z.string().min(1),
    packagedAt: z.string().datetime({ offset: true }),
    generator: z.object({ tool: z.string().min(1), bundleVersion: z.string().min(1) }).strict(),
    source: z
      .object({
        kind: z.literal("director"),
        storyboardId: z.string().min(1),
        title: z.string().min(1),
        domainPack: z.string().min(1),
        paletteId: z.string().min(1),
        mode: z.string().min(1),
        durationMs: z.number().positive(),
        fps: z.number().positive(),
        aspectRatio: z.string().min(1),
        totalDirectorShots: z.number().int().nonnegative(),
        mappedShots: z.number().int().nonnegative(),
        excludedShotIds: z.array(z.string()),
        effectIds: z.array(z.string()),
        digitsPreserved: z.number().int().nonnegative(),
      })
      .strict(),
    assets: z.array(
      z
        .object({
          assetId: z.string().min(1),
          kind: z.enum(["video", "audio", "image", "overlayVideo", "subtitle"]),
          role: z.enum(["mainVideo", "bgm", "overlay", "srt", "captions"]),
          status: z.enum(["ready", "missing"]),
          path: z.string(),
          localPath: z.string(),
          realPath: z.string(),
          exists: z.boolean(),
          isRegularFile: z.boolean(),
          bytes: z.number().int().nonnegative(),
          sha256: z.union([z.string().regex(/^[0-9a-f]{64}$/), z.literal("")]),
          included: z.boolean(),
          shotId: z.string().optional(),
          reason: z.string().optional(),
        })
        .strict()
        .superRefine((asset, ctx) => {
          // Never let a missing material masquerade as verified.
          if (asset.status === "missing" && (asset.exists || asset.sha256.length > 0)) {
            ctx.addIssue({ code: "custom", message: `missing asset ${asset.assetId} must not carry exists=true or a sha256 digest` });
          }
          if (asset.status === "ready" && (!asset.exists || asset.sha256.length !== 64)) {
            ctx.addIssue({ code: "custom", message: `ready asset ${asset.assetId} must exist and carry a sha256 digest` });
          }
        }),
    ),
    materialStatus: z
      .object({
        allReady: z.boolean(),
        readyCount: z.number().int().nonnegative(),
        missingCount: z.number().int().nonnegative(),
        missingShotIds: z.array(z.string()),
      })
      .strict(),
    warnings: z.array(z.object({ code: z.string(), message: z.string(), shotId: z.string().optional() }).strict()),
    missingAssets: z.array(
      z.object({ kind: z.string(), shotId: z.string().optional(), path: z.string().optional(), reason: z.string() }).strict(),
    ),
    planSummary: z
      .object({
        planId: z.string().min(1),
        assetCount: z.number().int().nonnegative(),
        actionCount: z.number().int().nonnegative(),
        phaseCounts: z.record(z.unknown()),
        planHash: z.string().regex(/^[0-9a-f]{64}$/),
        draftTitle: z.string().min(1),
        safetyBoundaries: z.array(z.string()),
      })
      .strict(),
    dryRun: z
      .object({
        passed: z.boolean(),
        driver: z.string().min(1),
        totalSteps: z.number().int().nonnegative(),
        simulatedSteps: z.number().int().nonnegative(),
        failedSteps: z.number().int().nonnegative(),
        assertionsChecked: z.number().int().nonnegative(),
      })
      .strict(),
    files: z.array(z.object({ path: z.string().min(1), bytes: z.number().int().nonnegative(), sha256: z.string().regex(/^[0-9a-f]{64}$/) }).strict()),
    integrity: z
      .object({
        algorithm: z.literal("sha256"),
        entries: z.record(z.string().regex(/^[0-9a-f]{64}$/)),
        bundleDigest: z.string().regex(/^[0-9a-f]{64}$/),
      })
      .strict(),
  })
  .strict();

/** Raised when an input asset or path fails validation (missing, traversal, symlink escape, ...). */
export class BundleValidationError extends Error {
  readonly code = "VALIDATION_ERROR" as const;
  constructor(message: string) {
    super(message);
    this.name = "BundleValidationError";
  }
}

/* ----------------------------------------------------------------------------- */
/* Helpers                                                                       */
/* ----------------------------------------------------------------------------- */

function sha256Buffer(buffer: Buffer): string {
  return createHash("sha256").update(buffer).digest("hex");
}

function sha256Text(text: string): string {
  return createHash("sha256").update(text, "utf8").digest("hex");
}

function toPosix(p: string): string {
  return p.split(sep).join("/");
}

function realOrResolved(p: string): string {
  try {
    return existsSync(p) ? (typeof realpathSync.native === "function" ? realpathSync.native(p) : realpathSync(p)) : p;
  } catch {
    return p;
  }
}

/** Deepest directory that contains every given path (lexical, then realpath-normalized). */
function commonWorkspaceRoot(paths: string[]): string {
  const dirs = paths.map((p) => dirname(realOrResolved(p)));
  if (dirs.length === 0) return process.cwd();
  let common = dirs[0]!;
  for (const dir of dirs.slice(1)) {
    const a = normalizePathForComparison(common).split(/[\\/]/);
    const b = normalizePathForComparison(dir).split(/[\\/]/);
    const parts: string[] = [];
    for (let i = 0; i < Math.min(a.length, b.length); i += 1) {
      if (a[i] !== b[i]) break;
      parts.push(common.split(/[\\/]/)[i] ?? "");
    }
    // If the common prefix is just the drive letter, fall back to the drive root.
    common = parts.length === 0 ? common : parts.join(sep);
  }
  return common;
}

function realpathNativeSafe(target: string): string {
  return typeof realpathSync.native === "function" ? realpathSync.native(target) : realpathSync(target);
}

/**
 * Resolve an output path (directory or file) to its true location, following every existing
 * symlink / junction along the way, WITHOUT creating anything on disk.
 */
function realOrAncestorForOutput(target: string): string {
  const resolved = resolvePath(target);
  const tail: string[] = [];
  let cursor = resolved;
  while (true) {
    try {
      const real = realpathNativeSafe(cursor);
      return tail.length > 0 ? join(real, ...tail.reverse()) : real;
    } catch {
      // Not existing yet (or unreadable): walk up to the deepest existing ancestor.
    }
    const parent = dirname(cursor);
    if (parent === cursor) return resolved;
    tail.push(cursor.slice(parent.length).replace(/^[\\/]+/, ""));
    cursor = parent;
  }
}

function isSameOrInside(parent: string, child: string): boolean {
  const p = normalizePathForComparison(parent).replace(/[\\/]+$/, "");
  const c = normalizePathForComparison(child).replace(/[\\/]+$/, "");
  if (p === c) return true;
  const rel = relative(p, c);
  return rel.length > 0 && !rel.startsWith("..") && !isAbsolute(rel);
}

/** Files this exporter may write into the bundle directory. */
export const BUNDLE_WRITTEN_FILENAMES = [
  BUNDLE_MANIFEST_FILENAME,
  BUNDLE_CAPTIONS_FILENAME,
  BUNDLE_SPEC_FILENAME,
  BUNDLE_PLAN_FILENAME,
  BUNDLE_DRY_RUN_REPORT_FILENAME,
  BUNDLE_GUIDE_FILENAME,
] as const;

/**
 * Validate that `outputDir` can be used as a bundle destination:
 *  - non-empty, not the current working directory;
 *  - no `..` traversal segments in the raw string (absolute paths only);
 *  - the path must not be (or resolve through) a symlink / junction: every existing path segment
 *    from the filesystem root to the target must have its realpath equal to its lexical path;
 *  - the target must not be a file (unless it is one of our own bundle files, which would mean
 *    outputDir points at a file rather than a directory);
 *  - an existing bundle directory may only contain files this exporter owns (never clobber
 *    unrelated files such as a user's video or another project).
 */
function assertOutputDirIsSafe(outputDir: string): void {
  if (typeof outputDir !== "string" || outputDir.trim().length === 0) {
    throw new BundleValidationError("outputDir is required and must be a non-empty path.");
  }
  if (outputDir !== outputDir.trim()) throw new BundleValidationError("outputDir has leading/trailing whitespace.");
  if (outputDir.includes("..")) throw new BundleValidationError("outputDir must not contain '..' traversal segments.");
  if (/[\u0000-\u001f<>|"?;]|\$\{|\$\(|['`]/.test(outputDir)) throw new BundleValidationError("outputDir contains unsafe characters.");
  const resolved = resolvePath(outputDir);
  const root = resolvePath(process.cwd());
  const rel = relative(root, resolved);
  if (rel === "") throw new BundleValidationError("outputDir must not be the current working directory.");

  // Walk every existing segment from the filesystem root; any symlink/junction makes the
  // realpath differ from the lexical path and is refused (read AND write stay in the real tree).
  const real = realOrAncestorForOutput(resolved);
  if (normalizePathForComparison(real) !== normalizePathForComparison(resolved)) {
    throw new BundleValidationError(
      `outputDir resolves through a symlink/junction (${resolved} -> ${real}); refusing to write outside the chosen directory.`,
    );
  }
  if (existsSync(resolved)) {
    const stats = statSync(resolved);
    if (!stats.isDirectory()) throw new BundleValidationError(`outputDir exists and is not a directory: ${resolved}`);
    const existing = readdirSync(resolved);
    const allowed = new Set<string>(BUNDLE_WRITTEN_FILENAMES);
    const foreign = existing.filter((name) => !allowed.has(name));
    if (foreign.length > 0) {
      throw new BundleValidationError(
        `outputDir already contains files this exporter does not own (${foreign.slice(0, 5).join(", ")}); choose a dedicated empty directory.`,
      );
    }
    for (const name of existing) {
      const entry = join(resolved, name);
      let lstats: ReturnType<typeof lstatSync>;
      try {
        lstats = lstatSync(entry);
      } catch {
        throw new BundleValidationError(`outputDir entry '${name}' cannot be inspected; refusing to write.`);
      }
      if (lstats.isSymbolicLink() || !lstats.isFile()) {
        throw new BundleValidationError(`outputDir contains a non-regular entry '${name}'; refusing to write.`);
      }
    }
  }
}

/* ----------------------------------------------------------------------------- */
/* Dry-run manifest + local checkpoint store                                     */
/* ----------------------------------------------------------------------------- */

class MemoryStore implements CheckpointStore {
  readonly checkpoints = new Map<string, unknown>();
  async load(planId: string, runId: string): Promise<undefined> {
    void planId;
    void runId;
    return undefined;
  }
  async save(checkpoint: unknown): Promise<void> {
    void checkpoint;
    this.checkpoints.set("last", checkpoint);
  }
}

function countAssertions(report: RunReport): number {
  let total = 0;
  for (const step of report.steps) total += step.preconditionsChecked.length + step.postconditionsChecked.length;
  return total;
}

/* ----------------------------------------------------------------------------- */
/* Guide                                                                         */
/* ----------------------------------------------------------------------------- */

/** Render a human-readable SRT from the exact caption cues chosen for the bundle (verbatim copy). */
export function renderSrtCaptions(captions: ReadonlyArray<{ text: string; startMs: number; endMs: number }>): string {
  const pad = (value: number, width: number): string => String(value).padStart(width, "0");
  const time = (ms: number): string => {
    const safe = Math.max(0, Math.round(ms));
    return `${pad(Math.floor(safe / 3600000), 2)}:${pad(Math.floor((safe % 3600000) / 60000), 2)}:${pad(Math.floor((safe % 60000) / 1000), 2)},${pad(safe % 1000, 3)}`;
  };
  const blocks = captions.map((caption, index) => `${index + 1}\n${time(caption.startMs)} --> ${time(caption.endMs)}\n${caption.text}`);
  return blocks.length > 0 ? `${blocks.join("\n\n")}\n` : "";
}

/**
 * 大白话中文使用说明（≤ 30 行）：素材齐不齐、手动拖入法、安全干跑 / 实机预检法。
 * Never exceeds 30 lines — callers (and tests) rely on that ceiling.
 */
export function renderLiveGuide(input: {
  plan: CuaActionPlan;
  manifest: Pick<BundleManifest, "bundleId" | "warnings" | "missingAssets"> & { materialStatus?: BundleManifest["materialStatus"] };
  spec: Pick<JianyingStoryboardSpec, "id" | "fps" | "durationMs" | "aspectRatio">;
}): string {
  const { plan, manifest, spec } = input;
  const lines: string[] = [];
  lines.push(`# 使用说明 · 先看我（${plan.draftTitle}）`);
  lines.push("");
  lines.push(`- 包：${manifest.bundleId} · 分镜 ${plan.storyboardId} · ${plan.actions.length} 步 · ${spec.aspectRatio} / ${spec.fps}fps / ${spec.durationMs}ms`);
  const readyCount = manifest.materialStatus?.readyCount ?? 0;
  const missingCount = manifest.materialStatus?.missingCount ?? manifest.missingAssets.length;
  lines.push(`- 素材状态：${missingCount === 0 ? "全部就绪（ready）" : `${readyCount} 项就绪、${missingCount} 项缺失（missing）`}，详见 manifest.json 的 assets[].status`);
  lines.push("- 本包 5 件套：captions.srt（可直接拖进剪映的字幕）、jianying-input.json（剪映输入）、cua-plan.json（动作计划）、dry-run-report.json（干跑结果）、manifest.json（素材核验）");
  lines.push("");
  lines.push("## 先看素材齐不齐");
  lines.push("");
  if (manifest.missingAssets.length === 0 && manifest.warnings.length === 0) {
    lines.push("- 所有原片与透明动效都已核验为真实文件（ready），未发现缺素材告警。");
  } else {
    const missingShotIds = (manifest.materialStatus?.missingShotIds ?? []).slice(0, 4);
    lines.push(`- 有 ${missingCount} 项缺失：${manifest.missingAssets.slice(0, 3).map((m) => `${m.kind}${m.shotId ? `(${m.shotId})` : ""}`).join("、") || "见 manifest.json"}`);
    if (missingShotIds.length > 0) lines.push(`- 缺失镜头：${missingShotIds.join("、")}；manifest.json 里状态为 missing，未写入假路径`);
    lines.push("- 缺失的镜头不会出现在动作计划里，请补渲染后再重新打包。");
  }
  lines.push("");
  lines.push("## 手动拖入剪映（不想跑自动装配时）");
  lines.push("");
  lines.push("- 打开剪映新建草稿 → 导入原片放主轨 → 把 captions.srt 直接拖到时间轴生成字幕；透明动效按 jianying-input.json 的 overlayTrackIndex 叠到对应画中画轨。");
  lines.push("");
  lines.push("## 安全干跑 / 实机预检");
  lines.push("");
  lines.push("- 本包只做了纯模拟干跑（未触碰任何桌面窗口、鼠标、键盘）。可再次核对：`node --import tsx packages/jianying-cua/src/cli.ts verify-bundle --bundle <本目录>`");
  lines.push("- 实机执行必须由宿主显式授权并给出自有窗口 ID：`execute --storyboard jianying-input.json --live --window-id <ID> --run-id <ID> --checkpoint-dir <目录>`");
  lines.push("- 没有 --live 或 --window-id 会被拒绝（退出码 3）；中断后用同一 --run-id 重跑即可从断点继续。");
  lines.push("- 安全红线：不点导出/付费弹窗、不删除已有草稿、不发破坏性快捷键、只在自有剪映窗口内操作。");
  lines.push("");
  return lines.join("\n");
}

/* ----------------------------------------------------------------------------- */
/* Export                                                                        */
/* ----------------------------------------------------------------------------- */

export async function exportJianyingBundle(options: ExportJianyingBundleOptions): Promise<ExportJianyingBundleResult> {
  if (!options || typeof options !== "object") throw new BundleValidationError("exportJianyingBundle requires an options object.");
  const clock = options.clock ?? (() => Date.now());
  const outputDir = resolvePath(options.outputDir ?? "");
  assertOutputDirIsSafe(options.outputDir);

  // Resolve the storyboard + media mapping first (pure) so validation errors surface before any write.
  let adapterPreview: StoryboardToJianyingResult;
  try {
    adapterPreview = storyboardToJianyingInput(options.storyboard, {
      id: options.id,
      title: options.title,
      saveAsTitle: options.saveAsTitle,
      aspectRatio: options.aspectRatio,
      fps: options.fps,
      durationMs: options.durationMs,
      captionSource: options.captionSource,
      captionStyleId: options.captionStyleId,
      captionPosition: options.captionPosition,
      captionFontSize: options.captionFontSize,
      captionColor: options.captionColor,
      mainVideoPath: options.mainVideoPath,
      overlayFilesByShotId: options.overlayFilesByShotId ?? {},
      ...(options.srtPath !== undefined ? { srtPath: options.srtPath } : {}),
      ...(options.bgmPath !== undefined ? { bgmPath: options.bgmPath } : {}),
      ...(options.maxOverlayTracks !== undefined ? { maxOverlayTracks: options.maxOverlayTracks } : {}),
    });
  } catch (error) {
    throw new BundleValidationError(error instanceof Error ? error.message : String(error));
  }

  // Determine the media workspace root (explicit, or the deepest common parent of supplied inputs).
  const inputPaths: string[] = [
    ...(options.mainVideoPath ? [options.mainVideoPath] : []),
    ...Object.values(options.overlayFilesByShotId ?? {}).filter((v): v is string => typeof v === "string" && v.length > 0),
    ...(options.srtPath ? [options.srtPath] : []),
    ...(options.bgmPath ? [options.bgmPath] : []),
  ];
  const workspaceRoot = options.workspaceRoot ? resolvePath(options.workspaceRoot) : commonWorkspaceRoot(inputPaths);

  // Validate every referenced input path (existence, regular file, extension, containment, symlink escape).
  const checks: BundleAssetCheck[] = [];
  const inspection = { skipExistenceCheck: false };
  let mainVideo: ReturnType<typeof verifyAssetPathWithinRoot>;
  let resolvedSrtPath: string | undefined;
  let resolvedBgmPath: string | undefined;
  let resolvedOverlayPaths: Record<string, string> = {};
  let srtCaptions: Array<{ id?: string; text: string; startMs: number; endMs: number }> | undefined;
  try {
    mainVideo = verifyAssetPathWithinRoot(options.mainVideoPath, "video", "mainVideoPath", workspaceRoot, inspection);
    const mainVideoBytes = readFileSync(mainVideo.realPath);
    checks.push({
      assetId: "main-video",
      kind: "video",
      role: "mainVideo",
      status: "ready",
      path: "",
      localPath: mainVideo.localPath,
      realPath: mainVideo.realPath,
      exists: true,
      isRegularFile: true,
      bytes: mainVideoBytes.length,
      sha256: sha256Buffer(mainVideoBytes),
      included: true,
    });

    // Overlays: only those that were actually mapped into the spec are required; missing ones stay reported.
    const mappedOverlayIds = adapterPreview.spec.shots.map((shot) => shot.shotId);
    for (const shotId of mappedOverlayIds) {
      const overlayPath = options.overlayFilesByShotId?.[shotId];
      if (overlayPath === undefined) continue; // placeholder mode; already reported as missing
      const verified = verifyAssetPathWithinRoot(overlayPath, "overlayVideo", `shot ${shotId} overlayClipPath`, workspaceRoot, inspection);
      resolvedOverlayPaths[shotId] = verified.localPath;
      const bytes = readFileSync(verified.realPath);
      checks.push({
        assetId: `overlay:${shotId}`,
        kind: "overlayVideo",
        role: "overlay",
        status: "ready",
        path: "",
        localPath: verified.localPath,
        realPath: verified.realPath,
        exists: true,
        isRegularFile: true,
        bytes: bytes.length,
        sha256: sha256Buffer(bytes),
        included: true,
        shotId,
      });
    }

    let srtCaptionsLocal: Array<{ id?: string; text: string; startMs: number; endMs: number }> | undefined;
    if (options.srtPath !== undefined) {
      const verified = verifyExtraAssetPathWithinRoot(options.srtPath, "srt", "srtPath", workspaceRoot, inspection);
      resolvedSrtPath = verified.localPath;
      const bytes = readFileSync(verified.realPath);
      try {
        srtCaptionsLocal = parseSrtCaptions(bytes.toString("utf8"));
      } catch (error) {
        throw new BundleValidationError(`Invalid srtPath '${options.srtPath}': ${error instanceof Error ? error.message : String(error)}`);
      }
      srtCaptions = srtCaptionsLocal;
      checks.push({
        assetId: "srt",
        kind: "subtitle",
        role: "srt",
        status: "ready",
        path: "",
        localPath: verified.localPath,
        realPath: verified.realPath,
        exists: true,
        isRegularFile: true,
        bytes: bytes.length,
        sha256: sha256Buffer(bytes),
        included: true,
      });
    }

    if (options.bgmPath !== undefined) {
      const verified = verifyAssetPathWithinRoot(options.bgmPath, "audio", "bgmPath", workspaceRoot, inspection);
      resolvedBgmPath = verified.localPath;
      const bytes = readFileSync(verified.realPath);
      checks.push({
        assetId: "main-audio",
        kind: "audio",
        role: "bgm",
        status: "ready",
        path: "",
        localPath: verified.localPath,
        realPath: verified.realPath,
        exists: true,
        isRegularFile: true,
        bytes: bytes.length,
        sha256: sha256Buffer(bytes),
        included: true,
      });
    }
  } catch (error) {
    if (error instanceof BundleValidationError) throw error;
    throw new BundleValidationError(error instanceof Error ? error.message : String(error));
  }

  // 4. Compile the ABSOLUTE spec against the real FS (so existence + containment gates run), then
  //    produce the portable spec with workspace-relative POSIX paths for the bundle files.
  let absoluteAdapter: StoryboardToJianyingResult;
  let adapter: StoryboardToJianyingResult;
  try {
    absoluteAdapter = storyboardToJianyingInput(options.storyboard, {
      id: options.id ?? adapterPreview.spec.id,
      title: options.title ?? adapterPreview.spec.title,
      saveAsTitle: options.saveAsTitle,
      aspectRatio: options.aspectRatio ?? adapterPreview.spec.aspectRatio,
      fps: options.fps ?? adapterPreview.spec.fps,
      durationMs: options.durationMs,
      captionSource: options.captionSource,
      captionStyleId: options.captionStyleId,
      captionPosition: options.captionPosition,
      captionFontSize: options.captionFontSize,
      captionColor: options.captionColor,
      mainVideoPath: options.mainVideoPath,
      overlayFilesByShotId: options.overlayFilesByShotId ?? {},
      resolvedMainVideoPath: mainVideo.localPath,
      resolvedOverlayPaths,
      resolvedBgmPath,
      ...(options.maxOverlayTracks !== undefined ? { maxOverlayTracks: options.maxOverlayTracks } : {}),
      ...(options.srtPath !== undefined ? { srtPath: resolvedSrtPath } : {}),
      ...(options.bgmPath !== undefined ? { bgmPath: resolvedBgmPath } : {}),
      ...(srtCaptions !== undefined ? { captions: srtCaptions } : {}),
    });
    adapter = storyboardToJianyingInput(options.storyboard, {
      id: absoluteAdapter.spec.id,
      title: absoluteAdapter.spec.title,
      saveAsTitle: options.saveAsTitle,
      aspectRatio: absoluteAdapter.spec.aspectRatio,
      fps: absoluteAdapter.spec.fps,
      durationMs: options.durationMs,
      captionSource: options.captionSource,
      captionStyleId: options.captionStyleId,
      captionPosition: options.captionPosition,
      captionFontSize: options.captionFontSize,
      captionColor: options.captionColor,
      mainVideoPath: options.mainVideoPath,
      overlayFilesByShotId: options.overlayFilesByShotId ?? {},
      resolvedMainVideoPath: mainVideo.localPath,
      resolvedOverlayPaths,
      resolvedBgmPath,
      workspaceRoot,
      ...(options.maxOverlayTracks !== undefined ? { maxOverlayTracks: options.maxOverlayTracks } : {}),
      ...(options.srtPath !== undefined ? { srtPath: resolvedSrtPath } : {}),
      ...(options.bgmPath !== undefined ? { bgmPath: resolvedBgmPath } : {}),
      ...(srtCaptions !== undefined ? { captions: srtCaptions } : {}),
    });
  } catch (error) {
    throw new BundleValidationError(error instanceof Error ? error.message : String(error));
  }

  const plan = compileStoryboard(absoluteAdapter.spec, { workspaceRoot });
  const spec = JianyingStoryboardSpecSchema.parse(adapter.spec);

  // 5. Backfill the manifest paths now that the spec/plan paths are known.
  //    manifest.assets[*].path is the workspace-relative POSIX path (portable provenance);
  //    localPath/realPath keep the absolute machine paths used by cua-plan.json.
  const relPosix = (p: string): string => toPosix(relative(workspaceRoot, p));
  for (const check of checks) {
    check.path = relPosix(check.localPath);
    check.status = check.included ? "ready" : "missing";
  }

  // Honestly list every missing material reference (excluded overlays, failed lookups) so the
  // manifest never hides a gap and never presents a synthetic path as verified.
  const knownShotIds = new Set(checks.filter((c) => c.shotId).map((c) => c.shotId));
  for (const missing of adapter.missingAssets) {
    if (missing.shotId !== undefined && knownShotIds.has(missing.shotId)) continue;
    // Only record paths that were actually supplied by the caller (never invent one).
    const suppliedPath = missing.kind === "overlay" && missing.shotId !== undefined ? options.overlayFilesByShotId[missing.shotId] : missing.path;
    const missingPath = suppliedPath !== undefined && suppliedPath.trim().length > 0 ? relPosix(toLocalFilePath(suppliedPath)) : "";
    checks.push({
      assetId: `missing:${missing.kind}${missing.shotId ? `:${missing.shotId}` : ""}`,
      kind: missing.kind === "overlay" ? "overlayVideo" : missing.kind === "srt" ? "subtitle" : "audio",
      role: missing.kind === "overlay" ? "overlay" : missing.kind === "srt" ? "srt" : "bgm",
      status: "missing",
      path: missingPath,
      localPath: missingPath,
      realPath: missingPath,
      exists: false,
      isRegularFile: false,
      bytes: 0,
      sha256: "",
      included: false,
      ...(missing.shotId !== undefined ? { shotId: missing.shotId } : {}),
      reason: missing.reason,
    });
  }

  // Captions SRT: the exact cues chosen for this bundle, always written as captions.srt.
  // Caption readiness counts as a `ready` reference entry only when a real source cue was chosen
  // (transcript or SRT input); an empty fallback is reported as missing instead of pretending.
  const captionsSrt = renderSrtCaptions(adapter.captions);
  const hasCaptionCoverage = adapter.captions.length > 0;
  const captionsEntry: BundleAssetCheck | undefined = hasCaptionCoverage
    ? undefined
    : {
        assetId: "captions:srt",
        kind: "subtitle",
        role: "captions",
        status: "missing",
        path: BUNDLE_CAPTIONS_FILENAME,
        localPath: BUNDLE_CAPTIONS_FILENAME,
        realPath: BUNDLE_CAPTIONS_FILENAME,
        exists: false,
        isRegularFile: false,
        bytes: 0,
        sha256: "",
        included: false,
        reason: "no caption cues were available from the SRT input or the transcript",
      };
  if (captionsEntry) checks.push(captionsEntry);
  if (hasCaptionCoverage && !checks.some((c) => c.role === "captions")) {
    checks.push({
      assetId: "captions:srt",
      kind: "subtitle",
      role: "captions",
      status: "ready",
      path: BUNDLE_CAPTIONS_FILENAME,
      localPath: BUNDLE_CAPTIONS_FILENAME,
      realPath: BUNDLE_CAPTIONS_FILENAME,
      exists: true,
      isRegularFile: true,
      bytes: Buffer.byteLength(captionsSrt, "utf8"),
      sha256: sha256Text(captionsSrt),
      included: true,
    });
  }

  // Material readiness summary (honest ready vs missing).
  const readyAssets = checks.filter((c) => c.status === "ready");
  const missingAssets = checks.filter((c) => c.status === "missing");
  const materialStatus: BundleManifest["materialStatus"] = {
    allReady: missingAssets.length === 0,
    readyCount: readyAssets.length,
    missingCount: missingAssets.length,
    missingShotIds: [...new Set(missingAssets.filter((c) => c.shotId !== undefined).map((c) => c.shotId!))],
  };

  // One full dry-run rehearsal: pure in-memory simulation, no desktop input.
  const driver = new DryRunDriver({ sessionId: `bundle-dry-run-${adapter.spec.id}` });
  const store = new MemoryStore();
  const dryRunReport = await runPlan(plan, driver, {
    runId: `bundle-dry-run-${adapter.spec.id}`,
    timeoutMs: 5000,
    store,
    clock,
  });
  const dryRunPassed = dryRunReport.ok && (options.dryRunAssert ? options.dryRunAssert(dryRunReport) : true);

  // Compose the guide + manifest; integrity covers every other bundle file.
  const specPath = join(outputDir, BUNDLE_SPEC_FILENAME);
  const planPath = join(outputDir, BUNDLE_PLAN_FILENAME);
  const reportPath = join(outputDir, BUNDLE_DRY_RUN_REPORT_FILENAME);
  const guidePath = join(outputDir, BUNDLE_GUIDE_FILENAME);
  const captionsPath = join(outputDir, BUNDLE_CAPTIONS_FILENAME);
  const manifestPath = join(outputDir, BUNDLE_MANIFEST_FILENAME);

  const specJson = JSON.stringify(adapter.spec, null, 2);
  const planJson = JSON.stringify(plan, null, 2);
  const reportJson = JSON.stringify(dryRunReport, null, 2);

  const manifestWarnings: BundleWarning[] = adapter.warnings.map((w) => ({ code: w.code, message: w.message, ...(w.shotId ? { shotId: w.shotId } : {}) }));
  const guide = renderLiveGuide({
    plan,
    spec: adapter.spec,
    manifest: {
      bundleId: `${adapter.spec.id}@${BUNDLE_SCHEMA_VERSION}`,
      warnings: manifestWarnings,
      missingAssets: adapter.missingAssets,
      materialStatus,
    },
  });

  // Exactly the 5-piece set (plus the plain-language guide).
  const fileContents: Array<{ name: string; content: string }> = [
    { name: BUNDLE_CAPTIONS_FILENAME, content: captionsSrt },
    { name: BUNDLE_SPEC_FILENAME, content: specJson },
    { name: BUNDLE_PLAN_FILENAME, content: planJson },
    { name: BUNDLE_DRY_RUN_REPORT_FILENAME, content: reportJson },
    { name: BUNDLE_GUIDE_FILENAME, content: guide },
  ];

  const fileDigests = fileContents.map((f) => {
    const bytes = Buffer.from(f.content, "utf8");
    return { path: f.name, bytes: bytes.length, sha256: sha256Buffer(bytes) };
  });

  const entries: Record<string, string> = {};
  for (const file of fileDigests) entries[file.path] = file.sha256;
  const bundleDigest = sha256Text(JSON.stringify(Object.keys(entries).sort().map((k) => [k, entries[k]])));

  const lenientDigitsSource = (options.storyboard as { shots?: unknown[] }).shots;
  const digitsPreserved = (JSON.stringify(lenientDigitsSource ?? []).match(/\d+(?:\.\d+)?/g) ?? []).length;

  const manifest: BundleManifest = {
    schemaVersion: BUNDLE_SCHEMA_VERSION,
    bundleId: `${adapter.spec.id}@${BUNDLE_SCHEMA_VERSION}`,
    packagedAt: new Date(clock()).toISOString(),
    generator: { tool: "@milkfish/jianying-cua", bundleVersion: BUNDLE_SCHEMA_VERSION },
    source: {
      kind: "director",
      storyboardId: adapter.spec.id,
      title: adapter.spec.title,
      domainPack: String((options.storyboard as { domainPack?: unknown }).domainPack ?? "unknown"),
      paletteId: String((options.storyboard as { paletteId?: unknown }).paletteId ?? "unknown"),
      mode: String((options.storyboard as { mode?: unknown }).mode ?? "unknown"),
      durationMs: adapter.spec.durationMs,
      fps: adapter.spec.fps,
      aspectRatio: adapter.spec.aspectRatio,
      totalDirectorShots: (options.storyboard as { shots?: unknown[] }).shots?.length ?? 0,
      mappedShots: adapter.mappedShots.length,
      excludedShotIds: adapter.excludedShotIds,
      effectIds: [...new Set(adapter.mappedShots.map((s) => s.effectId))],
      digitsPreserved,
    },
    assets: checks,
    materialStatus,
    warnings: manifestWarnings,
    missingAssets: adapter.missingAssets,
    planSummary: {
      planId: plan.storyboardId,
      assetCount: Object.keys(plan.assets).length,
      actionCount: plan.actions.length,
      phaseCounts: plan.phaseCounts,
      planHash: computePlanHash(plan),
      draftTitle: plan.draftTitle,
      safetyBoundaries: plan.safetyBoundaries,
    },
    dryRun: {
      passed: dryRunPassed,
      driver: dryRunReport.driver,
      totalSteps: dryRunReport.totalActions,
      simulatedSteps: dryRunReport.steps.filter((s) => s.status === "simulated" || s.status === "completed").length,
      failedSteps: dryRunReport.steps.filter((s) => s.status === "failed" || s.status === "blocked").length,
      assertionsChecked: countAssertions(dryRunReport),
    },
    files: fileDigests,
    integrity: { algorithm: "sha256", entries, bundleDigest },
  };
  void specPath;
  void planPath;
  void reportPath;
  void guidePath;
  void captionsPath;

  // Write the bundle: create the dir, then write each file.
  mkdirSync(outputDir, { recursive: true });
  for (const f of fileContents) writeFileSync(join(outputDir, f.name), f.content, "utf8");
  writeFileSync(manifestPath, JSON.stringify(manifest, null, 2), "utf8");

  return {
    outputDir,
    manifest,
    plan,
    spec,
    dryRunReport,
    adapter,
    captionsSrt,
    files: [BUNDLE_MANIFEST_FILENAME, BUNDLE_CAPTIONS_FILENAME, BUNDLE_SPEC_FILENAME, BUNDLE_PLAN_FILENAME, BUNDLE_DRY_RUN_REPORT_FILENAME, BUNDLE_GUIDE_FILENAME],
  };
}

/* ----------------------------------------------------------------------------- */
/* Verification                                                                  */
/* ----------------------------------------------------------------------------- */

export interface BundleFileIssue {
  code:
    | "MISSING_FILE"
    | "INVALID_JSON"
    | "SCHEMA_ERROR"
    | "INTEGRITY_MISMATCH"
    | "MANIFEST_MISMATCH"
    | "DRY_RUN_FAILED"
    | "GUIDE_TOO_LONG"
    /** A machine-checkable claim (asset ready / local file / digest) does not hold on re-check. */
    | "MATERIAL_UNVERIFIED"
    /** A manifest entry marked `ready` points at a file that is absent on this machine. */
    | "MATERIAL_MISSING"
    /** The requested bundle directory itself is malformed (traversal / unsafe characters). */
    | "INVALID_PATH";
  file: string;
  message: string;
}

export interface VerifyBundleResult {
  ok: boolean;
  bundleDir: string;
  issues: BundleFileIssue[];
  manifest?: BundleManifest;
  plan?: CuaActionPlan;
  spec?: JianyingStoryboardSpec;
  dryRunReport?: RunReport;
}

/**
 * Verify a bundle directory on disk without touching the desktop: all five files must exist,
 * every JSON must be schema-valid, SHA-256 digests must match the manifest, the plan must be the
 * one recorded in the manifest, and the dry-run report must be a complete successful rehearsal.
 */
export function verifyJianyingBundle(bundleDir: string): VerifyBundleResult {
  if (typeof bundleDir !== "string" || bundleDir.trim().length === 0) {
    return { ok: false, bundleDir: "", issues: [{ code: "INVALID_PATH", file: "", message: "bundleDir is required" }] };
  }
  // Reads must stay inside the requested directory too: refuse raw `..` traversal and unsafe chars.
  if (bundleDir.includes("..") || /[\u0000-\u001f<>|"?;]|\$\{|\$\(|['`]/.test(bundleDir)) {
    return {
      ok: false,
      bundleDir,
      issues: [{ code: "INVALID_PATH", file: "", message: "bundleDir must not contain '..' traversal segments or unsafe characters" }],
    };
  }
  const dir = resolvePath(bundleDir);
  const issues: BundleFileIssue[] = [];

  // Reads must stay inside the requested real directory too: a junction/symlink (or any path
  // segment resolving outside the lexical path) would make us read files from another location.
  if (existsSync(dir)) {
    const dirReal = normalizePathForComparison(realOrResolved(dir));
    if (dirReal !== normalizePathForComparison(dir)) {
      return {
        ok: false,
        bundleDir: dir,
        issues: [
          {
            code: "MISSING_FILE",
            file: BUNDLE_MANIFEST_FILENAME,
            message: `bundleDir resolves through a symlink/junction (${dir} -> ${realOrResolved(dir)}); refusing to read outside the requested directory`,
          },
        ],
      };
    }
  }
  const read = (name: string): Buffer | undefined => {
    const p = join(dir, name);
    try {
      // The target entry itself must not be a symlink/junction redirecting the read elsewhere.
      if (existsSync(p)) {
        const entryReal = normalizePathForComparison(realOrResolved(p));
        if (entryReal !== normalizePathForComparison(p)) {
          issues.push({ code: "MISSING_FILE", file: name, message: `bundle file '${name}' resolves through a symlink/junction; refusing to read` });
          return undefined;
        }
      }
      return readFileSync(p);
    } catch {
      issues.push({ code: "MISSING_FILE", file: name, message: `bundle file '${name}' is missing or unreadable` });
      return undefined;
    }
  };

  const manifestBuf = read(BUNDLE_MANIFEST_FILENAME);
  if (!manifestBuf) return { ok: false, bundleDir: dir, issues };
  let manifestRaw: unknown;
  try {
    manifestRaw = JSON.parse(manifestBuf.toString("utf8"));
  } catch (error) {
    issues.push({ code: "INVALID_JSON", file: BUNDLE_MANIFEST_FILENAME, message: error instanceof Error ? error.message : String(error) });
    return { ok: false, bundleDir: dir, issues };
  }
  const manifestParsed = BundleManifestSchema.safeParse(manifestRaw);
  if (!manifestParsed.success) {
    issues.push({ code: "SCHEMA_ERROR", file: BUNDLE_MANIFEST_FILENAME, message: manifestParsed.error.message });
    return { ok: false, bundleDir: dir, issues };
  }
  const manifest: BundleManifest = manifestParsed.data as BundleManifest;

  const expectedFiles = [
    BUNDLE_CAPTIONS_FILENAME,
    BUNDLE_SPEC_FILENAME,
    BUNDLE_PLAN_FILENAME,
    BUNDLE_DRY_RUN_REPORT_FILENAME,
    BUNDLE_GUIDE_FILENAME,
  ];
  const buffers = new Map<string, Buffer>();
  for (const name of expectedFiles) {
    const buf = read(name);
    if (buf) buffers.set(name, buf);
  }

  // captions.srt must be a valid SRT and parse back into cues (the user can drag it into Jianying).
  // Parsed after `spec` is loaded below so cue counts can be compared.
  const captionsCheck = (specForCaptions: JianyingStoryboardSpec | undefined): void => {
    const captionsBuf = buffers.get(BUNDLE_CAPTIONS_FILENAME);
    if (!captionsBuf) return;
    const captionsText = captionsBuf.toString("utf8");
    try {
      const cues = parseSrtCaptions(captionsText);
      if (captionsText.trim().length > 0 && cues.length === 0) {
        issues.push({ code: "SCHEMA_ERROR", file: BUNDLE_CAPTIONS_FILENAME, message: "captions.srt contains no parseable cues" });
      }
      if (specForCaptions && cues.length !== specForCaptions.captions.length) {
        issues.push({
          code: "MANIFEST_MISMATCH",
          file: BUNDLE_CAPTIONS_FILENAME,
          message: `captions.srt has ${cues.length} cue(s) but the spec has ${specForCaptions.captions.length} caption(s)`,
        });
      }
    } catch (error) {
      issues.push({ code: "SCHEMA_ERROR", file: BUNDLE_CAPTIONS_FILENAME, message: error instanceof Error ? error.message : String(error) });
    }
  };

  // The guide must stay a short plain-language read (<= 30 lines per the product red line).
  const guideBuf = buffers.get(BUNDLE_GUIDE_FILENAME);
  if (guideBuf) {
    const guideLines = guideBuf.toString("utf8").replace(/\r\n?/g, "\n").replace(/\n+$/, "").split("\n");
    if (guideLines.length > 30) {
      issues.push({ code: "GUIDE_TOO_LONG", file: BUNDLE_GUIDE_FILENAME, message: `使用说明 has ${guideLines.length} lines (limit 30)` });
    }
  }

  // Material readiness must be internally consistent and must never label a missing asset as ready.
  const readyAssets = manifest.assets.filter((a) => a.status === "ready");
  const missingAssets = manifest.assets.filter((a) => a.status === "missing");
  if (manifest.materialStatus.readyCount !== readyAssets.length || manifest.materialStatus.missingCount !== missingAssets.length) {
    issues.push({
      code: "MANIFEST_MISMATCH",
      file: BUNDLE_MANIFEST_FILENAME,
      message: "materialStatus counts do not match assets[].status",
    });
  }
  if (manifest.materialStatus.allReady !== (missingAssets.length === 0)) {
    issues.push({ code: "MANIFEST_MISMATCH", file: BUNDLE_MANIFEST_FILENAME, message: "materialStatus.allReady is inconsistent with assets[].status" });
  }
  for (const asset of manifest.assets) {
    if (asset.status === "ready" && !asset.exists) {
      issues.push({ code: "MANIFEST_MISMATCH", file: BUNDLE_MANIFEST_FILENAME, message: `ready asset ${asset.assetId} is marked exists=false` });
    }
  }
  // The missingAssets list and the `missing` asset entries must describe the same gaps.
  const missingManifestCount = manifest.missingAssets.length;
  const missingEntriesCount = missingAssets.length;
  // A caption gap is reported only as a `missing` caption reference (missingAssets carries no caption kind),
  // so compare the non-caption subset exactly and allow caption references to add to the missing entries.
  const missingNonCaptionEntries = missingAssets.filter((a) => a.role !== "captions").length;
  if (missingNonCaptionEntries !== missingManifestCount) {
    issues.push({
      code: "MANIFEST_MISMATCH",
      file: BUNDLE_MANIFEST_FILENAME,
      message: `missingAssets (${missingManifestCount}) does not match non-caption missing asset entries (${missingNonCaptionEntries})`,
    });
  }
  if (missingEntriesCount < missingManifestCount) {
    issues.push({ code: "MANIFEST_MISMATCH", file: BUNDLE_MANIFEST_FILENAME, message: "missing asset entries are fewer than missingAssets" });
  }

  // Integrity: every entry in manifest.integrity.entries must match the file bytes on disk.
  for (const [name, digest] of Object.entries(manifest.integrity.entries)) {
    const buf = buffers.get(name);
    if (!buf) continue;
    const actual = sha256Buffer(buf);
    if (actual !== digest) {
      issues.push({ code: "INTEGRITY_MISMATCH", file: name, message: `sha256 mismatch: manifest=${digest} actual=${actual}` });
    }
  }
  // Also check manifest.files entries (sha256 + byte size) for completeness.
  for (const entry of manifest.files) {
    const buf = buffers.get(entry.path);
    if (!buf) continue;
    if (buf.length !== entry.bytes) {
      issues.push({ code: "INTEGRITY_MISMATCH", file: entry.path, message: `size mismatch: manifest=${entry.bytes} actual=${buf.length}` });
    }
    if (sha256Buffer(buf) !== entry.sha256) {
      issues.push({ code: "INTEGRITY_MISMATCH", file: entry.path, message: "sha256 mismatch against manifest.files" });
    }
  }

  let plan: CuaActionPlan | undefined;
  try {
    const parsed = CuaActionPlanSchema.safeParse(JSON.parse(buffers.get(BUNDLE_PLAN_FILENAME)?.toString("utf8") ?? ""));
    if (!parsed.success) {
      issues.push({ code: "SCHEMA_ERROR", file: BUNDLE_PLAN_FILENAME, message: parsed.error.message });
    } else {
      plan = parsed.data;
    }
  } catch (error) {
    issues.push({ code: "INVALID_JSON", file: BUNDLE_PLAN_FILENAME, message: error instanceof Error ? error.message : String(error) });
  }
  let spec: JianyingStoryboardSpec | undefined;
  try {
    spec = JianyingStoryboardSpecSchema.parse(JSON.parse(buffers.get(BUNDLE_SPEC_FILENAME)?.toString("utf8") ?? ""));
  } catch (error) {
    issues.push({ code: "SCHEMA_ERROR", file: BUNDLE_SPEC_FILENAME, message: error instanceof Error ? error.message : String(error) });
  }
  let report: RunReport | undefined;
  try {
    report = RunReportSchema.parse(JSON.parse(buffers.get(BUNDLE_DRY_RUN_REPORT_FILENAME)?.toString("utf8") ?? ""));
  } catch (error) {
    issues.push({ code: "SCHEMA_ERROR", file: BUNDLE_DRY_RUN_REPORT_FILENAME, message: error instanceof Error ? error.message : String(error) });
  }

  captionsCheck(spec);

  // ---------------------------------------------------------------------------
  // Material readiness: cross-check the manifest against the ACTUAL bundle content and the
  // REAL files on this machine. A forged `ready` entry must never verify:
  //   - ready entries need a real path (relative or absolute) and a 64-hex sha256;
  //   - the spec's references (main video, every overlay, optional bgm) must all be covered by
  //     ready entries, with exactly one entry per role/assetId — and NO extra ready entry may
  //     exist outside the spec/captions set;
  //   - localPath must resolve to the exact spec path under a known media root, its bytes+sha256
  //     must match the manifest, and a `ready` file absent on disk is reported as MATERIAL_MISSING;
  //   - the caption reference entry must mirror the real captions.srt file;
  //   - cua-plan.json's imported asset paths must be the same files the manifest verified.
  // ---------------------------------------------------------------------------
  const expectedRefs: Array<{ role: BundleAssetCheck["role"]; assetId: string; path?: string; shotId?: string; planAssetId: string }> = [];
  if (spec) {
    expectedRefs.push({ role: "mainVideo", assetId: "main-video", path: spec.mainVideoPath, planAssetId: "main-video" });
    for (const shot of spec.shots) {
      expectedRefs.push({ role: "overlay", assetId: `overlay:${shot.shotId}`, path: shot.overlayClipPath, shotId: shot.shotId, planAssetId: "" });
    }
    if (spec.mainAudioPath !== undefined) expectedRefs.push({ role: "bgm", assetId: "main-audio", path: spec.mainAudioPath, planAssetId: "main-audio" });
  }
  // Plan asset ids are derived from the spec order/track exactly the way the compiler names them.
  const PLAN_ASSET_ID_FOR_OVERLAY = (shotOrdinal: number, shotId: string): string => `overlay-${String(shotOrdinal).padStart(2, "0")}-${shotId}`;
  const orderedSpecShots = spec
    ? [...spec.shots].sort(
        (a, b) =>
          (a.startMs ?? 0) - (b.startMs ?? 0) ||
          (a.endMs ?? 0) - (b.endMs ?? 0) ||
          (a.overlayTrackIndex ?? 1) - (b.overlayTrackIndex ?? 1),
      )
    : [];
  orderedSpecShots.forEach((shot, ordinal) => {
    const ref = expectedRefs.find((r) => r.role === "overlay" && r.shotId === shot.shotId);
    if (ref) ref.planAssetId = PLAN_ASSET_ID_FOR_OVERLAY(ordinal + 1, shot.shotId);
  });

  // Media roots: every absolute directory the manifest recorded (parent of each ready file's
  // localPath, then its ancestors) is a candidate root for resolving the spec's relative paths.
  // Deriving the roots from the manifest itself means a forged manifest cannot pick a foreign
  // root: the resolved candidate must equal the recorded localPath exactly.
  const candidateRoots: string[] = [];
  const addRoot = (root: string): void => {
    const p = normalizePathForComparison(root);
    if (p.length > 0 && !candidateRoots.some((r) => normalizePathForComparison(r) === p)) candidateRoots.push(root);
  };
  for (const asset of manifest.assets) {
    if (asset.status !== "ready" || asset.role === "captions" || !isAbsolute(asset.localPath)) continue;
    let cursor = dirname(asset.localPath);
    for (let depth = 0; depth < 64; depth += 1) {
      addRoot(cursor);
      const parent = dirname(cursor);
      if (parent === cursor) break;
      cursor = parent;
    }
  }
  const resolveUnderRoot = (root: string, relativePath: string): string =>
    normalizePathForComparison(join(root, ...relativePath.replace(/\\/g, "/").split("/").filter((seg) => seg.length > 0 && seg !== ".")));

  const readyByAssetId = new Map<string, BundleAssetCheck[]>();
  for (const asset of readyAssets) {
    const list = readyByAssetId.get(asset.assetId) ?? [];
    list.push(asset);
    readyByAssetId.set(asset.assetId, list);
  }
  // Plan asset-id -> manifest asset-id (the plan uses its own naming, e.g. overlay-01-shotId).
  const manifestIdForPlanAssetId = new Map<string, string>();
  for (const ref of expectedRefs) manifestIdForPlanAssetId.set(ref.planAssetId, ref.assetId);
  for (const ref of expectedRefs) {
    const entries = readyByAssetId.get(ref.assetId) ?? [];
    if (entries.length !== 1) {
      issues.push({
        code: "MATERIAL_UNVERIFIED",
        file: BUNDLE_MANIFEST_FILENAME,
        message: `${ref.role} '${ref.assetId}' needs exactly one ready manifest entry (found ${entries.length})`,
      });
      continue;
    }
    const entry = entries[0]!;
    if (entry.role !== ref.role) {
      issues.push({
        code: "MANIFEST_MISMATCH",
        file: BUNDLE_MANIFEST_FILENAME,
        message: `ready entry '${ref.assetId}' has role '${entry.role}' but the spec expects '${ref.role}'`,
      });
    }
    if (ref.shotId !== undefined && entry.shotId !== ref.shotId) {
      issues.push({
        code: "MANIFEST_MISMATCH",
        file: BUNDLE_MANIFEST_FILENAME,
        message: `ready entry '${ref.assetId}' has shotId '${entry.shotId ?? "missing"}' but the spec expects '${ref.shotId}'`,
      });
    }
    // The manifest entry must be the SAME file as the spec reference:
    //   - `path` (portable, relative to the media root) must equal the spec path exactly;
    //   - the absolute `localPath` must equal the spec path when the spec path is absolute, or
    //     resolve to it under one of the known media roots when the spec path is relative;
    //   - the entry's recorded `realPath` must be the real location of that local file.
    const specPathNorm = normalizePathForComparison(toLocalFilePath(ref.path ?? ""));
    const entryPathNorm = normalizePathForComparison(entry.path);
    const localNorm = normalizePathForComparison(entry.localPath);
    if (entryPathNorm.length === 0 || entryPathNorm !== specPathNorm) {
      issues.push({
        code: "MANIFEST_MISMATCH",
        file: BUNDLE_MANIFEST_FILENAME,
        message: `ready entry '${ref.assetId}' path '${entry.path}' != spec path '${ref.path ?? ""}'`,
      });
      continue;
    }
    const specIsAbsolute = isAbsolute(toLocalFilePath(ref.path ?? ""));
    if (specIsAbsolute) {
      if (localNorm !== specPathNorm) {
        issues.push({
          code: "MANIFEST_MISMATCH",
          file: BUNDLE_MANIFEST_FILENAME,
          message: `ready entry '${ref.assetId}' localPath '${entry.localPath}' != absolute spec path '${ref.path ?? ""}'`,
        });
        continue;
      }
    } else {
      // Relative spec path: the absolute localPath must resolve to the same spec path under a
      // known media root (a manifest-recorded ancestor directory).
      let matchedRoot: string | undefined;
      for (const root of candidateRoots) {
        if (resolveUnderRoot(root, ref.path ?? "") === localNorm) {
          matchedRoot = root;
          break;
        }
      }
      if (matchedRoot === undefined) {
        issues.push({
          code: "MATERIAL_UNVERIFIED",
          file: BUNDLE_MANIFEST_FILENAME,
          message: `ready entry '${ref.assetId}' localPath '${entry.localPath}' cannot be resolved to spec path '${ref.path ?? ""}' under any known media root`,
        });
        continue;
      }
    }
    // The recorded realPath must be the real location of the recorded localPath.
    const actualReal = normalizePathForComparison(realOrResolved(toLocalFilePath(entry.localPath)));
    if (entry.realPath.trim().length > 0 && normalizePathForComparison(entry.realPath) !== actualReal) {
      issues.push({
        code: "MANIFEST_MISMATCH",
        file: BUNDLE_MANIFEST_FILENAME,
        message: `ready entry '${ref.assetId}' realPath '${entry.realPath}' != real location '${actualReal}' of '${entry.localPath}'`,
      });
    }
    if (plan && ref.planAssetId.length > 0) {
      const planPath = plan.assets[ref.planAssetId]?.path;
      if (planPath !== undefined) {
        if (normalizePathForComparison(planPath) !== normalizePathForComparison(entry.localPath) || normalizePathForComparison(planPath) !== localNorm) {
          issues.push({
            code: "MANIFEST_MISMATCH",
            file: BUNDLE_PLAN_FILENAME,
            message: `plan asset '${ref.planAssetId}' imports '${planPath}' but the manifest verifies '${entry.localPath}'`,
          });
        }
      }
    }
  }

  // Allowed ready ids: the spec references, the manifest's caption reference (`captions:srt`),
  // and the manifest's own source subtitle (`srt`) when an SRT input was supplied.
  const allowedReadyIds = new Set<string>([...expectedRefs.map((r) => r.assetId), "captions:srt", "srt"]);
  for (const asset of readyAssets) {
    if (!allowedReadyIds.has(asset.assetId)) {
      issues.push({
        code: "MATERIAL_UNVERIFIED",
        file: BUNDLE_MANIFEST_FILENAME,
        message: `ready entry '${asset.assetId}' is not referenced by the bundle (spec/captions)`,
      });
    }
  }

  // ---------------------------------------------------------------------------
  // cua-plan.json references: every asset the plan imports must be the same absolute file the
  // manifest verified (and carry the same asset id mapping). Also the plan's `assets` record
  // must agree with the spec path mapping before a manifest swap can hide behind the plan.
  // ---------------------------------------------------------------------------
  if (plan) {
    const manifestByAssetId = new Map<string, BundleAssetCheck>();
    for (const m of manifest.assets) if (m.status === "ready") manifestByAssetId.set(m.assetId, m);
    for (const action of plan.actions) {
      if (action.type !== "import_assets") continue;
      const planAssetId = typeof action.params.assetId === "string" ? action.params.assetId : undefined;
      const planPath = typeof action.params.path === "string" ? action.params.path : undefined;
      if (planAssetId === undefined || planPath === undefined) continue;
      const manifestAssetId = manifestIdForPlanAssetId.get(planAssetId) ?? planAssetId;
      const manifestEntry = manifestByAssetId.get(manifestAssetId);
      if (manifestEntry === undefined) {
        issues.push({
          code: "MANIFEST_MISMATCH",
          file: BUNDLE_PLAN_FILENAME,
          message: `plan imports asset '${planAssetId}' but no ready manifest entry exists for '${manifestAssetId}'`,
        });
        continue;
      }
      if (normalizePathForComparison(planPath) !== normalizePathForComparison(manifestEntry.localPath)) {
        issues.push({
          code: "MANIFEST_MISMATCH",
          file: BUNDLE_PLAN_FILENAME,
          message: `plan imports '${planPath}' for '${planAssetId}' but the manifest verifies '${manifestEntry.localPath}'`,
        });
      }
      // The agent should not proceed on a mismatch.
    }
  }

  // Reject a plan whose asset path differs from the absolute-path resolution of the spec as
  // well: the plan's asset paths must be absolute local paths (the spec's relative references
  // resolve against a known media root, or the spec path itself is already absolute).
  if (plan && spec) {
    const planPathMatchesSpec = (planPath: string | undefined, specPath: string): boolean => {
      if (planPath === undefined) return false;
      const p = normalizePathForComparison(planPath);
      const s = normalizePathForComparison(specPath);
      if (p === s) return true;
      if (isAbsolute(specPath)) return false;
      const localSpec = toLocalFilePath(specPath);
      for (const root of candidateRoots) {
        if (resolveUnderRoot(root, localSpec) === p) return true;
      }
      return false;
    };
    const planMain = plan.assets["main-video"]?.path;
    if (!planPathMatchesSpec(planMain, spec.mainVideoPath)) {
      issues.push({
        code: "MANIFEST_MISMATCH",
        file: BUNDLE_PLAN_FILENAME,
        message: `plan main-video path '${planMain ?? "missing"}' != spec mainVideoPath '${spec.mainVideoPath}'`,
      });
    }
    for (const shot of spec.shots) {
      const planAsset = Object.values(plan.assets).find((a) => a.kind === "overlayVideo" && a.assetId.endsWith(`-${shot.shotId}`));
      if (!planPathMatchesSpec(planAsset?.path, shot.overlayClipPath)) {
        issues.push({
          code: "MANIFEST_MISMATCH",
          file: BUNDLE_PLAN_FILENAME,
          message: `plan overlay path '${planAsset?.path ?? "missing"}' for '${shot.shotId}' != spec overlayClipPath '${shot.overlayClipPath}'`,
        });
      }
    }
    if (spec.mainAudioPath !== undefined) {
      const planAudio = plan.assets["main-audio"]?.path;
      if (!planPathMatchesSpec(planAudio, spec.mainAudioPath)) {
        issues.push({
          code: "MANIFEST_MISMATCH",
          file: BUNDLE_PLAN_FILENAME,
          message: `plan main-audio path '${planAudio ?? "missing"}' != spec mainAudioPath '${spec.mainAudioPath}'`,
        });
      }
    }
  }

  // Every `ready` entry must point at a real, readable file whose bytes/sha256 match the manifest.
  // Caption entries point at captions.srt inside the bundle; all other roles point at local files.
  for (const asset of readyAssets) {
    // The `srt` entry mirrors the caller's real SRT input (provenance); not a synthesized pseudo-SRT.
    if (asset.role === "captions") {
      const captionBuf = buffers.get(BUNDLE_CAPTIONS_FILENAME);
      if (!captionBuf) continue;
      const actualSha = sha256Buffer(captionBuf);
      if (asset.bytes !== captionBuf.length || asset.sha256 !== actualSha) {
        issues.push({
          code: "MATERIAL_UNVERIFIED",
          file: BUNDLE_MANIFEST_FILENAME,
          message: `captions entry '${asset.assetId}' does not match the bundled captions.srt bytes/sha256`,
        });
      }
      continue;
    }
    if (asset.sha256.length !== 64) {
      issues.push({ code: "MATERIAL_UNVERIFIED", file: BUNDLE_MANIFEST_FILENAME, message: `ready entry '${asset.assetId}' has no valid sha256 digest` });
      continue;
    }
    if (asset.path.trim().length === 0) {
      issues.push({ code: "MATERIAL_UNVERIFIED", file: BUNDLE_MANIFEST_FILENAME, message: `ready entry '${asset.assetId}' has no path` });
      continue;
    }
    // Re-verifying a `ready` entry against the real disk needs an absolute location on this
    // machine. The exporter always writes an absolute localPath; a manifest without one cannot be
    // re-verified, so it is refused instead of guessed against a relative path.
    const localCandidate = asset.localPath.trim();
    if (!isAbsolute(localCandidate)) {
      issues.push({
        code: "MATERIAL_UNVERIFIED",
        file: BUNDLE_MANIFEST_FILENAME,
        message: `ready entry '${asset.assetId}' has no absolute localPath; cannot re-verify the file on this machine`,
      });
      continue;
    }
    if (!existsSync(localCandidate)) {
      issues.push({
        code: "MATERIAL_MISSING",
        file: BUNDLE_MANIFEST_FILENAME,
        message: `ready entry '${asset.assetId}' points at '${localCandidate}' which does not exist on this machine`,
      });
      continue;
    }
    let stats: ReturnType<typeof statSync>;
    try {
      stats = statSync(localCandidate);
    } catch {
      issues.push({ code: "MATERIAL_UNVERIFIED", file: BUNDLE_MANIFEST_FILENAME, message: `ready entry '${asset.assetId}' cannot be stat'ed: '${localCandidate}'` });
      continue;
    }
    if (!stats.isFile()) {
      issues.push({ code: "MATERIAL_UNVERIFIED", file: BUNDLE_MANIFEST_FILENAME, message: `ready entry '${asset.assetId}' is not a regular file: '${localCandidate}'` });
      continue;
    }
    if (stats.size !== asset.bytes) {
      issues.push({
        code: "MATERIAL_UNVERIFIED",
        file: BUNDLE_MANIFEST_FILENAME,
        message: `ready entry '${asset.assetId}' size mismatch on disk: manifest=${asset.bytes} actual=${stats.size}`,
      });
      continue;
    }
    let actualSha: string;
    try {
      actualSha = sha256Buffer(readFileSync(localCandidate));
    } catch {
      issues.push({ code: "MATERIAL_UNVERIFIED", file: BUNDLE_MANIFEST_FILENAME, message: `ready entry '${asset.assetId}' cannot be read: '${localCandidate}'` });
      continue;
    }
    if (actualSha !== asset.sha256) {
      issues.push({
        code: "MATERIAL_UNVERIFIED",
        file: BUNDLE_MANIFEST_FILENAME,
        message: `ready entry '${asset.assetId}' sha256 mismatch on disk: manifest=${asset.sha256} actual=${actualSha}`,
      });
    }
  }

  if (plan) {
    const planHash = computePlanHash(plan);
    if (manifest.planSummary.planHash !== planHash) {
      issues.push({
        code: "MANIFEST_MISMATCH",
        file: BUNDLE_PLAN_FILENAME,
        message: `plan hash mismatch: manifest=${manifest.planSummary.planHash} actual=${planHash}`,
      });
    }
    if (manifest.planSummary.actionCount !== plan.actions.length) {
      issues.push({
        code: "MANIFEST_MISMATCH",
        file: BUNDLE_PLAN_FILENAME,
        message: `action count mismatch: manifest=${manifest.planSummary.actionCount} actual=${plan.actions.length}`,
      });
    }
    if (spec && spec.id !== plan.storyboardId) {
      issues.push({ code: "MANIFEST_MISMATCH", file: BUNDLE_SPEC_FILENAME, message: `spec id '${spec.id}' != plan storyboardId '${plan.storyboardId}'` });
    }
  }
  if (report) {
    if (!report.ok) issues.push({ code: "DRY_RUN_FAILED", file: BUNDLE_DRY_RUN_REPORT_FILENAME, message: "dry-run report is not ok" });
    if (report.totalActions !== report.steps.length) {
      issues.push({ code: "DRY_RUN_FAILED", file: BUNDLE_DRY_RUN_REPORT_FILENAME, message: "dry-run report steps do not cover every action" });
    }
    const bad = report.steps.filter((s) => s.status === "failed" || s.status === "blocked");
    if (bad.length > 0) {
      issues.push({ code: "DRY_RUN_FAILED", file: BUNDLE_DRY_RUN_REPORT_FILENAME, message: `dry-run has ${bad.length} failed/blocked step(s)` });
    }
    if (report.planId !== manifest.planSummary.planId) {
      issues.push({ code: "MANIFEST_MISMATCH", file: BUNDLE_DRY_RUN_REPORT_FILENAME, message: "dry-run report planId does not match manifest" });
    }
    if (manifest.dryRun.passed !== true) {
      issues.push({ code: "DRY_RUN_FAILED", file: BUNDLE_DRY_RUN_REPORT_FILENAME, message: "manifest records a failed dry-run" });
    }
  }
  // Recompute the self-integrity digest over the entries map.
  const recomputed = sha256Text(JSON.stringify(Object.keys(manifest.integrity.entries).sort().map((k) => [k, manifest.integrity.entries[k]])));
  if (manifest.integrity.bundleDigest !== recomputed) {
    issues.push({ code: "INTEGRITY_MISMATCH", file: BUNDLE_MANIFEST_FILENAME, message: "manifest integrity.bundleDigest is inconsistent with its entries" });
  }

  return { ok: issues.length === 0, bundleDir: dir, issues, manifest, plan, spec, dryRunReport: report };
}
