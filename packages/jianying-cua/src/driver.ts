/**
 * Desktop automation driver layer.
 *
 * `DesktopAutomationDriver` is the pluggable seam between the deterministic plan runner and the
 * actual GUI transport. Two implementations ship here:
 *  - `DryRunDriver`: offline simulation with a full state model -> 100% deterministic in CI/tests,
 *    never touches the mouse, the keyboard, or any real window.
 *  - `OrcaComputerDriver`: wraps `orca computer` (preferred, background-safe) or `cua-driver`
 *    (fallback) with strict owned-window/process/title/foreground/session verification,
 *    exact unique accessibility element matching + dialog safety checks, AbortSignal cancellation,
 *    and preflight capability gating before any desktop access.
 *
 * No real desktop input is issued by this module at import time or in dry-run.
 */
import { execFile } from "node:child_process";
import type { Assertion, CuaAction, CuaActionPlan, CuaActionType, ErrorCode, SafetyPolicy, TargetLocator } from "./types.js";
import { evaluateActionSafety, evaluateUiTextSafety, isAllowlistedSafeDialogTitle, isGenericConfirmLabel } from "./safety.js";

/* ----------------------------------------------------------------------------- */
/* Constants & App Allowlist                                                     */
/* ----------------------------------------------------------------------------- */

export const MAX_WAIT_TIMEOUT_MS = 120_000;

const ALLOWED_JIANYING_APP_NAMES = new Set(["jianyingpro", "jianyingpro.exe", "剪映", "剪映专业版"]);

/**
 * Only JianyingPro (or an explicit `pid:<n>` verified against live window process metadata) is
 * permitted as an automation target. Arbitrary desktop apps are refused before any OS call.
 */
export function isAllowedJianyingApp(app: string): boolean {
  const trimmed = app.trim();
  if (!trimmed) return false;
  if (ALLOWED_JIANYING_APP_NAMES.has(trimmed.toLowerCase())) return true;
  return /^pid:[1-9]\d*$/i.test(trimmed);
}

/** Verify a reported process/app name from a live window snapshot belongs to JianyingPro. */
export function isJianyingProcessOrApp(name: string): boolean {
  const trimmed = name.trim().toLowerCase();
  if (!trimmed) return false;
  return (
    ALLOWED_JIANYING_APP_NAMES.has(trimmed) ||
    trimmed.endsWith("\\jianyingpro.exe") ||
    trimmed.endsWith("/jianyingpro.exe") ||
    trimmed.includes("jianyingpro") ||
    trimmed.includes("剪映")
  );
}

/* ----------------------------------------------------------------------------- */
/* Errors                                                                        */
/* ----------------------------------------------------------------------------- */

export class DriverError extends Error {
  readonly code: ErrorCode;
  readonly retryable: boolean;
  constructor(code: ErrorCode, message: string, retryable = false) {
    super(message);
    this.name = "DriverError";
    this.code = code;
    this.retryable = retryable;
  }
}

/* ----------------------------------------------------------------------------- */
/* Driver interface                                                              */
/* ----------------------------------------------------------------------------- */

export interface DriverContext {
  /** Stable run id, used by the driver for logging + idempotency. */
  runId: string;
  /** Wall-clock ms budget for this single action/assertion. */
  timeoutMs: number;
  /** AbortSignal aborted when the attempt times out or is cancelled. */
  signal?: AbortSignal;
}

export interface DesktopAutomationDriver {
  readonly name: string;
  /** Session identifier binding checkpoints to a concrete driver/window session. */
  readonly sessionId?: string;
  /** Optional explicit capability set checked before any desktop access. */
  readonly supportedActionTypes?: ReadonlySet<CuaActionType>;
  /** Optional preflight check run BEFORE step 0 (must not touch the desktop). */
  preflight?(plan: CuaActionPlan): void | Promise<void>;
  /** Execute one low-level primitive. Must throw DriverError on failure. */
  execute(action: CuaAction, context: DriverContext): Promise<void>;
  /** Evaluate a precondition/postcondition assertion against the driver's observed state. */
  observe(assertion: Assertion, context: DriverContext): Promise<boolean>;
  /** Optional cleanup hook called at the end of a run (close owned window etc.). */
  dispose?(): Promise<void>;
}

/* ----------------------------------------------------------------------------- */
/* DryRunDriver                                                                  */
/* ----------------------------------------------------------------------------- */

interface SimClip {
  assetId: string;
  track: string;
  startMs: number;
  endMs: number;
}

interface SimState {
  focused: boolean;
  foregrounded: boolean;
  ownedWindow: boolean;
  draftCreated: boolean;
  draftTitle?: string;
  saved: boolean;
  imported: Set<string>;
  clips: Map<string, SimClip>;
  alignedClips: Set<string>;
  captions: Map<string, { text: string; startMs: number; endMs: number; styleId?: string }>;
  animations: Map<string, { kind: string; presetId: string }>;
  selected?: string;
  maxEndMs: number;
}

function freshState(): SimState {
  return {
    focused: false,
    foregrounded: false,
    ownedWindow: false,
    draftCreated: false,
    saved: false,
    imported: new Set(),
    clips: new Map(),
    alignedClips: new Set(),
    captions: new Map(),
    animations: new Map(),
    maxEndMs: 0,
  };
}

let dryRunSessionSeq = 0;

export interface DryRunDriverOptions {
  /**
   * Action ids that throw a retryable DriverError the first N times they run
   * (e.g. `{ "create_draft:03": 1 }` for exactly one failure).
   */
  failOnce?: Record<string, number>;
  /** Error code thrown by injected transient failures (default "TIMEOUT"). */
  failCode?: "TIMEOUT" | "FOCUS_LOST" | "ELEMENT_NOT_FOUND";
  /** Optional explicit session id (defaults to a unique id per DryRunDriver instance). */
  sessionId?: string;
}

/**
 * Purely in-memory model of what a successful Jianying session looks like. It is intentionally
 * optimistic for valid plans and deterministic: every action either satisfies its postconditions
 * or throws DriverError (so missing evidence is loud, not silent).
 */
export class DryRunDriver implements DesktopAutomationDriver {
  readonly name = "dry-run";
  readonly sessionId: string;
  private state = freshState();
  /** Every executed action for the audit trail. */
  readonly log: Array<{ actionId: string; index: number; phase: string; type: string; summary: string }> = [];
  /** Actions that have already run in this process (used for idempotent resume tests). */
  readonly executed = new Set<string>();
  private readonly failOnce = new Map<string, { remaining: number; code: "TIMEOUT" | "FOCUS_LOST" | "ELEMENT_NOT_FOUND" }>();
  private readonly defaultFailCode: "TIMEOUT" | "FOCUS_LOST" | "ELEMENT_NOT_FOUND";

  constructor(options: DryRunDriverOptions = {}) {
    dryRunSessionSeq += 1;
    this.sessionId = options.sessionId ?? `dry-run-session-${dryRunSessionSeq}`;
    this.defaultFailCode = options.failCode ?? "TIMEOUT";
    if (options.failOnce) {
      for (const [k, v] of Object.entries(options.failOnce)) {
        this.failOnce.set(k, { remaining: v, code: this.defaultFailCode });
      }
    }
  }

  /** Simulate one retryable failure on the next attempt of `actionId` (used by tests). */
  injectTransientFailure(actionId: string, code: "TIMEOUT" | "FOCUS_LOST" | "ELEMENT_NOT_FOUND" = this.defaultFailCode): void {
    this.failOnce.set(actionId, { remaining: 1, code });
  }

  /** Snapshot for assertions/debugging. */
  snapshot(): {
    focused: boolean;
    foregrounded: boolean;
    draftCreated: boolean;
    draftTitle?: string;
    saved: boolean;
    imported: string[];
    clips: Array<SimClip>;
    captions: Array<{ id: string; text: string; startMs: number; endMs: number; styleId?: string }>;
    animations: Array<{ subject: string; kind: string; presetId: string }>;
  } {
    return {
      focused: this.state.focused,
      foregrounded: this.state.foregrounded,
      draftCreated: this.state.draftCreated,
      draftTitle: this.state.draftTitle,
      saved: this.state.saved,
      imported: [...this.state.imported],
      clips: [...this.state.clips.values()].map((c) => ({ ...c })),
      captions: [...this.state.captions.entries()].map(([id, c]) => ({ id, ...c })),
      animations: [...this.state.animations.entries()].map(([subject, a]) => ({ subject, ...a })),
    };
  }

  async execute(action: CuaAction, context: DriverContext): Promise<void> {
    if (context.signal?.aborted) {
      throw new DriverError("TIMEOUT", `dry-run aborted before executing ${action.id}`, false);
    }
    // Safety is checked by the runner too; the driver refuses unsafe actions as a second line.
    const unsafe = evaluateActionSafety(action);
    if (!unsafe.ok) throw new DriverError("SAFETY_VIOLATION", unsafe.reason ?? "unsafe action");

    const failure = this.failOnce.get(action.id);
    if (failure && failure.remaining > 0) {
      failure.remaining -= 1;
      throw new DriverError(failure.code, `dry-run injected transient ${failure.code} on ${action.id}`, true);
    }

    const summary = this.applySimulatedEffect(action);
    this.executed.add(action.id);
    this.log.push({ actionId: action.id, index: action.index, phase: action.phase, type: action.type, summary });
  }

  async observe(assertion: Assertion, context?: DriverContext): Promise<boolean> {
    if (context?.signal?.aborted) {
      throw new DriverError("TIMEOUT", `dry-run observe aborted for ${assertion.check}`, false);
    }
    const s = this.state;
    const subject = assertion.subject;
    switch (assertion.check) {
      case "app_focused":
        return s.focused || s.foregrounded;
      case "window_foregrounded":
        return s.foregrounded;
      case "draft_created":
        return s.draftCreated;
      case "draft_saved":
        return s.saved;
      case "asset_imported":
        return subject === undefined ? s.imported.size > 0 : s.imported.has(subject);
      case "asset_on_track":
        return subject === undefined ? s.clips.size > 0 : s.clips.has(subject);
      case "clip_selected":
        return subject === undefined ? s.selected !== undefined : s.selected === subject;
      case "clip_duration_set":
        return subject === undefined ? s.alignedClips.size > 0 : s.alignedClips.has(subject);
      case "caption_generated":
        if (subject === undefined || subject === "auto-captions" || subject === "caption-target") {
          return s.captions.size > 0;
        }
        return s.captions.has(subject);
      case "animation_applied":
        return subject === undefined ? s.animations.size > 0 : s.animations.has(subject);
      case "timeline_matches":
        return s.clips.size > 0;
      default:
        return false;
    }
  }

  private applySimulatedEffect(action: CuaAction): string {
    const s = this.state;
    switch (action.type) {
      case "launch_or_focus":
        s.focused = true;
        s.foregrounded = true;
        s.ownedWindow = true;
        return "JianyingPro window launched/foregrounded (simulated)";
      case "create_draft": {
        if (s.draftCreated) throw new DriverError("DRIVER_ERROR", "a draft is already open");
        s.draftCreated = true;
        s.saved = false;
        return `created draft '${String(action.params.draftTitle ?? "")}'`;
      }
      case "type_text": {
        const text = String(action.params.text ?? "");
        if (action.phase === "create_draft") {
          s.draftTitle = text;
          return `typed draft title '${text}'`;
        }
        if (action.phase === "generate_captions") {
          const captionId = String(action.params.captionId ?? "");
          s.captions.set(captionId, {
            text,
            startMs: Number(action.params.startMs ?? 0),
            endMs: Number(action.params.endMs ?? 0),
            styleId: action.params.styleId as string | undefined,
          });
          return `set caption ${captionId} text`;
        }
        return `typed ${text.length} chars`;
      }
      case "click_control": {
        const name = action.target?.name ?? "";
        if (name === "识别字幕") {
          // Speech recognition succeeded: ensure at least the caption track exists.
          if (s.captions.size === 0) s.captions.set("auto", { text: "", startMs: 0, endMs: 0 });
          return "audio speech captions generated (simulated)";
        }
        if (action.target?.role === "listitem") {
          // Selecting a clip (the track row lists clips by their asset id) moves the selection.
          const assetId = typeof action.params.assetId === "string" ? action.params.assetId : undefined;
          if (assetId !== undefined && name === assetId) {
            s.selected = String(action.params.shotId ?? assetId);
            return `selected ${s.selected} (${assetId})`;
          }
          // Applying a native preset is a click on the preset list item.
          if (action.phase === "apply_text_or_animation" && action.params.presetId !== undefined) {
            const shotId = String(action.params.shotId ?? "");
            s.animations.set(shotId, { kind: String(action.params.kind), presetId: String(action.params.presetId) });
            return `applied ${String(action.params.kind)} preset '${String(action.params.presetId)}' to ${shotId}`;
          }
        }
        return `clicked '${name || action.title}'`;
      }
      case "import_assets": {
        const assetId = String(action.params.assetId ?? "");
        s.imported.add(assetId);
        return `imported ${assetId} <- ${String(action.params.path ?? "")}`;
      }
      case "drag_to_track": {
        const assetId = String(action.params.assetId ?? "");
        const track = String(action.params.track ?? "main");
        const startMs = Number(action.params.startMs ?? 0);
        const endMs = Number(action.params.endMs ?? 0);
        if (!s.imported.has(assetId)) throw new DriverError("PRECONDITION_FAILED", `cannot place ${assetId}: not imported`);
        s.clips.set(assetId, { assetId, track, startMs, endMs });
        s.maxEndMs = Math.max(s.maxEndMs, endMs);
        s.selected = assetId;
        return `placed ${assetId} on ${track} at [${startMs}, ${endMs}]ms`;
      }
      case "set_duration": {
        const assetId = String(action.params.assetId ?? "");
        const clip = s.clips.get(assetId);
        if (!clip) throw new DriverError("PRECONDITION_FAILED", `cannot set duration for ${assetId}: no clip`);
        clip.startMs = Number(action.params.startMs ?? clip.startMs);
        clip.endMs = Number(action.params.endMs ?? clip.endMs);
        s.alignedClips.add(assetId);
        s.maxEndMs = Math.max(s.maxEndMs, clip.endMs);
        return `aligned ${assetId} to [${clip.startMs}, ${clip.endMs}]ms`;
      }
      case "hotkey":
      case "press_key":
        return `pressed ${String(action.params.keys ?? action.params.key ?? "")}`;
      case "wait_for":
        return "condition observed before timeout (simulated)";
      case "screenshot":
        return "screenshot captured (simulated, no image bytes)";
      case "verify_timeline":
        return "timeline state verified (simulated)";
      case "save_draft": {
        if (!s.draftCreated) throw new DriverError("PRECONDITION_FAILED", "no draft to save");
        s.saved = true;
        s.draftTitle = String(action.params.draftTitle ?? s.draftTitle ?? "");
        return `saved editable draft '${s.draftTitle}'`;
      }
      default:
        throw new DriverError("DRIVER_ERROR", `unsupported action type ${action.type satisfies string}`);
    }
  }
}

/* ----------------------------------------------------------------------------- */
/* Accessibility tree parsing & pre-write safety resolution                      */
/* ----------------------------------------------------------------------------- */

export interface ParsedTreeNode {
  /** Unique 0-based ordinal within the parsed tree (immune to duplicate accessibility indices). */
  nodeId: number;
  index: number;
  role: string;
  name: string;
  raw: string;
  depth: number;
  parentNodeId?: number;
  parentIndex?: number;
  disabled: boolean;
}

const DIALOG_ROLES = new Set(["dialog", "alertdialog", "alert", "modal", "sheet", "popup", "messagebox"]);
const EDITABLE_ROLES = new Set(["edit", "textbox", "textfield", "input", "combobox", "searchbox", "textarea"]);
const TEXT_ROLES = new Set(["text", "statictext", "label", "文本"]);
const STATUS_CONTAINER_ROLES = new Set(["status", "statusbar", "titlebar", "toolbar", "header"]);

function normalizeRole(role: string): string {
  return role.trim().toLowerCase().replace(/[\s_-]+/g, "");
}

function rolesMatch(actualRole: string, expectedRole: string): boolean {
  const actual = normalizeRole(actualRole);
  const expected = normalizeRole(expectedRole);
  if (actual === expected) return true;
  if (EDITABLE_ROLES.has(expected) && EDITABLE_ROLES.has(actual)) return true;
  if (TEXT_ROLES.has(expected) && TEXT_ROLES.has(actual)) return true;
  return false;
}

function isEditableRole(role: string): boolean {
  return EDITABLE_ROLES.has(normalizeRole(role));
}

function isDialogRole(role: string): boolean {
  return DIALOG_ROLES.has(normalizeRole(role));
}

/**
 * Parse compact accessibility tree output such as:
 *   `[12] button "保存"`
 *   `  [13] edit "草稿名称"`
 *   `3: listitem "主轨"`
 * preserving exact parent/child hierarchy by unique `nodeId` (never corrupted by duplicate `[index]`).
 */
export function parseAccessibilityTree(treeText: string): ParsedTreeNode[] {
  const nodes: ParsedTreeNode[] = [];
  const stack: Array<{ depth: number; nodeId: number; index: number }> = [];

  for (const rawLine of treeText.split(/\r?\n/)) {
    if (!rawLine.trim()) continue;
    const prefixMatch = /^([\s│├└─|`+-]*)(?:\[(\d+)\]|(\d+)\s*[:.)])\s+(.*)$/.exec(rawLine);
    if (!prefixMatch) continue;

    const indentStr = prefixMatch[1] ?? "";
    const depth = indentStr.replace(/\t/g, "  ").length;
    const index = Number(prefixMatch[2] ?? prefixMatch[3]);
    const rest = (prefixMatch[4] ?? "").trim();
    if (!Number.isInteger(index) || !rest) continue;

    let role = "";
    let name = "";
    let tail = "";

    const quotedMatch = /^([^\s"]+)\s+"((?:\\.|[^"\\])*)"(.*)$/.exec(rest);
    if (quotedMatch) {
      role = quotedMatch[1]!.trim();
      name = quotedMatch[2]!.replace(/\\"/g, '"').replace(/\\\\/g, "\\").trim();
      tail = (quotedMatch[3] ?? "").trim();
    } else {
      const singleQuotedMatch = /^([^\s']+)\s+'((?:\\.|[^'\\])*)'(.*)$/.exec(rest);
      if (singleQuotedMatch) {
        role = singleQuotedMatch[1]!.trim();
        name = singleQuotedMatch[2]!.replace(/\\'/g, "'").replace(/\\\\/g, "\\").trim();
        tail = (singleQuotedMatch[3] ?? "").trim();
      } else {
        const parts = rest.split(/\s+/);
        role = (parts[0] ?? "").trim();
        name = parts.slice(1).join(" ").trim();
      }
    }

    while (stack.length > 0 && stack[stack.length - 1]!.depth >= depth) {
      stack.pop();
    }
    const parent = stack.length > 0 ? stack[stack.length - 1]! : undefined;
    const disabled = /\bdisabled\b|\(disabled\)|enabled=false/i.test(tail) || /\bdisabled\b/i.test(rawLine);
    const nodeId = nodes.length;

    nodes.push({
      nodeId,
      index,
      role,
      name,
      raw: rawLine.trim(),
      depth,
      parentNodeId: parent?.nodeId,
      parentIndex: parent?.index,
      disabled,
    });
    stack.push({ depth, nodeId, index });
  }

  return nodes;
}

function getAncestors(node: ParsedTreeNode, nodes: readonly ParsedTreeNode[]): ParsedTreeNode[] {
  const result: ParsedTreeNode[] = [];
  let cursor = node.parentNodeId;
  const visited = new Set<number>([node.nodeId]);
  while (cursor !== undefined && !visited.has(cursor)) {
    visited.add(cursor);
    const parent = nodes[cursor];
    if (!parent) break;
    result.push(parent);
    cursor = parent.parentNodeId;
  }
  return result;
}

function isInsideTimelineContext(node: ParsedTreeNode, nodes: readonly ParsedTreeNode[]): boolean {
  const ancestors = getAncestors(node, nodes);
  return ancestors.some((a) => /时间轴|timeline|主轨|画中画|轨道|track/i.test(a.name));
}

function isInsideMediaBinContext(node: ParsedTreeNode, nodes: readonly ParsedTreeNode[]): boolean {
  const ancestors = getAncestors(node, nodes);
  return ancestors.some((a) => /^(?:媒体|素材库|media(?:\s*bin|\s*library)?)$/i.test(a.name.trim()) || /素材库|media\s*bin|media\s*library/i.test(a.name));
}

function findDuplicateIndices(nodes: readonly ParsedTreeNode[]): number[] {
  const seen = new Set<number>();
  const duplicates = new Set<number>();
  for (const node of nodes) {
    if (seen.has(node.index)) duplicates.add(node.index);
    else seen.add(node.index);
  }
  return [...duplicates].sort((a, b) => a - b);
}

export interface TargetResolutionOptions {
  requireEditable?: boolean;
  policy?: SafetyPolicy;
}

/**
 * Strictly resolve a single safe accessibility element from a fresh tree before any write.
 * Refuses:
 *  - duplicate `[index]` collisions anywhere in the tree (prevents mis-clicking across containers)
 *  - ANY dangerous (paid/export/delete/VIP) surface anywhere in the window tree (dialogs, banners, static text, controls)
 *  - substring-only matches (exact normalized name + role required)
 *  - ambiguous matches (>1 candidates) or disabled elements
 *  - generic confirmation buttons ("Confirm", "确定", "OK"...) unless inside a strictly allowlisted safe dialog title
 */
export function resolveSafeTargetElement(
  treeText: string,
  target: Pick<TargetLocator, "role" | "name">,
  options: TargetResolutionOptions = {},
): ParsedTreeNode {
  const expectedName = target.name?.trim() ?? "";
  if (!expectedName) {
    throw new DriverError("DRIVER_ERROR", "write target must specify an explicit non-empty element name", false);
  }
  const nodes = parseAccessibilityTree(treeText);
  if (nodes.length === 0) {
    throw new DriverError("ELEMENT_NOT_FOUND", "accessibility tree contains no parseable elements", false);
  }

  // 1. Refuse trees with duplicate [index] values across containers: --element-index / element_token would be ambiguous.
  const duplicateIndices = findDuplicateIndices(nodes);
  if (duplicateIndices.length > 0) {
    throw new DriverError(
      "DRIVER_ERROR",
      `ambiguous accessibility tree: duplicate element indices [${duplicateIndices.join(", ")}] across containers`,
      false,
    );
  }

  // 2. Whole-window safety scan: refuse ANY write whenever ANY visible surface (dialog, banner,
  //    static text, upsell strip, delete confirmation, etc.) carries paid/export/delete cues.
  for (const node of nodes) {
    const surfaceEval = evaluateUiTextSafety(`${node.name}\n${node.raw}`, options.policy);
    if (!surfaceEval.ok) {
      throw new DriverError(
        "SAFETY_VIOLATION",
        `refused write while dangerous UI surface [${node.index}] ${node.role} "${node.name}" is visible: ${surfaceEval.reason}`,
        false,
      );
    }
  }

  const lowerExpected = expectedName.toLowerCase();

  // 3. Match strictly by exact normalized name + role (and editable role when typing).
  const exactNameNodes = nodes.filter((node) => node.name.trim().toLowerCase() === lowerExpected);
  const matched = exactNameNodes.filter((node) => {
    if (options.requireEditable && !isEditableRole(node.role)) return false;
    if (target.role && !rolesMatch(node.role, target.role)) return false;
    return true;
  });

  if (matched.length === 0) {
    throw new DriverError(
      "ELEMENT_NOT_FOUND",
      `no exact ${target.role ?? (options.requireEditable ? "editable" : "matching")} element named '${expectedName}' in live tree`,
      true,
    );
  }

  if (matched.length > 1) {
    throw new DriverError(
      "DRIVER_ERROR",
      `ambiguous target '${expectedName}': matched ${matched.length} elements (${matched.map((m) => `[${m.index}]`).join(", ")})`,
      false,
    );
  }

  const candidate = matched[0]!;
  if (candidate.disabled) {
    throw new DriverError("DRIVER_ERROR", `target element [${candidate.index}] '${candidate.name}' is disabled`, false);
  }

  // 4. Generic confirm labels ("Confirm", "OK", "确定", "确认") are ONLY permitted inside a
  //    strictly allowlisted non-destructive dialog title (e.g. "新建项目"); generic titles like
  //    "提示" / "Notice" / "确认" are refused because they may mask delete/overwrite prompts.
  const ancestors = getAncestors(candidate, nodes);
  const enclosingDialog = ancestors.find((a) => isDialogRole(a.role));
  if (isGenericConfirmLabel(candidate.name)) {
    if (!enclosingDialog || !isAllowlistedSafeDialogTitle(enclosingDialog.name)) {
      throw new DriverError(
        "SAFETY_VIOLATION",
        `refused generic confirmation control [${candidate.index}] "${candidate.name}" inside non-allowlisted dialog '${enclosingDialog?.name ?? "none"}'`,
        false,
      );
    }
  }

  return candidate;
}

/**
 * Find the unique numeric element index whose parsed exact name matches `needle` (and optional role)
 * and passes UI safety + global index uniqueness checks. Returns undefined on misses, ambiguity, or collision.
 */
export function findElementIndex(treeText: string, needle: string, options: { role?: string } = {}): number | undefined {
  const expected = needle.trim();
  if (!expected) return undefined;
  const lower = expected.toLowerCase();
  const nodes = parseAccessibilityTree(treeText);
  if (findDuplicateIndices(nodes).length > 0) return undefined;
  const matches = nodes.filter((node) => {
    if (node.name.trim().toLowerCase() !== lower) return false;
    if (options.role && !rolesMatch(node.role, options.role)) return false;
    return true;
  });
  if (matches.length !== 1) return undefined;
  const candidate = matches[0]!;
  if (!evaluateUiTextSafety(`${candidate.name}\n${candidate.raw}`).ok) return undefined;
  return candidate.index;
}

/* ----------------------------------------------------------------------------- */
/* OrcaComputerDriver                                                            */
/* ----------------------------------------------------------------------------- */

export interface CommandInvokeOptions {
  timeoutMs: number;
  signal?: AbortSignal;
  stdin?: string;
}

export interface CommandInvoker {
  (command: string, args: string[], options: CommandInvokeOptions): Promise<{ stdout: string; stderr: string; exitCode: number }>;
}

function defaultInvoker(): CommandInvoker {
  return (command, args, options) =>
    new Promise((resolve, reject) => {
      if (options.signal?.aborted) {
        reject(new DriverError("TIMEOUT", `${command} aborted before launch`, false));
        return;
      }
      const controller = new AbortController();
      const onExternalAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", onExternalAbort, { once: true });
      const timer = setTimeout(() => controller.abort(), options.timeoutMs);

      const child = execFile(
        command,
        args,
        { timeout: options.timeoutMs, signal: controller.signal, windowsHide: true, maxBuffer: 8 * 1024 * 1024 },
        (error, stdout, stderr) => {
          clearTimeout(timer);
          options.signal?.removeEventListener("abort", onExternalAbort);
          if (error) {
            const code = (error as NodeJS.ErrnoException).code;
            if (code === "ERR_CHILD_PROCESS_STDIO_MAXBUFFER") return reject(new DriverError("DRIVER_ERROR", "driver output too large"));
            if (controller.signal.aborted || options.signal?.aborted || code === "ABORT_ERR") {
              return reject(new DriverError("TIMEOUT", `${command} timed out or was aborted after ${options.timeoutMs}ms`, true));
            }
            reject(new DriverError("DRIVER_ERROR", `${command} failed: ${error.message}\n${stderr ?? ""}`.trim()));
            return;
          }
          resolve({ stdout: String(stdout ?? ""), stderr: String(stderr ?? ""), exitCode: 0 });
        },
      );
      if (options.stdin !== undefined && child.stdin) {
        child.stdin.end(options.stdin);
      }
    });
}

export interface OrcaComputerDriverOptions {
  /** `orca` CLI executable (defaults to env ORCA_CLI_COMMAND or "orca"). */
  orcaCommand?: string;
  /** `cua-driver` CLI executable for the cua-driver transport (defaults to env CUA_DRIVER_COMMAND or "cua-driver"). */
  cuaDriverCommand?: string;
  /** Which transport to use. Default "orca". */
  transport?: "orca" | "cua-driver";
  /** Target app selector for `--app`: must be JianyingPro (or verified pid:N). Default "JianyingPro". */
  app?: string;
  /** Owned window id (from list-windows) when the driver must target one exact window. */
  windowId?: string;
  /** Optional explicit session namespace label shared across calls. */
  sessionId?: string;
  /** Default per-command timeout (ms, capped at 120000 for wait). */
  timeoutMs?: number;
  /** Injected invoker for tests (defaults to execFile). */
  invoker?: CommandInvoker;
  /** When true, suppresses all real/injected command execution and records intended invocations instead. */
  dryInvoke?: boolean;
  /** Extra arguments appended to `orca computer` commands, e.g. `["--worktree","..."]`. */
  globalArgs?: string[];
}

export interface RecordedDryInvocation {
  command: string;
  args: string[];
  stdin?: string;
}

interface ParsedWindowEnvelope {
  ok?: boolean;
  error?: string;
  windowId?: string;
  appName?: string;
  title?: string;
  focused?: boolean;
  minimized?: boolean;
  sessionId?: string;
  snapshotId?: string;
  treeText: string;
  rawEnvelope: Record<string, unknown>;
}

const SUPPORTED_LIVE_ACTIONS: ReadonlySet<CuaActionType> = new Set<CuaActionType>([
  "launch_or_focus",
  "screenshot",
  "wait_for",
  "verify_timeline",
  "click_control",
  "type_text",
]);

/**
 * Live adapter for `orca computer` (background-safe) and `cua-driver`.
 *
 * Security & ownership policy:
 *  - Only JianyingPro app targets are accepted.
 *  - Every write requires an explicit `windowId` and fresh live window verification proving
 *    owned windowId, Jianying process/app, Jianying window title, foreground/focused state,
 *    matching session id (when reported), and safe unique accessibility element resolution.
 *  - Unsupported actions and uncalibrated coordinate gestures are refused at preflight BEFORE
 *    any desktop access.
 */
export class OrcaComputerDriver implements DesktopAutomationDriver {
  readonly name: string;
  readonly sessionId: string;
  readonly supportedActionTypes: ReadonlySet<CuaActionType> = SUPPORTED_LIVE_ACTIONS;
  readonly dryInvocations: RecordedDryInvocation[] = [];

  private readonly options: Required<Pick<OrcaComputerDriverOptions, "orcaCommand" | "cuaDriverCommand" | "transport" | "app" | "timeoutMs">> &
    OrcaComputerDriverOptions;
  private readonly invoke: CommandInvoker;

  constructor(options: OrcaComputerDriverOptions = {}) {
    const transport = options.transport ?? "orca";
    if (transport !== "orca" && transport !== "cua-driver") {
      throw new DriverError("VALIDATION_ERROR", `unsupported transport '${String(transport)}' (expected 'orca' or 'cua-driver')`, false);
    }
    const app = (options.app ?? "JianyingPro").trim();
    if (!isAllowedJianyingApp(app)) {
      throw new DriverError("SAFETY_VIOLATION", `refused non-Jianying app target '${app}'`, false);
    }
    const timeoutMs = options.timeoutMs ?? 30000;
    if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) {
      throw new DriverError("VALIDATION_ERROR", `invalid timeoutMs (${String(timeoutMs)})`, false);
    }

    const orcaCommand = options.orcaCommand ?? process.env.ORCA_CLI_COMMAND ?? "orca";
    const cuaDriverCommand = options.cuaDriverCommand ?? process.env.CUA_DRIVER_COMMAND ?? "cua-driver";
    const windowId = options.windowId?.trim() || undefined;

    this.options = {
      ...options,
      orcaCommand,
      cuaDriverCommand,
      transport,
      app,
      windowId,
      timeoutMs,
    };
    this.invoke = options.invoker ?? defaultInvoker();
    this.name = transport === "orca" ? "orca-computer" : "cua-driver";
    this.sessionId =
      options.sessionId?.trim() || `${this.name}:${app}:${windowId ?? "no-window"}`;
  }

  /** Build the argv for one `orca computer` subcommand. Exposed for tests. */
  buildOrcaArgs(subcommand: string, extra: string[]): string[] {
    const globalArgs = this.options.globalArgs ?? [];
    return ["computer", subcommand, ...extra, ...globalArgs, "--json"];
  }

  /** Build the argv for one `cua-driver` CLI tool invocation. Exposed for tests. */
  buildCuaDriverArgs(tool: string, payload: Record<string, unknown>): string[] {
    return [tool, JSON.stringify(payload)];
  }

  /**
   * Preflight check executed by the runner BEFORE touching the desktop at all.
   * Refuses dryInvoke mode, missing windowId, or any action/gesture this transport cannot safely execute.
   */
  preflight(plan: CuaActionPlan): void {
    if (this.options.dryInvoke) {
      throw new DriverError("DRIVER_ERROR", "preflight refused: dryInvoke mode disables live execution", false);
    }
    if (!this.options.windowId) {
      throw new DriverError("FOCUS_LOST", "preflight refused: live execution requires an explicit owned windowId", false);
    }
    const unsupported: string[] = [];
    for (const action of plan.actions) {
      if (!this.supportedActionTypes.has(action.type)) {
        unsupported.push(`${action.id}(${action.type})`);
      } else if (action.target?.kind === "coordinate") {
        unsupported.push(`${action.id}(coordinate)`);
      }
    }
    if (unsupported.length > 0) {
      throw new DriverError(
        "DRIVER_ERROR",
        `preflight refused before desktop access: ${this.name} does not support live execution of [${unsupported.join(", ")}]`,
        false,
      );
    }
  }

  private resolveSessionLabel(context?: DriverContext): string {
    return this.options.sessionId?.trim() || context?.runId?.trim() || this.sessionId;
  }

  private async runTransportCommand(
    command: string,
    args: string[],
    invokeOptions: CommandInvokeOptions,
  ): Promise<{ stdout: string; stderr: string; exitCode: number }> {
    if (invokeOptions.signal?.aborted) {
      throw new DriverError("TIMEOUT", `operation aborted before invoking ${command}`, false);
    }
    if (this.options.dryInvoke) {
      this.dryInvocations.push({
        command,
        args: [...args],
        ...(invokeOptions.stdin !== undefined ? { stdin: invokeOptions.stdin } : {}),
      });
      throw new DriverError("DRIVER_ERROR", `dryInvoke enabled: suppressed ${command} ${args[0] ?? ""}`.trim(), false);
    }
    return this.invoke(command, args, invokeOptions);
  }

  /** Run a fresh read-only state capture, returning the parsed JSON envelope. Never caches stale trees. */
  async getAppState(context?: DriverContext): Promise<Record<string, unknown>> {
    const timeoutMs = context?.timeoutMs ?? this.options.timeoutMs;
    const session = this.resolveSessionLabel(context);
    if (this.options.transport === "cua-driver") {
      const payload: Record<string, unknown> = {
        app: this.options.app,
        max_elements: 120,
        include_screenshot: false,
        session,
      };
      if (this.options.windowId) payload.window_id = this.options.windowId;
      const args = this.buildCuaDriverArgs("get_window_state", payload);
      const result = await this.runTransportCommand(this.options.cuaDriverCommand, args, { timeoutMs, signal: context?.signal });
      return parseEnvelope(result.stdout);
    }

    const extra = ["--app", this.options.app, "--max-elements", "120", "--no-screenshot", "--session", session];
    if (this.options.windowId) extra.push("--window-id", this.options.windowId);
    const args = this.buildOrcaArgs("get-app-state", extra);
    const result = await this.runTransportCommand(this.options.orcaCommand, args, { timeoutMs, signal: context?.signal });
    return parseEnvelope(result.stdout);
  }

  private validateLiveWindow(
    envelope: Record<string, unknown>,
    expectedSession?: string,
    expectedTitlePattern?: string,
  ): { ok: true; info: ParsedWindowEnvelope } | { ok: false; code: ErrorCode; reason: string } {
    if (!this.options.windowId) {
      return { ok: false, code: "FOCUS_LOST", reason: "no owned windowId configured" };
    }
    const info = parseWindowEnvelope(envelope);
    if (info.ok === false || info.error) {
      return { ok: false, code: "DRIVER_ERROR", reason: `driver reported error: ${info.error ?? "ok=false"}` };
    }
    if (!info.treeText || isErrorTreeText(info.treeText)) {
      return { ok: false, code: "FOCUS_LOST", reason: `empty or error accessibility tree: '${info.treeText}'` };
    }
    if (!info.windowId || info.windowId !== this.options.windowId) {
      return {
        ok: false,
        code: "FOCUS_LOST",
        reason: `windowId ownership mismatch: expected '${this.options.windowId}', got '${info.windowId ?? "missing"}'`,
      };
    }
    if (!info.appName || !isJianyingProcessOrApp(info.appName)) {
      return {
        ok: false,
        code: "SAFETY_VIOLATION",
        reason: `cross-app window rejected: expected JianyingPro, got '${info.appName ?? "missing"}'`,
      };
    }
    if (!info.title || !/剪映|jianying/i.test(info.title)) {
      return {
        ok: false,
        code: "FOCUS_LOST",
        reason: `window title does not belong to Jianying: '${info.title ?? "missing"}'`,
      };
    }
    if (
      expectedTitlePattern &&
      !/^(?:剪映|jianying(?:pro)?)$/i.test(expectedTitlePattern.trim()) &&
      !info.title.toLowerCase().includes(expectedTitlePattern.toLowerCase())
    ) {
      return {
        ok: false,
        code: "FOCUS_LOST",
        reason: `window title '${info.title}' does not match expected pattern '${expectedTitlePattern}'`,
      };
    }
    if (info.minimized === true) {
      return { ok: false, code: "FOCUS_LOST", reason: "target Jianying window is minimized" };
    }
    if (info.focused !== true) {
      return { ok: false, code: "FOCUS_LOST", reason: "target Jianying window is not focused/foregrounded" };
    }
    if (info.sessionId && expectedSession && info.sessionId !== expectedSession) {
      return {
        ok: false,
        code: "FOCUS_LOST",
        reason: `session ownership mismatch: expected '${expectedSession}', got '${info.sessionId}'`,
      };
    }
    return { ok: true, info };
  }

  private assertLiveWindowForWrite(
    envelope: Record<string, unknown>,
    action: CuaAction,
    expectedSession: string,
  ): ParsedWindowEnvelope {
    const verdict = this.validateLiveWindow(envelope, expectedSession, action.focusCheck.windowTitlePattern);
    if (!verdict.ok) {
      throw new DriverError(verdict.code, `write blocked for '${action.id}': ${verdict.reason}`, false);
    }
    return verdict.info;
  }

  async execute(action: CuaAction, context: DriverContext): Promise<void> {
    if (context.signal?.aborted) {
      throw new DriverError("TIMEOUT", `action '${action.id}' aborted before execution`, false);
    }
    const unsafe = evaluateActionSafety(action);
    if (!unsafe.ok) throw new DriverError("SAFETY_VIOLATION", unsafe.reason ?? "unsafe action");

    if (!this.supportedActionTypes.has(action.type)) {
      throw new DriverError(
        "DRIVER_ERROR",
        `OrcaComputerDriver (${this.name}) does not support '${action.type}' without a host-calibrated driver`,
        false,
      );
    }

    const session = this.resolveSessionLabel(context);

    switch (action.type) {
      case "launch_or_focus": {
        if (this.options.transport === "cua-driver") {
          const listRes = await this.runTransportCommand(
            this.options.cuaDriverCommand,
            this.buildCuaDriverArgs("list_apps", {}),
            { timeoutMs: context.timeoutMs, signal: context.signal },
          );
          assertAppListedIfPresent(parseEnvelope(listRes.stdout));
        } else {
          const listRes = await this.runTransportCommand(
            this.options.orcaCommand,
            this.buildOrcaArgs("list-apps", []),
            { timeoutMs: context.timeoutMs, signal: context.signal },
          );
          assertAppListedIfPresent(parseEnvelope(listRes.stdout));
        }
        const state = await this.getAppState(context);
        const verdict = this.validateLiveWindow(state, session, action.focusCheck.windowTitlePattern);
        if (!verdict.ok) {
          throw new DriverError(verdict.code, `launch_or_focus verification failed: ${verdict.reason}`, verdict.code === "FOCUS_LOST");
        }
        return;
      }
      case "screenshot":
      case "verify_timeline": {
        const state = await this.getAppState(context);
        const verdict = this.validateLiveWindow(state, session, action.focusCheck.windowTitlePattern);
        if (!verdict.ok) {
          throw new DriverError(verdict.code, `${action.type} failed: ${verdict.reason}`, false);
        }
        return;
      }
      case "wait_for": {
        if (!this.options.windowId) {
          throw new DriverError("FOCUS_LOST", `wait_for '${action.id}' requires an owned windowId`, false);
        }
        const text = String(action.params.text ?? "");
        const requestedTimeout = Number(action.params.timeoutMs ?? this.options.timeoutMs);
        const rawTimeout = Number.isFinite(requestedTimeout) && requestedTimeout > 0 ? requestedTimeout : this.options.timeoutMs;
        const clampedTimeout = Math.min(MAX_WAIT_TIMEOUT_MS, Math.max(1, Math.floor(Math.min(rawTimeout, this.options.timeoutMs))));
        if (this.options.transport === "cua-driver") {
          const args = this.buildCuaDriverArgs("verify_state", {
            app: this.options.app,
            window_id: this.options.windowId,
            expect: { text },
            timeout_ms: clampedTimeout,
            session,
          });
          await this.runTransportCommand(this.options.cuaDriverCommand, args, {
            timeoutMs: Math.min(MAX_WAIT_TIMEOUT_MS + 2000, clampedTimeout + 2000),
            signal: context.signal,
          });
          return;
        }
        const extra = [
          "--app",
          this.options.app,
          "--text",
          text,
          "--timeout",
          String(clampedTimeout),
          "--window-id",
          this.options.windowId,
          "--session",
          session,
        ];
        await this.runTransportCommand(this.options.orcaCommand, this.buildOrcaArgs("wait", extra), {
          timeoutMs: Math.min(MAX_WAIT_TIMEOUT_MS + 2000, clampedTimeout + 2000),
          signal: context.signal,
        });
        return;
      }
      case "click_control": {
        if (!this.options.windowId) {
          throw new DriverError("FOCUS_LOST", `click_control '${action.id}' refused without an owned windowId`, false);
        }
        const target = action.target;
        if (!target) throw new DriverError("DRIVER_ERROR", `click_control '${action.id}' has no target`, false);
        if (target.kind === "coordinate") {
          throw new DriverError(
            "DRIVER_ERROR",
            `coordinate gesture '${action.id}' requires a calibrated window geometry profile; refusing uncalibrated click`,
            false,
          );
        }
        // Always capture a fresh state and verify live window ownership + dialog/control safety before clicking.
        const state = await this.getAppState(context);
        const info = this.assertLiveWindowForWrite(state, action, session);
        const resolved = resolveSafeTargetElement(info.treeText, target, { policy: action.safety });

        if (this.options.transport === "cua-driver") {
          if (!info.snapshotId) {
            throw new DriverError("DRIVER_ERROR", `cua-driver click '${action.id}' requires a snapshot_id to form element_token`, false);
          }
          const args = this.buildCuaDriverArgs("click", {
            app: this.options.app,
            window_id: this.options.windowId,
            element_token: `${info.snapshotId}:${resolved.index}`,
            session,
          });
          await this.runTransportCommand(this.options.cuaDriverCommand, args, { timeoutMs: context.timeoutMs, signal: context.signal });
          return;
        }

        const extra = [
          "--app",
          this.options.app,
          "--element-index",
          String(resolved.index),
          "--window-id",
          this.options.windowId,
          "--session",
          session,
          "--no-screenshot",
        ];
        await this.runTransportCommand(this.options.orcaCommand, this.buildOrcaArgs("click", extra), {
          timeoutMs: context.timeoutMs,
          signal: context.signal,
        });
        return;
      }
      case "type_text": {
        if (!this.options.windowId) {
          throw new DriverError("FOCUS_LOST", `type_text '${action.id}' refused without an owned windowId`, false);
        }
        const target = action.target;
        if (!target || target.kind !== "accessibility" || !target.name?.trim()) {
          throw new DriverError("DRIVER_ERROR", `type_text '${action.id}' requires an explicit accessibility input target`, false);
        }
        const text = String(action.params.text ?? "");
        // Always capture a fresh state and verify the exact editable target + dialog safety before typing.
        const state = await this.getAppState(context);
        const info = this.assertLiveWindowForWrite(state, action, session);
        const resolved = resolveSafeTargetElement(info.treeText, target, { requireEditable: true, policy: action.safety });

        if (this.options.transport === "cua-driver") {
          if (!info.snapshotId) {
            throw new DriverError("DRIVER_ERROR", `cua-driver type_text '${action.id}' requires a snapshot_id to form element_token`, false);
          }
          const args = this.buildCuaDriverArgs("type_text", {
            app: this.options.app,
            window_id: this.options.windowId,
            element_token: `${info.snapshotId}:${resolved.index}`,
            text,
            session,
          });
          await this.runTransportCommand(this.options.cuaDriverCommand, args, { timeoutMs: context.timeoutMs, signal: context.signal });
          return;
        }

        const useStdin = text.startsWith("--");
        const extra = [
          "--app",
          this.options.app,
          ...(useStdin ? ["--text-stdin"] : ["--text", text]),
          "--element-index",
          String(resolved.index),
          "--window-id",
          this.options.windowId,
          "--session",
          session,
          "--no-screenshot",
        ];
        await this.runTransportCommand(this.options.orcaCommand, this.buildOrcaArgs("type-text", extra), {
          timeoutMs: context.timeoutMs,
          signal: context.signal,
          ...(useStdin ? { stdin: text } : {}),
        });
        return;
      }
      default:
        throw new DriverError("DRIVER_ERROR", `unsupported action type ${String(action.type)}`, false);
    }
  }

  async observe(assertion: Assertion, context: DriverContext): Promise<boolean> {
    if (context.signal?.aborted) {
      throw new DriverError("TIMEOUT", `observe aborted for ${assertion.check}`, false);
    }
    const session = this.resolveSessionLabel(context);
    let state: Record<string, unknown>;
    try {
      state = await this.getAppState(context);
    } catch (error) {
      if (error instanceof DriverError && error.code === "TIMEOUT") throw error;
      return false;
    }

    const windowVerdict = this.validateLiveWindow(state, session);
    if (!windowVerdict.ok) return false;

    const info = windowVerdict.info;
    const nodes = parseAccessibilityTree(info.treeText);
    const subject = assertion.subject?.trim();
    const structured = extractStructuredState(state);

    switch (assertion.check) {
      case "window_foregrounded":
      case "app_focused": {
        if (!subject || /jianying|剪映/i.test(subject)) return true;
        if (structured.uiState && structured.uiState.toLowerCase() === subject.toLowerCase()) return true;
        if (structured.activeDialog && structured.activeDialog.toLowerCase() === subject.toLowerCase()) return true;
        if (info.title && info.title.toLowerCase().includes(subject.toLowerCase())) return true;
        return nodes.some((n) => n.name.toLowerCase() === subject.toLowerCase());
      }
      case "draft_created": {
        if (structured.draft) {
          if (structured.draft.created !== true) return false;
          return !subject || structured.draft.title === subject || Boolean(info.title?.includes(subject));
        }
        if (!subject) return false;
        const hasTitle = Boolean(info.title?.includes(subject)) || nodes.some((n) => n.name === subject);
        const hasWorkspace = nodes.some((n) => n.name === "媒体" || n.role.toLowerCase() === "region");
        return hasTitle && hasWorkspace;
      }
      case "draft_saved": {
        if (structured.draft) {
          if (structured.draft.saved !== true) return false;
          return !subject || structured.draft.title === subject || Boolean(info.title?.includes(subject));
        }
        // Without structured draft state, NEVER trust an isolated statictext "Saved" / "已保存".
        // Require explicit subject/draft identity AND a saved indicator scoped to a status/titlebar/draft container.
        if (!subject) return false;
        const hasExplicitUnsavedOrError = nodes.some((n) => /未保存|unsaved|保存失败|save\s*failed|error/i.test(n.name));
        if (hasExplicitUnsavedOrError) return false;
        const hasContextualSaved = nodes.some((n) => {
          if (!/^(?:已保存|saved|draft\s*saved)$/i.test(n.name.trim())) return false;
          const selfRole = normalizeRole(n.role);
          if (selfRole === "status" || selfRole === "statusbar") return true;
          const ancestors = getAncestors(n, nodes);
          return ancestors.some(
            (a) =>
              STATUS_CONTAINER_ROLES.has(normalizeRole(a.role)) ||
              /草稿|draft|状态|status|保存/i.test(a.name),
          );
        });
        if (!hasContextualSaved) return false;
        return Boolean(info.title?.includes(subject)) || nodes.some((n) => n.name === subject);
      }
      case "timeline_matches": {
        if (structured.timeline) {
          if (structured.timeline.matches !== true) return false;
          if (!subject) return true;
          if (Array.isArray(structured.timeline.tracks)) {
            return structured.timeline.tracks.includes(subject);
          }
          return true;
        }
        const timelineNodes = nodes.filter((n) => isInsideTimelineContext(n, nodes));
        if (timelineNodes.length === 0) return false;
        if (!subject) return timelineNodes.some((n) => normalizeRole(n.role) === "listitem");
        return timelineNodes.some((n) => n.name === subject);
      }
      case "asset_imported": {
        if (structured.mediaBin?.assets) {
          return subject ? structured.mediaBin.assets.includes(subject) : structured.mediaBin.assets.length > 0;
        }
        if (!subject) return false;
        return nodes.some(
          (n) => n.name === subject && normalizeRole(n.role) === "listitem" && isInsideMediaBinContext(n, nodes),
        );
      }
      case "asset_on_track": {
        if (structured.timeline?.clips) {
          return subject ? structured.timeline.clips.includes(subject) : structured.timeline.clips.length > 0;
        }
        if (!subject) return false;
        // Must reside inside a timeline/track container — never confuse a media-bin listitem with a placed track clip.
        return nodes.some(
          (n) =>
            n.name === subject &&
            normalizeRole(n.role) === "listitem" &&
            isInsideTimelineContext(n, nodes) &&
            !isInsideMediaBinContext(n, nodes),
        );
      }
      case "clip_selected": {
        if (structured.selectedClip !== undefined) {
          return subject ? structured.selectedClip === subject : structured.selectedClip.length > 0;
        }
        return false;
      }
      case "clip_duration_set": {
        if (structured.timeline?.alignedClips) {
          return subject ? structured.timeline.alignedClips.includes(subject) : structured.timeline.alignedClips.length > 0;
        }
        return false;
      }
      case "caption_generated": {
        if (structured.captions) {
          if (!subject || subject === "auto-captions" || subject === "caption-target") return structured.captions.length > 0;
          return structured.captions.includes(subject);
        }
        if (!subject) return false;
        return nodes.some((n) => n.name === subject);
      }
      case "animation_applied": {
        if (structured.animations) {
          return subject ? structured.animations.includes(subject) : structured.animations.length > 0;
        }
        return false;
      }
      default:
        return false;
    }
  }
}

/* ----------------------------------------------------------------------------- */
/* Envelope & State Extraction Helpers                                           */
/* ----------------------------------------------------------------------------- */

function asRecord(value: unknown): Record<string, unknown> | undefined {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : undefined;
}

function pickString(sources: Array<Record<string, unknown> | undefined>, keys: readonly string[]): string | undefined {
  for (const src of sources) {
    if (!src) continue;
    for (const key of keys) {
      const value = src[key];
      if (typeof value === "string" && value.trim().length > 0) return value.trim();
      if (typeof value === "number" && Number.isFinite(value)) return String(value);
    }
  }
  return undefined;
}

function pickBoolean(sources: Array<Record<string, unknown> | undefined>, keys: readonly string[]): boolean | undefined {
  for (const src of sources) {
    if (!src) continue;
    for (const key of keys) {
      const value = src[key];
      if (typeof value === "boolean") return value;
    }
  }
  return undefined;
}

function parseEnvelope(stdout: string): Record<string, unknown> {
  const trimmed = stdout.trim();
  if (!trimmed) return {};
  try {
    const parsed = JSON.parse(trimmed) as unknown;
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) return parsed as Record<string, unknown>;
  } catch {
    // non-JSON output: wrap it
  }
  return { raw: trimmed };
}

function isErrorTreeText(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed) return true;
  if (/^(?:error\b|window\s+not\s+found|no\s+window|window\s+closed|access\s+denied|permission\s+denied)/i.test(trimmed)) {
    return true;
  }
  return (
    parseAccessibilityTree(trimmed).length === 0 &&
    /\b(?:window\s+not\s+found|no\s+window|window\s+closed|access\s+denied|permission\s+denied)\b/i.test(trimmed)
  );
}

function extractTreeText(envelope: Record<string, unknown>): string {
  const result = asRecord(envelope.result);
  const snapshot = asRecord(result?.snapshot) ?? asRecord(envelope.snapshot);
  const candidates: unknown[] = [envelope.treeText, envelope.accessibility_tree, snapshot?.treeText, snapshot?.accessibility_tree, result?.treeText, envelope.raw];
  for (const c of candidates) {
    if (typeof c === "string" && c.trim().length > 0) return c;
  }
  return "";
}

function parseWindowEnvelope(envelope: Record<string, unknown>): ParsedWindowEnvelope {
  const result = asRecord(envelope.result);
  const snapshot = asRecord(result?.snapshot) ?? asRecord(envelope.snapshot);
  const win = asRecord(envelope.window) ?? asRecord(result?.window) ?? asRecord(snapshot?.window);
  const sources = [win, snapshot, result, envelope];

  const errorVal = envelope.error ?? result?.error;
  const error =
    typeof errorVal === "string"
      ? errorVal
      : asRecord(errorVal)?.message && typeof asRecord(errorVal)?.message === "string"
        ? String(asRecord(errorVal)!.message)
        : errorVal
          ? JSON.stringify(errorVal)
          : undefined;

  return {
    ok: pickBoolean([envelope, result], ["ok", "success"]),
    error,
    windowId: pickString(sources, ["windowId", "window_id", "id"]),
    appName: pickString(sources, ["processName", "process_name", "appName", "app_name", "app", "process"]),
    title: pickString(sources, ["windowTitle", "window_title", "title"]),
    focused: pickBoolean(sources, ["focused", "isForeground", "is_foreground", "foreground", "active"]),
    minimized: pickBoolean(sources, ["minimized", "isMinimized", "is_minimized"]),
    sessionId: pickString([envelope, result, snapshot], ["sessionId", "session_id", "session"]),
    snapshotId: pickString([snapshot, result, envelope], ["snapshotId", "snapshot_id"]),
    treeText: extractTreeText(envelope),
    rawEnvelope: envelope,
  };
}

interface StructuredUiState {
  uiState?: string;
  activeDialog?: string;
  selectedClip?: string;
  draft?: { created?: boolean; saved?: boolean; title?: string };
  timeline?: { matches?: boolean; tracks?: string[]; clips?: string[]; alignedClips?: string[] };
  mediaBin?: { assets?: string[] };
  captions?: string[];
  animations?: string[];
}

function stringArray(value: unknown): string[] | undefined {
  if (!Array.isArray(value)) return undefined;
  return value.filter((item): item is string => typeof item === "string");
}

function extractStructuredState(envelope: Record<string, unknown>): StructuredUiState {
  const result = asRecord(envelope.result);
  const stateObj = asRecord(envelope.state) ?? asRecord(result?.state) ?? result ?? envelope;
  const draftObj = asRecord(stateObj.draft);
  const timelineObj = asRecord(stateObj.timeline);
  const mediaBinObj = asRecord(stateObj.mediaBin) ?? asRecord(stateObj.media_bin);

  return {
    uiState: typeof stateObj.uiState === "string" ? stateObj.uiState : undefined,
    activeDialog: typeof stateObj.activeDialog === "string" ? stateObj.activeDialog : undefined,
    selectedClip: typeof stateObj.selectedClip === "string" ? stateObj.selectedClip : undefined,
    draft: draftObj
      ? {
          created: typeof draftObj.created === "boolean" ? draftObj.created : undefined,
          saved: typeof draftObj.saved === "boolean" ? draftObj.saved : undefined,
          title: typeof draftObj.title === "string" ? draftObj.title : undefined,
        }
      : undefined,
    timeline: timelineObj
      ? {
          matches: typeof timelineObj.matches === "boolean" ? timelineObj.matches : undefined,
          tracks: stringArray(timelineObj.tracks),
          clips: stringArray(timelineObj.clips),
          alignedClips: stringArray(timelineObj.alignedClips),
        }
      : undefined,
    mediaBin: mediaBinObj ? { assets: stringArray(mediaBinObj.assets) } : undefined,
    captions: stringArray(stateObj.captions),
    animations: stringArray(stateObj.animations),
  };
}

function assertAppListedIfPresent(envelope: Record<string, unknown>): void {
  const result = asRecord(envelope.result);
  const apps = envelope.apps ?? result?.apps;
  if (!Array.isArray(apps)) return;
  const found = apps.some((entry) => {
    if (typeof entry === "string") return isJianyingProcessOrApp(entry);
    const rec = asRecord(entry);
    if (!rec) return false;
    const candidate = pickString([rec], ["name", "app", "appName", "processName", "process"]);
    return candidate ? isJianyingProcessOrApp(candidate) : false;
  });
  if (!found) {
    throw new DriverError("FOCUS_LOST", "JianyingPro is not running in list-apps result", true);
  }
}

/** Build the cua-driver CLI argv for a read-only window state capture. */
export function cuaDriverStateArgs(app: string, options: { windowId?: string; session?: string } = {}): string[] {
  const payload: Record<string, unknown> = {
    app,
    max_elements: 120,
    include_screenshot: false,
  };
  if (options.windowId) payload.window_id = options.windowId;
  if (options.session) payload.session = options.session;
  return ["get_window_state", JSON.stringify(payload)];
}
