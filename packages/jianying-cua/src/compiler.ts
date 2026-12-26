/**
 * Storyboard -> deterministic, auditable CuaActionPlan compiler.
 *
 * Domain-agnostic on purpose: `domain` is metadata only. The compiler never branches on
 * finance-insurance vs ai-media; both produce the exact same phase pipeline and op structure.
 */
import { existsSync, realpathSync, statSync } from "node:fs";
import { basename, dirname, isAbsolute, join, relative, resolve as resolvePath } from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import {
  CUA_PHASE_ORDER,
  CompilerOptionsSchema,
  JianyingStoryboardSpecSchema,
  assertAssetPath,
  type Assertion,
  type CompilerOptionsInput,
  type CuaAction,
  type CuaActionPlan,
  type CuaPhase,
  type FocusCheck,
  type JianyingStoryboardSpec,
  type MediaKind,
  type RetryPolicy,
  type SafetyPolicy,
  type ShotRender,
  type TargetLocator,
  type TargetLocatorInput,
} from "./types.js";
import { assertActionSafety, defaultSafetyPolicy, SAFETY_BOUNDARY_DESCRIPTIONS } from "./safety.js";

export const COMPILER_VERSION = "1.0.0";

/** Focus policy shared by every action: only the Jianying window this run launched may receive input. */
export const JIANYING_FOCUS_CHECK: FocusCheck = {
  required: true,
  appName: "JianyingPro",
  windowTitlePattern: "剪映",
  mustBeOwnedWindow: true,
};

/** Mutating UI actions must NEVER blindly replay on TIMEOUT (outcome may already have landed). */
const RETRY_WRITE: RetryPolicy = { maxAttempts: 2, backoffMs: 250, retryOn: ["FOCUS_LOST"] };
const RETRY_READONLY: RetryPolicy = { maxAttempts: 3, backoffMs: 150, retryOn: ["TIMEOUT", "ELEMENT_NOT_FOUND", "FOCUS_LOST"] };
const RETRY_NONE: RetryPolicy = { maxAttempts: 1, backoffMs: 0, retryOn: [] };

const POLICY: SafetyPolicy = defaultSafetyPolicy();
const READONLY_POLICY: SafetyPolicy = defaultSafetyPolicy({ readonlyPhase: true });

function assertions(...items: Array<[Assertion["check"], string | undefined, string]>): Assertion[] {
  return items.map(([check, subject, description]) => ({ check, subject, description }));
}

interface ActionDraft {
  phase: CuaPhase;
  type: CuaAction["type"];
  title: string;
  description: string;
  params?: Record<string, unknown>;
  target?: TargetLocatorInput;
  preconditions: Assertion[];
  postconditions: Assertion[];
  retry: RetryPolicy;
  safety?: SafetyPolicy;
  /** Overrides the default owned-window focus check (only the launch action needs to opt out). */
  focusCheck?: FocusCheck;
}

class ActionCollector {
  private readonly actions: CuaAction[] = [];
  private readonly phaseCounters = new Map<CuaPhase, number>();

  add(draft: ActionDraft): void {
    const phaseIndex = this.phaseCounters.get(draft.phase) ?? 0;
    this.phaseCounters.set(draft.phase, phaseIndex + 1);
    const index = this.actions.length;
    const id = `${draft.phase}:${String(phaseIndex).padStart(2, "0")}`;
    const target = draft.target ? normalizeTarget(draft.target) : undefined;
    const action: CuaAction = {
      id,
      index,
      phase: draft.phase,
      type: draft.type,
      title: draft.title,
      description: draft.description,
      params: draft.params ?? {},
      ...(target ? { target } : {}),
      preconditions: draft.preconditions,
      postconditions: draft.postconditions,
      focusCheck: draft.focusCheck ?? JIANYING_FOCUS_CHECK,
      retry: draft.retry,
      safety: draft.safety ?? POLICY,
    };
    // Compile-time self-audit: never emit an action that the runner would refuse anyway.
    assertActionSafety(action);
    this.actions.push(action);
  }

  all(): CuaAction[] {
    return this.actions;
  }

  phaseCounts(): Record<CuaPhase, number> {
    return Object.fromEntries(CUA_PHASE_ORDER.map((p) => [p, this.phaseCounters.get(p) ?? 0])) as Record<CuaPhase, number>;
  }

  perPhaseCount(): number {
    return Math.max(...Array.from(this.phaseCounters.values()), 0);
  }

  nextPhaseIndex(phase: CuaPhase): number {
    return this.phaseCounters.get(phase) ?? 0;
  }

  /** How many actions were added at a phase so far. */
  indexOfPhase(phase: CuaPhase): number {
    return this.actions.filter((a) => a.phase === phase).length;
  }
}

/**
 * The timeline is a canvas (not a UIA control), so trim/drag edges use a window-relative
 * normalized rect: `x`/`y` are the (0..1) anchor inside the rect, `rect` is the timeline band.
 */
function timelineTrackTarget(track: string): TargetLocatorInput {
  return { kind: "coordinate", x: 0.5, y: 0.5, rect: { x: 0, y: 0.84, width: 1, height: 0.14 }, name: track };
}

function normalizeTarget(t: TargetLocatorInput): TargetLocator {
  const locator: TargetLocator = { kind: t.kind ?? "accessibility" };
  if (t.role !== undefined) locator.role = t.role;
  if (t.name !== undefined) locator.name = t.name;
  if (t.x !== undefined) locator.x = t.x;
  if (t.y !== undefined) locator.y = t.y;
  if (t.rect !== undefined) locator.rect = t.rect;
  return locator;
}

const unrefLocator: TargetLocatorInput = { kind: "accessibility", role: "button", name: "新建项目" };
const draftNameInput: TargetLocatorInput = { kind: "accessibility", role: "edit", name: "草稿名称" };
const confirmCreate: TargetLocatorInput = { kind: "accessibility", role: "button", name: "创建" };
const importButton: TargetLocatorInput = { kind: "accessibility", role: "button", name: "导入" };
const fileDialogConfirm: TargetLocatorInput = { kind: "accessibility", role: "button", name: "打开" };

/** Asset id scheme: deterministic, derived from the role + shot, independent of the domain. */
export const assetIdFor = {
  mainVideo: (): string => "main-video",
  mainAudio: (): string => "main-audio",
  overlay: (shotId: string, ordinal: number): string => `overlay-${String(ordinal).padStart(2, "0")}-${shotId}`,
} as const;

/** Draft title passed to Jianying's new-project dialog. Deterministic, with optional save date. */
export function draftTitleFor(spec: JianyingStoryboardSpec, saveDate?: string): string {
  const base = spec.saveAsTitle ?? spec.title;
  const stamp = saveDate ? `-${saveDate}` : "";
  // Jianying rejects some characters in project names; keep unicode letters/digits/space/dash.
  const safe = base.replace(/[\\/:*?"<>|\u0000-\u001f]/g, " ").replace(/\s+/g, " ").trim().slice(0, 96);
  return `${safe} · Milkfish${stamp}`;
}

/** Convert a millisecond timestamp to the nearest frame index, using String Math only (no Date). */
export function msToFrame(ms: number, fps: number): number {
  return Math.round((ms / 1000) * fps);
}

export interface ShotTiming {
  startMs: number;
  endMs: number;
}

/**
 * Resolve the on-timeline window of every shot, deterministically.
 *
 * - An explicit `startMs`/`endMs` on a shot always wins.
 * - Missing values fall back to an even split of `durationMs` across the shots, so the schema
 *   stays backwards-compatible with storyboards that only carry shot renders.
 */
export function resolveShotTimings(shots: readonly Pick<ShotRender, "shotId" | "startMs" | "endMs">[], durationMs: number): Map<string, ShotTiming> {
  if (!Number.isFinite(durationMs) || durationMs <= 0) {
    throw new Error(`durationMs must be a positive finite number (got ${String(durationMs)})`);
  }
  const timings = new Map<string, ShotTiming>();
  const count = shots.length;
  if (count === 0) return timings;
  const span = durationMs / count;
  shots.forEach((shot, ordinal) => {
    const defaultStart = Math.round(ordinal * span);
    const defaultEnd = ordinal === count - 1 ? durationMs : Math.round((ordinal + 1) * span);
    const startMs = shot.startMs ?? defaultStart;
    const fallbackSpan = Math.max(1, defaultEnd - defaultStart);
    const endMs = shot.endMs ?? Math.min(durationMs, startMs + fallbackSpan);
    if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || startMs < 0 || endMs <= startMs || endMs > durationMs) {
      throw new Error(
        `shot '${shot.shotId}' resolved to invalid timing [${startMs}, ${endMs}] for durationMs=${durationMs} (must satisfy 0 <= startMs < endMs <= durationMs)`,
      );
    }
    timings.set(shot.shotId, { startMs, endMs });
  });
  return timings;
}

/**
 * Overlay rows are shared resources: one row may host many shots sequentially, but two shots placed
 * on the same row must never overlap in time. (Sharing a row is explicitly allowed — only overlap is
 * refused.)
 */
export function assertNoOverlayTrackCollisions(
  shots: readonly Pick<ShotRender, "shotId" | "overlayTrackIndex">[],
  timings: Map<string, ShotTiming>,
): void {
  const byTrack = new Map<number, Array<ShotTiming & { shotId: string }>>();
  for (const shot of shots) {
    const timing = timings.get(shot.shotId);
    if (!timing) continue;
    if (!Number.isFinite(timing.startMs) || !Number.isFinite(timing.endMs) || timing.startMs < 0 || timing.endMs <= timing.startMs) {
      throw new Error(`shot '${shot.shotId}' has invalid timing [${timing.startMs}, ${timing.endMs}]`);
    }
    const track = shot.overlayTrackIndex ?? 1;
    const rows = byTrack.get(track) ?? [];
    rows.push({ shotId: shot.shotId, ...timing });
    byTrack.set(track, rows);
  }
  for (const [track, rows] of byTrack) {
    const sorted = [...rows].sort((a, b) => a.startMs - b.startMs || a.endMs - b.endMs || a.shotId.localeCompare(b.shotId));
    for (let i = 1; i < sorted.length; i += 1) {
      const previous = sorted[i - 1]!;
      const current = sorted[i]!;
      if (current.startMs < previous.endMs) {
        throw new Error(
          `overlay track ${track} has overlapping shots: '${previous.shotId}' [${previous.startMs}, ${previous.endMs}] ` +
            `and '${current.shotId}' [${current.startMs}, ${current.endMs}]`,
        );
      }
    }
  }
}

/** Convert a validated asset path (including file:// URLs) into a canonical local filesystem path. */
export function toLocalFilePath(pathValue: string): string {
  if (/^file:\/\//i.test(pathValue)) {
    return fileURLToPath(pathValue);
  }
  return pathValue;
}

function realpathNativeSafe(target: string): string {
  return typeof realpathSync.native === "function" ? realpathSync.native(target) : realpathSync(target);
}

/**
 * Resolve symlinks/Windows junctions along the deepest existing ancestor so containment checks
 * catch junction escapes even when the leaf file check is skipped.
 */
function resolveRealOrAncestor(inputPath: string): string {
  const resolved = resolvePath(inputPath);
  const tail: string[] = [];
  let cursor = resolved;
  while (true) {
    if (existsSync(cursor)) {
      const realBase = realpathNativeSafe(cursor);
      return tail.length > 0 ? join(realBase, ...tail.reverse()) : realBase;
    }
    const parent = dirname(cursor);
    if (parent === cursor) return resolved;
    tail.push(basename(cursor));
    cursor = parent;
  }
}

function normalizeForComparison(p: string): string {
  return process.platform === "win32" ? p.toLowerCase() : p;
}

function assertWithinWorkspaceRoot(fsPath: string, label: string, workspaceRoot: string): void {
  const rootReal = normalizeForComparison(resolveRealOrAncestor(workspaceRoot));
  const targetReal = normalizeForComparison(resolveRealOrAncestor(fsPath));
  const rel = relative(rootReal, targetReal);
  const escapes = rel === ".." || rel.startsWith(`..${process.platform === "win32" ? "\\" : "/"}`) || rel.startsWith("../") || rel.startsWith("..\\") || isAbsolute(rel);
  if (escapes) {
    throw new Error(`${label} escapes workspaceRoot (${workspaceRoot}): ${fsPath}`);
  }
}

function assertExistingRegularFile(fsPath: string, label: string): string {
  if (!existsSync(fsPath)) {
    throw new Error(`${label} does not exist on disk: ${fsPath}`);
  }
  const stats = statSync(fsPath);
  if (!stats.isFile()) {
    throw new Error(`${label} is not a regular file: ${fsPath}`);
  }
  const real = realpathNativeSafe(fsPath);
  const realStats = statSync(real);
  if (!realStats.isFile()) {
    throw new Error(`${label} real target is not a regular file: ${fsPath}`);
  }
  return real;
}

/** Extra media categories (non-video assets) accepted by `validateAssetPath`. */
const EXTRA_MEDIA_EXTENSIONS = {
  srt: [".srt"],
  subtitle: [".srt", ".vtt"],
  json: [".json"],
  markdown: [".md"],
} as const;

/** Extra characters that would allow argument/option injection when a path is passed to a CLI. */
const EXTRA_UNSAFE_PATH_CHARS = /[\u0000-\u001f<>|"?;]|\$\{|\$\(|['`]/;
/** Characters illegal in Windows file names (mirrors the types.ts validation gate). */
const WINDOWS_ILLEGAL_PATH_CHARS = /[<>:"|?*\u0000-\u001f]/;

/**
 * Validate a non-media asset path (SRT, JSON, Markdown, ...) with the same strict rules as
 * `validateAssetPath` (absolute, no traversal, no shell metacharacters, extension allowlist).
 */
export function validateExtraAssetPath(pathValue: string, kind: keyof typeof EXTRA_MEDIA_EXTENSIONS): { ok: true } | { ok: false; reason: string } {
  if (typeof pathValue !== "string" || pathValue.trim().length === 0) return { ok: false, reason: "path is empty" };
  const trimmed = pathValue.trim();
  if (trimmed !== pathValue) return { ok: false, reason: "path has leading/trailing whitespace" };
  // Raw traversal check BEFORE any path normalization: `path.resolve` collapses `a/../b` so
  // hiding a `..` segment inside a join() would otherwise slip past the post-normalized checks.
  if (trimmed.includes("..")) return { ok: false, reason: "path must not contain '..' traversal segments" };
  let inspected = trimmed;
  if (/^file:\/\//i.test(trimmed)) {
    if (trimmed.includes("?") || trimmed.includes("#")) return { ok: false, reason: "file URL must not contain query or fragment" };
    try {
      const preDecoded = decodeURIComponent(trimmed);
      if (/(?:^|[\\/])\.\.(?:$|[\\/])/.test(preDecoded) || preDecoded.includes("..")) {
        return { ok: false, reason: "path must not contain '..' traversal segments" };
      }
      const parsed = new URL(trimmed);
      if (parsed.protocol.toLowerCase() !== "file:") return { ok: false, reason: "only file:// URLs are supported" };
      const decodedPathname = decodeURIComponent(parsed.pathname);
      if (parsed.hostname && parsed.hostname.toLowerCase() !== "localhost") {
        inspected = `\\\\${decodeURIComponent(parsed.hostname)}${decodedPathname.replace(/\//g, "\\")}`;
      } else if (/^\/[a-zA-Z]:[\\/]/.test(decodedPathname)) {
        inspected = decodedPathname.slice(1);
      } else {
        inspected = decodedPathname;
      }
    } catch {
      return { ok: false, reason: "invalid file URL encoding" };
    }
  }
  if (inspected.includes("~")) return { ok: false, reason: "path must be absolute; '~' is not allowed" };
  if (EXTRA_UNSAFE_PATH_CHARS.test(inspected) || EXTRA_UNSAFE_PATH_CHARS.test(trimmed)) {
    return { ok: false, reason: `path contains unsafe characters (${kind} assets must not allow shell metacharacters or quotes)` };
  }
  const filenameProbe = inspected.replace(/^[a-zA-Z]:(?=[\\/])/, "");
  if (WINDOWS_ILLEGAL_PATH_CHARS.test(filenameProbe)) return { ok: false, reason: "path contains characters illegal in file names" };
  if (/(?:^|[\\/])\.\.(?:$|[\\/])/.test(inspected) || inspected.includes("..")) {
    return { ok: false, reason: "path must not contain '..' traversal segments" };
  }
  const isWindowsAbsolute = /^[a-zA-Z]:[\\/]/.test(inspected) || /^\\\\[^\\/]+[\\/][^\\/]/.test(inspected);
  const isPosixAbsolute = inspected.startsWith("/");
  if (!isWindowsAbsolute && !isPosixAbsolute) return { ok: false, reason: "path must be absolute (drive letter, UNC, or POSIX root)" };
  const base = inspected.replace(/\\/g, "/").split("/").pop() ?? "";
  if (!base || base === "." || base === "..") return { ok: false, reason: "path has no file name" };
  const dot = base.lastIndexOf(".");
  if (dot <= 0) return { ok: false, reason: `path has no ${kind} extension` };
  const ext = base.slice(dot).toLowerCase();
  const allowed: readonly string[] = EXTRA_MEDIA_EXTENSIONS[kind];
  if (!allowed.includes(ext)) {
    return { ok: false, reason: `extension '${ext}' is not accepted for ${kind} assets (expected ${allowed.join(", ")})` };
  }
  return { ok: true };
}

export interface VerifiedAssetPath {
  /** Canonical local path (file:// URLs resolved to FS paths). */
  localPath: string;
  /** Resolved real path after following symlinks/junctions. */
  realPath: string;
}

/**
 * Full-path validation used by the bundle exporter: strict syntactic validation + workspaceRoot
 * containment (both lexical and after realpath) + regular-file existence + symlink/junction escape refusal.
 * Throws a descriptive error on any violation.
 */
export function verifyAssetPathWithinRoot(
  pathValue: string,
  kind: MediaKind,
  label: string,
  workspaceRoot: string | undefined,
  options: { skipExistenceCheck?: boolean } = {},
): VerifiedAssetPath {
  assertAssetPath(pathValue, kind, label);
  const localPath = toLocalFilePath(pathValue);
  if (workspaceRoot) assertWithinWorkspaceRoot(localPath, label, workspaceRoot);
  if (options.skipExistenceCheck) return { localPath, realPath: localPath };
  const realPath = assertExistingRegularFile(localPath, label);
  if (workspaceRoot) assertWithinWorkspaceRoot(realPath, label, workspaceRoot);
  return { localPath, realPath };
}

/** Same as `verifyAssetPathWithinRoot` for non-media assets (SRT, JSON, Markdown). */
export function verifyExtraAssetPathWithinRoot(
  pathValue: string,
  kind: keyof typeof EXTRA_MEDIA_EXTENSIONS,
  label: string,
  workspaceRoot: string | undefined,
  options: { skipExistenceCheck?: boolean } = {},
): VerifiedAssetPath {
  const result = validateExtraAssetPath(pathValue, kind);
  if (!result.ok) throw new Error(`Invalid ${label} path '${pathValue}': ${result.reason}`);
  const localPath = toLocalFilePath(pathValue);
  if (workspaceRoot) assertWithinWorkspaceRoot(localPath, label, workspaceRoot);
  if (options.skipExistenceCheck) return { localPath, realPath: localPath };
  // Traversal segments must be refused by syntax first; if they slipped through (e.g. mixed
  // separators), the realpath containment check below still catches them.
  const realPath = assertExistingRegularFile(localPath, label);
  if (workspaceRoot) assertWithinWorkspaceRoot(realPath, label, workspaceRoot);
  return { localPath, realPath };
}

/** Normalize a path for cross-platform comparison (Windows: case-insensitive). */
export function normalizePathForComparison(p: string): string {
  return normalizeForComparison(p);
}

function validateOneMediaPath(pathValue: string, kind: "video" | "audio" | "image" | "overlayVideo", label: string, options: z.output<typeof CompilerOptionsSchema>): string {
  assertAssetPath(pathValue, kind, label);
  const localPath = toLocalFilePath(pathValue);
  // Scope containment is ALWAYS enforced whenever workspaceRoot is configured, independent of existence checks.
  if (options.workspaceRoot) {
    assertWithinWorkspaceRoot(localPath, label, options.workspaceRoot);
  }
  if (!options.skipPathExistenceCheck) {
    const realPath = assertExistingRegularFile(localPath, label);
    if (options.workspaceRoot) {
      assertWithinWorkspaceRoot(realPath, label, options.workspaceRoot);
    }
  }
  return localPath;
}

interface ResolvedMediaPaths {
  mainVideoPath: string;
  mainAudioPath?: string;
  overlayPaths: Map<string, string>;
}

function validateMediaInputs(spec: JianyingStoryboardSpec, options: z.output<typeof CompilerOptionsSchema>): ResolvedMediaPaths {
  const mainVideoPath = validateOneMediaPath(spec.mainVideoPath, "video", "mainVideoPath", options);
  const mainAudioPath =
    spec.mainAudioPath !== undefined
      ? validateOneMediaPath(spec.mainAudioPath, "audio", "mainAudioPath", options)
      : undefined;
  const overlayPaths = new Map<string, string>();
  for (const shot of spec.shots) {
    const resolved = validateOneMediaPath(shot.overlayClipPath, "overlayVideo", `shot ${shot.shotId} overlayClipPath`, options);
    overlayPaths.set(shot.shotId, resolved);
  }
  return { mainVideoPath, mainAudioPath, overlayPaths };
}

/**
 * Compile a domain-agnostic storyboard into a deterministic CuaActionPlan.
 *
 * @param input storyboard JSON (normalized + validated with Zod)
 * @param rawOptions compiler options (fs checks on by default)
 */
export function compileStoryboard(input: unknown, rawOptions: CompilerOptionsInput = {}): CuaActionPlan {
  const options = CompilerOptionsSchema.parse(rawOptions);
  const spec = JianyingStoryboardSpecSchema.parse(input);
  const resolvedMedia = validateMediaInputs(spec, options);

  // Resolve timings in input order (for deterministic even-split defaults), validate bounds and
  // per-track non-overlap, then sort shots into true timeline order regardless of JSON input order.
  const shotTimings = resolveShotTimings(spec.shots, spec.durationMs);
  assertNoOverlayTrackCollisions(spec.shots, shotTimings);
  const shots = [...spec.shots]
    .map((shot, inputOrdinal) => ({ shot, inputOrdinal, timing: shotTimings.get(shot.shotId)! }))
    .sort(
      (a, b) =>
        a.timing.startMs - b.timing.startMs ||
        a.timing.endMs - b.timing.endMs ||
        (a.shot.overlayTrackIndex ?? 1) - (b.shot.overlayTrackIndex ?? 1) ||
        a.inputOrdinal - b.inputOrdinal,
    )
    .map((entry, ordinal) => ({ shot: entry.shot, ordinal }));

  const actions = new ActionCollector();
  const assets: Record<string, { assetId: string; kind: "video" | "audio" | "image" | "overlayVideo"; path: string; required: boolean }> = {};

  const mainVideoId = assetIdFor.mainVideo();
  assets[mainVideoId] = { assetId: mainVideoId, kind: "video", path: resolvedMedia.mainVideoPath, required: true };
  let mainAudioId: string | undefined;
  if (resolvedMedia.mainAudioPath !== undefined) {
    mainAudioId = assetIdFor.mainAudio();
    assets[mainAudioId] = { assetId: mainAudioId, kind: "audio", path: resolvedMedia.mainAudioPath, required: false };
  }
  const overlayAssetIds = new Map<string, string>();
  for (const { shot, ordinal } of shots) {
    const assetId = assetIdFor.overlay(shot.shotId, ordinal + 1);
    overlayAssetIds.set(shot.shotId, assetId);
    assets[assetId] = { assetId, kind: "overlayVideo", path: resolvedMedia.overlayPaths.get(shot.shotId)!, required: true };
  }

  /* ------------------------------------------------------------------ */
  /* Phase 1: launch_or_focus                                              */
  /* ------------------------------------------------------------------ */
  actions.add({
    phase: "launch_or_focus",
    type: "launch_or_focus",
    title: "Launch or focus JianyingPro",
    description:
      "Find the JianyingPro desktop window. If it is not running, start a single owned instance for this run; never reuse a user-created window.",
    params: { appName: "JianyingPro", processName: "JianyingPro.exe", takeOwnership: true },
    // The launch action ESTABLISHES focus, so it cannot require a foregrounded window first.
    preconditions: [],
    postconditions: assertions(["window_foregrounded", "JianyingPro", "an owned JianyingPro main window is in the foreground"]),
    retry: RETRY_READONLY,
    focusCheck: { ...JIANYING_FOCUS_CHECK, required: false },
  });

  /* ------------------------------------------------------------------ */
  /* Phase 2: create_draft                                                */
  /* ------------------------------------------------------------------ */
  const draftTitle = draftTitleFor(spec);
  actions.add({
    phase: "create_draft",
    type: "create_draft",
    title: "Create a new project",
    description: "Open the 新建项目 (New Project) flow from the home screen. Never click existing drafts or their delete menu.",
    params: { draftTitle, step: "open-create-dialog" },
    target: unrefLocator,
    preconditions: assertions(["window_foregrounded", "JianyingPro", "JianyingPro main window is foregrounded"]),
    postconditions: assertions(["window_foregrounded", "create-dialog", "the new-project dialog is visible"]),
    retry: RETRY_WRITE,
  });
  actions.add({
    phase: "create_draft",
    type: "type_text",
    title: "Name the draft",
    description: "Type the deterministic draft title into the new-project dialog.",
    params: { text: draftTitle, draftTitle },
    target: draftNameInput,
    preconditions: assertions(["window_foregrounded", "create-dialog", "the new-project dialog is visible"]),
    postconditions: assertions(["window_foregrounded", "draft-title", "the draft title input holds the requested title"]),
    retry: RETRY_WRITE,
  });
  actions.add({
    phase: "create_draft",
    type: "click_control",
    title: "Confirm draft creation",
    description: "Create the empty project. This only creates a new draft; existing drafts are never opened or removed.",
    params: { draftTitle },
    target: confirmCreate,
    preconditions: assertions(["window_foregrounded", "create-dialog", "the new-project dialog is visible"]),
    postconditions: assertions(["draft_created", draftTitle, "the new draft exists and the editor workspace is open"]),
    retry: RETRY_WRITE,
  });
  actions.add({
    phase: "create_draft",
    type: "wait_for",
    title: "Wait for the editor workspace",
    description: "Wait until the editor canvas and media bin are visible.",
    params: { text: "媒体", timeoutMs: 20000 },
    target: { kind: "accessibility", role: "region", name: "媒体" },
    preconditions: assertions(["draft_created", draftTitle, "a new empty draft was created"]),
    postconditions: assertions(["window_foregrounded", "editor-workspace", "the editor canvas and media bin are ready"]),
    retry: RETRY_READONLY,
  });

  /* ------------------------------------------------------------------ */
  /* Phase 3: import_media_batch                                          */
  /* ------------------------------------------------------------------ */
  const importBatchIds = [mainVideoId, ...(mainAudioId ? [mainAudioId] : []), ...overlayAssetIds.values()];
  actions.add({
    phase: "import_media_batch",
    type: "click_control",
    title: "Open the media import dialog",
    description: "Open Jianying's media import dialog once for the whole batch.",
    params: { batchId: "media-batch-01", assetIds: importBatchIds },
    target: importButton,
    preconditions: assertions(["window_foregrounded", "editor-workspace", "the editor workspace is ready"]),
    postconditions: assertions(["window_foregrounded", "media-import-dialog", "the import file dialog is open"]),
    retry: RETRY_WRITE,
  });
  for (const assetId of importBatchIds) {
    const asset = assets[assetId]!;
    actions.add({
      phase: "import_media_batch",
      type: "import_assets",
      title: `Import ${asset.assetId}`,
      description: `Select the validated local file for ${asset.assetId} in the import dialog.`,
      params: { assetId, path: asset.path, kind: asset.kind },
      target: fileDialogConfirm,
      preconditions: assertions(["window_foregrounded", "media-import-dialog", "the import file dialog is open"]),
      postconditions: assertions(["asset_imported", assetId, `asset ${assetId} appears in the media bin`]),
      retry: RETRY_WRITE,
    });
  }
  actions.add({
    phase: "import_media_batch",
    type: "wait_for",
    title: "Wait for media import to finish",
    description: "Wait until Jianying has finished ingesting the whole media batch.",
    params: { batchId: "media-batch-01", timeoutMs: 30000 },
    preconditions: assertions(["asset_imported", mainVideoId, "all batch assets are imported"]),
    postconditions: assertions(["window_foregrounded", "media-bin", "all batch assets are ready in the media bin"]),
    retry: RETRY_READONLY,
  });

  /* ------------------------------------------------------------------ */
  /* Phase 4: place_main_track                                            */
  /* ------------------------------------------------------------------ */
  actions.add({
    phase: "place_main_track",
    type: "drag_to_track",
    title: "Drag main video onto the main track",
    description: "Drag the main video from the media bin to the primary track starting at 00:00.",
    params: { assetId: mainVideoId, track: "main", startMs: 0, endMs: spec.durationMs, fps: spec.fps },
    target: { kind: "accessibility", role: "listitem", name: "主轨" },
    preconditions: assertions(["asset_imported", mainVideoId, "main video is imported"]),
    postconditions: assertions(["asset_on_track", mainVideoId, "main video sits on the primary track starting at 0 ms"]),
    retry: RETRY_WRITE,
  });
  actions.add({
    phase: "place_main_track",
    type: "set_duration",
    title: "Align main video to storyboard duration",
    description: "Trim or extend the main clip so its end edge is at the storyboard duration.",
    params: { assetId: mainVideoId, track: "main", startMs: 0, endMs: spec.durationMs, fps: spec.fps },
    target: timelineTrackTarget("main"),
    preconditions: assertions(["asset_on_track", mainVideoId, "main video is on the primary track"]),
    postconditions: assertions(["clip_duration_set", mainVideoId, "main clip duration equals the storyboard duration"]),
    retry: RETRY_WRITE,
  });
  actions.add({
    phase: "place_main_track",
    type: "verify_timeline",
    title: "Verify main track placement",
    description: "Read the timeline snapshot and assert the main clip is at 0 ms with the expected end time.",
    params: { track: "main", startMs: 0, endMs: spec.durationMs },
    preconditions: assertions(["clip_duration_set", mainVideoId, "main clip duration is set"]),
    postconditions: assertions(["timeline_matches", "main-track", "main track matches the storyboard"]),
    retry: RETRY_READONLY,
  });

  /* ------------------------------------------------------------------ */
  /* Phase 5: place_overlay_clip                                          */
  /* ------------------------------------------------------------------ */
  for (const { shot, ordinal } of shots) {
    const assetId = overlayAssetIds.get(shot.shotId)!;
    const trackIndex = shot.overlayTrackIndex ?? 1;
    const track = `overlay-${trackIndex}`;
    const { startMs, endMs } = shotTimings.get(shot.shotId)!;
    actions.add({
      phase: "place_overlay_clip",
      type: "drag_to_track",
      title: `Place overlay clip ${shot.shotId}`,
      description: `Drag the rendered transparent overlay for ${shot.shotId} onto overlay track ${trackIndex} aligned to the shot start.`,
      params: { assetId, shotId: shot.shotId, track, trackIndex, startMs, endMs, ordinal },
      target: { kind: "accessibility", role: "listitem", name: `画中画 ${trackIndex}` },
      preconditions: assertions(["asset_imported", assetId, `overlay for ${shot.shotId} is imported`]),
      postconditions: assertions(["asset_on_track", assetId, `overlay for ${shot.shotId} sits on ${track}`]),
      retry: RETRY_WRITE,
    });
    actions.add({
      phase: "place_overlay_clip",
      type: "set_duration",
      title: `Align overlay clip ${shot.shotId}`,
      description: `Trim ${shot.shotId}'s overlay clip so it spans exactly [${startMs}, ${endMs}] ms.`,
      params: { assetId, shotId: shot.shotId, track, trackIndex, startMs, endMs, fps: spec.fps },
      target: timelineTrackTarget(track),
      preconditions: assertions(["asset_on_track", assetId, `overlay for ${shot.shotId} is on ${track}`]),
      postconditions: assertions(["clip_duration_set", assetId, `${shot.shotId} overlay spans [${startMs}, ${endMs}] ms`]),
      retry: RETRY_WRITE,
    });
  }
  actions.add({
    phase: "place_overlay_clip",
    type: "verify_timeline",
    title: "Verify overlay placement",
    description: "Assert every overlay clip is aligned on its own overlay track with the shot timing.",
    params: { shots: shots.map(({ shot }) => ({ shotId: shot.shotId, ...shotTimings.get(shot.shotId)! })) },
    preconditions: assertions(["asset_on_track", mainVideoId, "all overlays were placed"]),
    postconditions: assertions(["timeline_matches", "overlay-tracks", "overlay tracks match the storyboard"]),
    retry: RETRY_READONLY,
  });

  /* ------------------------------------------------------------------ */
  /* Phase 6: generate_captions                                           */
  /* ------------------------------------------------------------------ */
  if (spec.captionStyle.source === "native") {
    actions.add({
      phase: "generate_captions",
      type: "click_control",
      title: "Open the text/captions panel",
      description: "Open the 文本 panel to reach 智能字幕.",
      params: { panel: "text" },
      target: { kind: "accessibility", role: "tab", name: "文本" },
      preconditions: assertions(["window_foregrounded", "editor-workspace", "the editor workspace is ready"]),
      postconditions: assertions(["window_foregrounded", "text-panel", "the text panel is open"]),
      retry: RETRY_WRITE,
    });
    actions.add({
      phase: "generate_captions",
      type: "click_control",
      title: "Identify speech captions",
      description: "Trigger 识别字幕 on the main-track audio. Decline any paid upsell dialog that appears.",
      params: { action: "recognize-speech", captionCount: spec.captions.length },
      target: { kind: "accessibility", role: "button", name: "识别字幕" },
      preconditions: assertions(["window_foregrounded", "text-panel", "the text panel is open"]),
      postconditions: assertions(["caption_generated", "auto-captions", "a caption track was generated from speech"]),
      retry: RETRY_WRITE,
    });
    actions.add({
      phase: "generate_captions",
      type: "wait_for",
      title: "Wait for caption generation",
      description: "Wait until the subtitle track appears in the timeline.",
      params: { text: "字幕", timeoutMs: 30000 },
      target: { kind: "accessibility", role: "region", name: "字幕" },
      preconditions: assertions(["caption_generated", "auto-captions", "caption generation was triggered"]),
      postconditions: assertions(["caption_generated", "auto-captions", "the subtitle track is present"]),
      retry: RETRY_READONLY,
    });
  }
  for (const [i, caption] of spec.captions.entries()) {
    const captionId = caption.id ?? `caption-${String(i + 1).padStart(2, "0")}`;
    actions.add({
      phase: "generate_captions",
      type: "type_text",
      title: `Apply caption copy ${captionId}`,
      description:
        spec.captionStyle.source === "native"
          ? "Overwrite the recognized subtitle text with the storyboard line at its timestamp."
          : "Create a caption clip from the storyboard line at its timestamp.",
      params: { captionId, text: caption.text, startMs: caption.startMs, endMs: caption.endMs, styleId: spec.captionStyle.styleId },
      target: { kind: "accessibility", role: "edit", name: "字幕文本" },
      preconditions: assertions([
        spec.captionStyle.source === "native" ? "caption_generated" : "window_foregrounded",
        "caption-target",
        "a caption clip is selected at the requested timestamp",
      ]),
      postconditions: assertions(["caption_generated", captionId, `caption ${captionId} carries the storyboard copy`]),
      retry: RETRY_WRITE,
    });
  }

  /* ------------------------------------------------------------------ */
  /* Phase 7: apply_text_or_animation                                     */
  /* ------------------------------------------------------------------ */
  const decorative = shots.filter(({ shot }) => shot.text !== undefined || shot.animation !== undefined);
  for (const { shot, ordinal } of decorative) {
    const animation = shot.animation ?? { kind: "enter" as const, presetId: "fade-in" };
    const assetId = overlayAssetIds.get(shot.shotId)!;
    actions.add({
      phase: "apply_text_or_animation",
      type: "click_control",
      title: `Select the ${shot.shotId} text/animation surface`,
      description: `Select the ${shot.shotId} overlay clip so its text or animation settings can be opened.`,
      params: { shotId: shot.shotId, assetId, track: `overlay-${shot.overlayTrackIndex ?? 1}`, kind: animation.kind, presetId: animation.presetId },
      target: { kind: "accessibility", role: "listitem", name: assetId },
      preconditions: assertions(["asset_on_track", assetId, `overlay for ${shot.shotId} is on the timeline`]),
      postconditions: assertions(["clip_selected", shot.shotId, `${shot.shotId} overlay clip is selected`]),
      retry: RETRY_WRITE,
    });
    actions.add({
      phase: "apply_text_or_animation",
      type: "click_control",
      title: `Open animation options for ${shot.shotId}`,
      description: "Open the animation tab for the selected clip.",
      params: { shotId: shot.shotId, kind: animation.kind, presetId: animation.presetId },
      target: { kind: "accessibility", role: "tab", name: "动画" },
      preconditions: assertions(["clip_selected", shot.shotId, `${shot.shotId} overlay clip is selected`]),
      postconditions: assertions(["window_foregrounded", "animation-tab", "animation options are visible"]),
      retry: RETRY_WRITE,
    });
    actions.add({
      phase: "apply_text_or_animation",
      type: "click_control",
      title: `Apply ${animation.kind} animation '${animation.presetId}' to ${shot.shotId}`,
      description: shot.text
        ? `Type the storyboard copy "${shot.text}" and apply the native preset ${shot.nativePresetLabel ?? animation.presetId}.`
        : `Apply the native preset ${shot.nativePresetLabel ?? animation.presetId} to the overlay clip.`,
      params: {
        shotId: shot.shotId,
        text: shot.text ?? null,
        kind: animation.kind,
        presetId: animation.presetId,
        nativePresetLabel: shot.nativePresetLabel ?? animation.presetId,
        ordinal,
      },
      target: { kind: "accessibility", role: "listitem", name: shot.nativePresetLabel ?? animation.presetId },
      preconditions: assertions(["window_foregrounded", "animation-tab", "animation options are visible"]),
      postconditions: assertions(["animation_applied", shot.shotId, `${shot.shotId} has ${animation.kind} animation ${animation.presetId}`]),
      retry: RETRY_WRITE,
    });
  }

  /* ------------------------------------------------------------------ */
  /* Phase 8: save_draft                                                  */
  /* ------------------------------------------------------------------ */
  actions.add({
    phase: "save_draft",
    type: "screenshot",
    title: "Capture timeline evidence before saving",
    description: "Read-only screenshot of the finished timeline for the audit trail.",
    params: { purpose: "pre-save-evidence" },
    preconditions: assertions(["timeline_matches", "overlay-tracks", "all tracks are placed and aligned"]),
    postconditions: assertions(["window_foregrounded", "JianyingPro", "the editor window is still foregrounded"]),
    retry: RETRY_NONE,
    safety: READONLY_POLICY,
  });
  actions.add({
    phase: "save_draft",
    type: "save_draft",
    title: "Save the editable draft",
    description: "Save the project into the local draft library as an editable Jianying draft; publishing is a separate, out-of-scope step this plan never triggers.",
    params: { draftTitle, saveAsTitle: draftTitle },
    target: { kind: "accessibility", role: "button", name: "保存" },
    preconditions: assertions(["timeline_matches", "overlay-tracks", "the timeline is complete before saving"]),
    postconditions: assertions(["draft_saved", draftTitle, "the editable draft is saved"]),
    retry: RETRY_WRITE,
  });
  actions.add({
    phase: "save_draft",
    type: "verify_timeline",
    title: "Verify the draft was saved",
    description: "Confirm the saved draft title and that timeline state persisted; this is the final checkpoint.",
    params: { draftTitle, verify: "draft_saved" },
    preconditions: assertions(["draft_saved", draftTitle, "the draft save was invoked"]),
    postconditions: assertions(["draft_saved", draftTitle, "the editable draft exists and is persisted"]),
    retry: RETRY_READONLY,
  });

  if (actions.all().length > options.maxSteps) {
    throw new Error(`Compiled plan exceeds maxSteps (${options.maxSteps}); got ${actions.all().length} actions`);
  }

  const plan: CuaActionPlan = {
    schemaVersion: "1.0.0",
    storyboardId: spec.id,
    domain: spec.domain,
    title: spec.title,
    aspectRatio: spec.aspectRatio,
    fps: spec.fps,
    durationMs: spec.durationMs,
    draftTitle,
    assets,
    actions: actions.all(),
    phaseCounts: actions.phaseCounts(),
    safetyBoundaries: [...SAFETY_BOUNDARY_DESCRIPTIONS],
    audit: {
      compilerVersion: COMPILER_VERSION,
      shots: shots.length,
      captions: spec.captions.length,
    },
  };
  return plan;
}

/** Deterministic stable ordering check used by tests + runner. */
export function phaseOrderIsCanonical(plan: CuaActionPlan): boolean {
  const order = new Map(CUA_PHASE_ORDER.map((p, i) => [p, i] as const));
  let last = -1;
  for (const action of plan.actions) {
    const idx = order.get(action.phase);
    if (idx === undefined || idx < last) return false;
    last = idx;
  }
  return true;
}
