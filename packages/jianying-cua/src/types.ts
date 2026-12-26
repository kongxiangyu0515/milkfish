/**
 * @milkfish/jianying-cua — shared contracts.
 *
 * Pure types + Zod schemas. No GUI, no filesystem, no child process work happens at import time;
 * every type here is safe to import from anywhere (browser, node, vitest).
 */
import { z } from "zod";

/* ----------------------------------------------------------------------------- */
/* Media / asset path validation                                                 */
/* ----------------------------------------------------------------------------- */

export const MEDIA_EXTENSIONS = {
  video: [".mp4", ".mov", ".mkv", ".webm", ".avi", ".m4v", ".flv", ".ts"],
  audio: [".mp3", ".wav", ".aac", ".m4a", ".flac", ".ogg"],
  image: [".png", ".jpg", ".jpeg", ".webp", ".gif", ".bmp"],
  overlayVideo: [".mp4", ".mov", ".webm", ".m4v", ".mkv"],
} as const;

export type MediaKind = keyof typeof MEDIA_EXTENSIONS;

/** Characters that would allow shell/argument injection when an executor builds a CLI argument. */
const UNSAFE_PATH_CHARS = /[\u0000-\u001f<>|"?;]|\$\{|\$\(|['`]/;
/**
 * Characters that are illegal in Windows file names (also rejected on POSIX for cross-platform determinism).
 * Allowed: spaces, CJK, unicode, dash, underscore, dot, parentheses, brackets, plus, comma, at, percent.
 */
const WINDOWS_ILLEGAL_PATH_CHARS = /[<>:"|?*\u0000-\u001f]/;

/**
 * Strict, platform-independent path validation for asset references that will be handed to a GUI
 * automation driver. This is the compile-time gate; the runtime driver additionally re-validates.
 */
export function validateAssetPath(pathValue: string, kind: MediaKind): { ok: true } | { ok: false; reason: string } {
  if (typeof pathValue !== "string" || pathValue.trim().length === 0) {
    return { ok: false, reason: "path is empty" };
  }
  const trimmed = pathValue.trim();
  if (trimmed !== pathValue) return { ok: false, reason: "path has leading/trailing whitespace" };

  const isFileUrl = /^file:\/\//i.test(trimmed);
  let inspected = trimmed;
  if (isFileUrl) {
    if (trimmed.includes("?") || trimmed.includes("#")) {
      return { ok: false, reason: "file URL must not contain query or fragment" };
    }
    try {
      // Decode BEFORE URL normalization so percent-encoded dot segments (%2e%2e) cannot bypass traversal checks.
      const preDecoded = decodeURIComponent(trimmed);
      if (/(?:^|[\\/])\.\.(?:$|[\\/])/.test(preDecoded) || preDecoded.includes("..")) {
        return { ok: false, reason: "path must not contain '..' traversal segments" };
      }
      const parsed = new URL(trimmed);
      if (parsed.protocol.toLowerCase() !== "file:") {
        return { ok: false, reason: "only file:// URLs are supported" };
      }
      const decodedPathname = decodeURIComponent(parsed.pathname);
      if (parsed.hostname && parsed.hostname.toLowerCase() !== "localhost") {
        // UNC file URL: file://server/share/path -> \\server\share\path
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
  if (UNSAFE_PATH_CHARS.test(inspected) || UNSAFE_PATH_CHARS.test(trimmed)) {
    return { ok: false, reason: `path contains unsafe characters (${kind} assets must not allow shell metacharacters or quotes)` };
  }
  // The volume separator colon is structural; every other colon is illegal in a file name.
  const filenameProbe = inspected.replace(/^[a-zA-Z]:(?=[\\/])/, "");
  if (WINDOWS_ILLEGAL_PATH_CHARS.test(filenameProbe)) return { ok: false, reason: "path contains characters illegal in file names" };
  if (/(?:^|[\\/])\.\.(?:$|[\\/])/.test(inspected) || inspected.includes("..")) {
    return { ok: false, reason: "path must not contain '..' traversal segments" };
  }
  const isWindowsAbsolute = /^[a-zA-Z]:[\\/]/.test(inspected) || /^\\\\[^\\/]+[\\/][^\\/]+/.test(inspected);
  const isPosixAbsolute = inspected.startsWith("/");
  if (!isWindowsAbsolute && !isPosixAbsolute) {
    return { ok: false, reason: "path must be absolute (drive letter, UNC, or POSIX root)" };
  }
  const base = inspected.replace(/\\/g, "/").split("/").pop() ?? "";
  if (!base || base === "." || base === "..") return { ok: false, reason: "path has no file name" };
  const dot = base.lastIndexOf(".");
  if (dot <= 0) return { ok: false, reason: `path has no ${kind} extension` };
  const ext = base.slice(dot).toLowerCase();
  const allowed: readonly string[] = MEDIA_EXTENSIONS[kind];
  if (!allowed.includes(ext)) {
    return { ok: false, reason: `extension '${ext}' is not accepted for ${kind} assets (expected ${allowed.join(", ")})` };
  }
  return { ok: true };
}

export function assertAssetPath(pathValue: string, kind: MediaKind, label: string): string {
  const result = validateAssetPath(pathValue, kind);
  if (!result.ok) throw new Error(`Invalid ${label} path '${pathValue}': ${result.reason}`);
  return pathValue;
}

/* ----------------------------------------------------------------------------- */
/* Storyboard source (domain-agnostic)                                           */
/* ----------------------------------------------------------------------------- */

export const CaptionSchema = z
  .object({
    id: z.string().trim().min(1).optional(),
    text: z.string().trim().min(1),
    startMs: z.number().finite().nonnegative(),
    endMs: z.number().finite().nonnegative(),
  })
  .strict()
  .refine((c) => c.endMs > c.startMs, "caption endMs must exceed startMs");
export type Caption = z.infer<typeof CaptionSchema>;

export const AnimationSpecSchema = z
  .object({
    kind: z.enum(["enter", "exit", "loop", "emphasis"]).default("enter"),
    presetId: z.string().trim().min(1),
  })
  .strict();
export type AnimationSpec = z.infer<typeof AnimationSpecSchema>;

const DEFAULT_TEXT_ANIMATION: AnimationSpec = { kind: "enter", presetId: "fade-in" };

/**
 * The rendering of one storyboard shot (already rendered as a transparent overlay clip, or
 * re-captured as text/花字 in Jianying). Paths are validated strictly by the compiler.
 */
export const ShotRenderSchema = z
  .object({
    shotId: z.string().trim().min(1),
    /** Rendered transparent overlay clip (alpha channel) that Jianying will drop on an overlay track. */
    overlayClipPath: z.string().min(1),
    /** Caption/花字 copy expressed in the universal storyboard (independent of the domain). */
    text: z.string().trim().min(1).optional(),
    /** Animation to reproduce with Jianying's native text/animation presets (or to document for a pre-baked overlay). */
    animation: AnimationSpecSchema.optional(),
    /** Optional native preset label to search for in Jianying's text panel, e.g. "花字" / "入场动画". */
    nativePresetLabel: z.string().trim().min(1).optional(),
    /** Which overlay track row this clip should live on (1-based). Rows must be unique per shot. */
    overlayTrackIndex: z.number().int().min(1).max(8).optional(),
    /**
     * Shot window on the timeline (ms). Both optional: when omitted the compiler lays the shots
     * out deterministically by splitting `durationMs` evenly across the shot list, so a storyboard
     * that only carries per-shot renders still compiles to a fully timed plan.
     */
    startMs: z.number().finite().nonnegative().optional(),
    endMs: z.number().finite().positive().optional(),
  })
  .strict()
  .superRefine((shot, ctx) => {
    if (shot.startMs !== undefined && shot.endMs !== undefined && shot.endMs <= shot.startMs) {
      ctx.addIssue({ code: "custom", path: ["endMs"], message: "shot endMs must exceed startMs" });
    }
  });
export type ShotRender = z.infer<typeof ShotRenderSchema>;

export const CaptionStyleSchema = z
  .object({
    styleId: z.string().trim().min(1).default("default"),
    fontSize: z.number().int().min(8).max(200).optional(),
    color: z
      .string()
      .regex(/^#[0-9a-fA-F]{6}$/, "color must be #RRGGBB")
      .optional(),
    position: z.enum(["bottom", "top", "center"]).default("bottom"),
    /** "native" = let Jianying's 智能字幕 generate subtitles from the main-track audio. */
    source: z.enum(["native", "manual"]).default("native"),
  })
  .strict()
  .refine((s) => s.fontSize === undefined || (s.fontSize >= 8 && s.fontSize <= 200), "fontSize out of range");
export type CaptionStyle = z.infer<typeof CaptionStyleSchema>;

export const JianyingStoryboardSpecSchema = z
  .object({
    /** Stable id of the storyboard (used in the draft title and idempotency keys). */
    id: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "id must be lowercase kebab-case"),
    title: z.string().trim().min(1).max(120),
    /** Domain is documentation-only metadata; the compiler never branches on it. */
    domain: z.enum(["finance-insurance", "ai-media", "education", "generic"]).default("generic"),
    aspectRatio: z.enum(["16:9", "9:16", "1:1"]),
    fps: z.number().finite().positive().max(120),
    /** Must exist on disk at compile time (compileStoryboard validates unless `skipPathExistenceCheck`). */
    mainVideoPath: z.string().min(1),
    mainAudioPath: z.string().min(1).optional(),
    durationMs: z.number().finite().positive(),
    /** Shot renders, sorted by the compiler. One overlay clip per shot. */
    shots: z.array(ShotRenderSchema).min(1),
    captions: z.array(CaptionSchema).default([]),
    captionStyle: CaptionStyleSchema.default({ styleId: "default", position: "bottom", source: "native" }),
    /** Output profile for the saved draft (date is injected by the compiler: never Date.now inside core). */
    saveAsTitle: z.string().trim().min(1).max(120).optional(),
  })
  .strict()
  .superRefine((spec, ctx) => {
    const ids = spec.shots.map((s) => s.shotId);
    if (new Set(ids).size !== ids.length) ctx.addIssue({ code: "custom", path: ["shots"], message: "Duplicate shotId" });
    for (const caption of spec.captions) {
      if (caption.endMs > spec.durationMs) {
        ctx.addIssue({ code: "custom", path: ["captions"], message: `caption ${caption.id ?? caption.text} ends after durationMs` });
      }
    }
    // NOTE: several shots may share one overlay row as long as their time windows do not overlap;
    // the compiler enforces that per-track non-overlap rule once shot timings are resolved.
    for (const shot of spec.shots) {
      if (shot.startMs !== undefined && shot.startMs >= spec.durationMs) {
        ctx.addIssue({ code: "custom", path: ["shots"], message: `shot ${shot.shotId} startMs must be inside durationMs` });
      }
      if (shot.endMs !== undefined && shot.endMs > spec.durationMs) {
        ctx.addIssue({ code: "custom", path: ["shots"], message: `shot ${shot.shotId} endMs exceeds durationMs` });
      }
    }
  });
export type JianyingStoryboardSpec = z.infer<typeof JianyingStoryboardSpecSchema>;
export type JianyingStoryboardSpecInput = z.input<typeof JianyingStoryboardSpecSchema>;

/* ----------------------------------------------------------------------------- */
/* Compiler options + plan                                                      */
/* ----------------------------------------------------------------------------- */

export const CompilerOptionsSchema = z
  .object({
    /** Arbitrary path that assets must resolve under (default: current drive/root). */
    workspaceRoot: z.string().min(1).optional(),
    /** Skip fs.existsSync checks (pure/offline compile, e.g. unit tests or plan inspection). */
    skipPathExistenceCheck: z.boolean().default(false),
    /** Maximum action steps before refusing to compile a pathological storyboard. */
    maxSteps: z.number().int().min(10).max(2000).default(400),
    /** Max milliseconds a single action may run before the runner trips the circuit breaker. */
    perActionTimeoutMs: z.number().int().min(500).max(120000).default(30000),
  })
  .strict();
export type CompilerOptions = z.output<typeof CompilerOptionsSchema>;
export type CompilerOptionsInput = z.input<typeof CompilerOptionsSchema>;

/**
 * Ordered phases required by the task. Compiler emits phases in this exact order.
 */
export const CUA_PHASE_ORDER = [
  "launch_or_focus",
  "create_draft",
  "import_media_batch",
  "place_main_track",
  "place_overlay_clip",
  "generate_captions",
  "apply_text_or_animation",
  "save_draft",
] as const;
export type CuaPhase = (typeof CUA_PHASE_ORDER)[number];

/**
 * The low-level GUI action primitives. Compiler emits these; driver maps each primitive to
 * `orca computer` / `cua-driver` calls.
 */
export const CUA_ACTION_TYPES = [
  "launch_or_focus",
  "create_draft",
  "import_assets",
  "select_clip",
  "drag_to_track",
  "set_duration",
  "click_control",
  "type_text",
  "press_key",
  "hotkey",
  "wait_for",
  "screenshot",
  "verify_timeline",
  "save_draft",
] as const;
export type CuaActionType = (typeof CUA_ACTION_TYPES)[number];

/** How the driver should locate a control: accessibility-first, coordinate fallback only when non-empty. */
export const TargetLocatorSchema = z
  .object({
    kind: z.enum(["accessibility", "coordinate"]).default("accessibility"),
    /** Accessibility element description: semantic role/label to search in the UIA/AX tree. */
    role: z.string().trim().min(1).optional(),
    name: z.string().trim().min(1).optional(),
    /** Coordinate fallback in window-local pixels (only valid with kind === "coordinate"). */
    x: z.number().finite().nonnegative().optional(),
    y: z.number().finite().nonnegative().optional(),
    /** Optional window-relative normalized rect (0..1) for canvas/timeline drags. */
    rect: z
      .object({ x: z.number().finite(), y: z.number().finite(), width: z.number().finite().positive(), height: z.number().finite().positive() })
      .strict()
      .optional(),
  })
  .strict()
  .superRefine((loc, ctx) => {
    if (loc.kind === "coordinate") {
      const hasPoint = loc.x !== undefined && loc.y !== undefined;
      if (!hasPoint && !loc.rect) ctx.addIssue({ code: "custom", message: "coordinate locator needs x+y or rect" });
    }
    if (loc.kind === "accessibility" && loc.x !== undefined && loc.y === undefined) {
      ctx.addIssue({ code: "custom", message: "coordinate x without y" });
    }
  });
export type TargetLocator = z.infer<typeof TargetLocatorSchema>;
export type TargetLocatorInput = z.input<typeof TargetLocatorSchema>;

export const AssertionSchema = z
  .object({
    /** Machine-checkable predicate evaluated against the driver's simulation/state model. */
    check: z.enum([
      "app_focused",
      "window_foregrounded",
      "draft_created",
      "asset_imported",
      "asset_on_track",
      "clip_selected",
      "clip_duration_set",
      "caption_generated",
      "animation_applied",
      "timeline_matches",
      "draft_saved",
    ]),
    /** What is being asserted (assetId, shotId, phase name...). */
    subject: z.string().min(1).optional(),
    description: z.string().trim().min(1),
  })
  .strict();
export type Assertion = z.infer<typeof AssertionSchema>;

export const FocusCheckSchema = z
  .object({
    required: z.boolean(),
    appName: z.string().trim().min(1).optional(),
    windowTitlePattern: z.string().trim().min(1).optional(),
    /** If true, the runner refuses to continue unless the window is the one it launched/focused (not the user's). */
    mustBeOwnedWindow: z.boolean().default(true),
  })
  .strict();
export type FocusCheck = z.infer<typeof FocusCheckSchema>;

export const RetryPolicySchema = z
  .object({
    maxAttempts: z.number().int().min(1).max(5),
    backoffMs: z.number().int().min(0).max(10000),
    /** Retry only on these error codes. Empty = do not retry. */
    retryOn: z.array(z.enum(["TIMEOUT", "ELEMENT_NOT_FOUND", "FOCUS_LOST", "DRIVER_ERROR"])).default(["TIMEOUT", "FOCUS_LOST"]),
  })
  .strict();
export type RetryPolicy = z.infer<typeof RetryPolicySchema>;

/**
 * Safety boundary attached to every action. The runner evaluates these because they are the
 * one thing that must never be bypassed by a misbehaving driver.
 */
export const SafetyPolicySchema = z
  .object({
    forbidPaidExport: z.literal(true),
    forbidDeleteExistingDraft: z.literal(true),
    forbidDestructiveShortcuts: z.literal(true),
    /** Extra deny list of labels; any action whose locator.name/description matches is aborted. */
    denyPatterns: z.array(z.string().min(1)),
    /** Whether the driver is allowed to click outside the owned Jianying window. */
    allowOutsideWindow: z.literal(false),
    /** The action must be a read-only / create-only step; never allowed to press export/pay buttons. */
    readonlyPhase: z.boolean().default(false),
  })
  .strict();
export type SafetyPolicy = z.infer<typeof SafetyPolicySchema>;

export const CuaActionSchema = z
  .object({
    /** Deterministic id: "${phase}:${index}" is stable for idempotency + resume. */
    id: z.string().min(1),
    index: z.number().int().nonnegative(),
    phase: z.enum(CUA_PHASE_ORDER),
    type: z.enum(CUA_ACTION_TYPES),
    title: z.string().min(1),
    description: z.string().min(1),
    /** Free-form, auditable payload consumed by the driver (asset ids, paths, ms timings, text). */
    params: z.record(z.unknown()).default({}),
    target: TargetLocatorSchema.optional(),
    /** Precondition assertions the driver must verify BEFORE running this action. */
    preconditions: z.array(AssertionSchema),
    /** Postcondition assertions the driver verifies AFTER running this action (evidence). */
    postconditions: z.array(AssertionSchema),
    focusCheck: FocusCheckSchema,
    retry: RetryPolicySchema,
    safety: SafetyPolicySchema,
  })
  .strict();
export type CuaAction = z.infer<typeof CuaActionSchema>;

export const CuaActionPlanSchema = z
  .object({
    schemaVersion: z.literal("1.0.0"),
    storyboardId: z.string().min(1),
    domain: z.string().min(1),
    title: z.string().min(1),
    aspectRatio: z.enum(["16:9", "9:16", "1:1"]),
    fps: z.number().positive(),
    durationMs: z.number().positive(),
    draftTitle: z.string().min(1),
    /** Every validated asset (id -> canonical path/kind/hash key). No unvalidated path can appear here. */
    assets: z.record(
      z.string().min(1),
      z.object({
        assetId: z.string().min(1),
        kind: z.enum(["video", "audio", "image", "overlayVideo"]),
        path: z.string().min(1),
        required: z.boolean(),
      }),
    ),
    actions: z.array(CuaActionSchema).min(1),
    phaseCounts: z.record(z.enum(CUA_PHASE_ORDER), z.number().int().nonnegative()),
    /** Explicit, auditable safety boundaries. The runner re-checks these for every action. */
    safetyBoundaries: z.array(z.string().min(1)),
    /** Summary of source provenance for audit trails. */
    audit: z
      .object({
        compiledAt: z.string().datetime({ offset: true }).optional(),
        compilerVersion: z.string().min(1),
        shots: z.number().int().nonnegative(),
        captions: z.number().int().nonnegative(),
      })
      .strict(),
  })
  .strict();
export type CuaActionPlan = z.infer<typeof CuaActionPlanSchema>;

/* ----------------------------------------------------------------------------- */
/* Audit trail / execution                                                      */
/* ----------------------------------------------------------------------------- */

export const StepAuditSchema = z
  .object({
    actionId: z.string().min(1),
    index: z.number().int().nonnegative(),
    phase: z.enum(CUA_PHASE_ORDER),
    type: z.enum(CUA_ACTION_TYPES),
    title: z.string(),
    /** Outcome of this attempt (compiled/failed/skipped). */
    status: z.enum(["completed", "skipped", "failed", "blocked", "simulated"]),
    /** 1-based attempt number; 0 means the action was skipped (already completed in a resumable run). */
    attempt: z.number().int().min(0),
    durationMs: z.number().int().nonnegative().default(0),
    /** What the driver simulated or actually observed (concise, JSON-safe). */
    detail: z.record(z.unknown()).default({}),
    /** What the driver actually invoked (command name when live; "simulation" when dry-run). */
    command: z.string().optional(),
    args: z.array(z.string()).optional(),
    preconditionsChecked: z.array(z.string()).default([]),
    postconditionsChecked: z.array(z.string()).default([]),
    error: z
      .object({ code: z.string().min(1), message: z.string(), retryable: z.boolean() })
      .strict()
      .optional(),
  })
  .strict();
export type StepAudit = z.infer<typeof StepAuditSchema>;

export const RunReportSchema = z
  .object({
    planId: z.string().min(1),
    title: z.string().min(1),
    driver: z.string().min(1),
    ok: z.boolean(),
    totalActions: z.number().int().nonnegative(),
    completedActions: z.number().int().nonnegative(),
    failedActionId: z.string().optional(),
    resumedFrom: z.string().optional(),
    startedAt: z.string().datetime({ offset: true }),
    finishedAt: z.string().datetime({ offset: true }),
    steps: z.array(StepAuditSchema),
  })
  .strict();
export type RunReport = z.infer<typeof RunReportSchema>;

export const ErrorCodeSchema = z.enum([
  "TIMEOUT",
  "ELEMENT_NOT_FOUND",
  "FOCUS_LOST",
  "DRIVER_ERROR",
  "SAFETY_VIOLATION",
  "PRECONDITION_FAILED",
  "POSTCONDITION_FAILED",
  "VALIDATION_ERROR",
  "CIRCUIT_OPEN",
]);
export type ErrorCode = z.infer<typeof ErrorCodeSchema>;
