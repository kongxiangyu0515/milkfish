/**
 * Plan runner: executes a CuaActionPlan against a pluggable DesktopAutomationDriver with
 * preflight capability gating, precondition/postcondition verification, safety enforcement,
 * abortable timeouts (no blind replay of mutating steps), circuit breaker, and content/session-bound
 * resumable checkpoints.
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import {
  CuaActionPlanSchema,
  RunReportSchema,
  type Assertion,
  type CuaAction,
  type CuaActionPlan,
  type CuaActionType,
  type ErrorCode,
  type RunReport,
  type StepAudit,
} from "./types.js";
import { DriverError, type DesktopAutomationDriver, type DriverContext } from "./driver.js";
import { evaluateActionSafety } from "./safety.js";

const READONLY_ACTION_TYPES: ReadonlySet<CuaActionType> = new Set<CuaActionType>([
  "launch_or_focus",
  "wait_for",
  "screenshot",
  "verify_timeline",
]);

function isMutatingAction(action: CuaAction): boolean {
  return !READONLY_ACTION_TYPES.has(action.type);
}

/* ----------------------------------------------------------------------------- */
/* Deterministic plan & action fingerprinting                                    */
/* ----------------------------------------------------------------------------- */

function canonicalize(value: unknown): unknown {
  if (value === null || typeof value !== "object") return value;
  if (Array.isArray(value)) return value.map(canonicalize);
  const obj = value as Record<string, unknown>;
  const sorted: Record<string, unknown> = {};
  for (const key of Object.keys(obj).sort()) {
    const entry = obj[key];
    if (entry !== undefined) sorted[key] = canonicalize(entry);
  }
  return sorted;
}

function sha256(value: unknown): string {
  return createHash("sha256").update(JSON.stringify(canonicalize(value))).digest("hex");
}

/** Hash of plan-level metadata + every validated asset path/kind + draft title. */
export function computePlanMetaHash(plan: CuaActionPlan): string {
  return sha256({
    schemaVersion: plan.schemaVersion,
    storyboardId: plan.storyboardId,
    title: plan.title,
    aspectRatio: plan.aspectRatio,
    fps: plan.fps,
    durationMs: plan.durationMs,
    draftTitle: plan.draftTitle,
    assets: plan.assets,
  });
}

/** Semantic hash of one action (excludes retry policy so retry tweaks on pending steps stay resumable). */
export function computeActionDigest(action: CuaAction): string {
  return sha256({
    id: action.id,
    index: action.index,
    phase: action.phase,
    type: action.type,
    title: action.title,
    description: action.description,
    params: action.params,
    target: action.target,
    preconditions: action.preconditions,
    postconditions: action.postconditions,
    focusCheck: action.focusCheck,
    safety: action.safety,
  });
}

/** Hash of the full plan content (metadata + all action digests). */
export function computePlanHash(plan: CuaActionPlan): string {
  return sha256({
    meta: computePlanMetaHash(plan),
    actions: plan.actions.map(computeActionDigest),
  });
}

/* ----------------------------------------------------------------------------- */
/* Runner options & checkpoint stores                                            */
/* ----------------------------------------------------------------------------- */

export interface RunnerOptions {
  /** Id used to write/read checkpoints. */
  runId?: string;
  /** Optional explicit session identifier binding checkpoints (defaults to driver.sessionId). */
  sessionId?: string;
  /** Per-action timeout in ms (default 30000). */
  timeoutMs?: number;
  /** Abort after this many consecutive hard failures (default 1: fail fast). */
  maxConsecutiveFailures?: number;
  /** Optional persisted checkpoint store (local file, memory, DB...). */
  store?: CheckpointStore;
  /** Invoked after each completed action for progress logs / SSE. */
  onStep?: (step: StepAudit) => void;
  /** Wall-clock budget for the whole run. */
  maxRunMs?: number;
  /** Optional clock injection for deterministic tests. */
  clock?: () => number;
}

export interface Checkpoint {
  planId: string;
  runId: string;
  planMetaHash: string;
  planHash: string;
  draftTitle: string;
  driver: string;
  sessionId: string;
  completedActionIds: string[];
  completedActionDigests: Record<string, string>;
  updatedAt: string;
}

export interface CheckpointStore {
  load(planId: string, runId: string): Promise<Checkpoint | undefined>;
  save(checkpoint: Checkpoint): Promise<void>;
}

/** In-memory checkpoint store (default; tests can inspect it directly). */
export class MemoryCheckpointStore implements CheckpointStore {
  readonly checkpoints = new Map<string, Checkpoint>();
  private key(planId: string, runId: string): string {
    return `${planId}::${runId}`;
  }
  async load(planId: string, runId: string): Promise<Checkpoint | undefined> {
    return this.checkpoints.get(this.key(planId, runId));
  }
  async save(checkpoint: Checkpoint): Promise<void> {
    this.checkpoints.set(this.key(checkpoint.planId, checkpoint.runId), checkpoint);
  }
}

/** Filesystem-backed checkpoint store for cross-process resume via `--run-id`. */
export class FileCheckpointStore implements CheckpointStore {
  readonly dirPath: string;
  constructor(dirPath: string) {
    this.dirPath = resolve(dirPath);
  }

  filePathFor(planId: string, runId: string): string {
    const hash = createHash("sha256").update(`${planId}::${runId}`).digest("hex").slice(0, 32);
    return join(this.dirPath, `checkpoint-${hash}.json`);
  }

  async load(planId: string, runId: string): Promise<Checkpoint | undefined> {
    const target = this.filePathFor(planId, runId);
    if (!existsSync(target)) return undefined;
    const raw = readFileSync(target, "utf8");
    const parsed = JSON.parse(raw) as Checkpoint;
    return parsed;
  }

  async save(checkpoint: Checkpoint): Promise<void> {
    mkdirSync(this.dirPath, { recursive: true });
    const target = this.filePathFor(checkpoint.planId, checkpoint.runId);
    writeFileSync(target, JSON.stringify(checkpoint, null, 2), "utf8");
  }
}

/* ----------------------------------------------------------------------------- */
/* Errors & helpers                                                              */
/* ----------------------------------------------------------------------------- */

export type RunnerFailure = {
  actionId: string;
  code: ErrorCode;
  message: string;
  retryable: boolean;
};

export class RunnerError extends Error {
  readonly code: ErrorCode;
  readonly actionId: string;
  readonly report: RunReport;
  constructor(failure: RunnerFailure, report: RunReport) {
    super(`[${failure.code}] ${failure.actionId}: ${failure.message}`);
    this.name = "RunnerError";
    this.code = failure.code;
    this.actionId = failure.actionId;
    this.report = report;
  }
}

function nowIso(clock: () => number): string {
  return new Date(clock()).toISOString();
}

function sleep(ms: number): Promise<void> {
  return ms <= 0 ? Promise.resolve() : new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Run an async operation with a dedicated AbortController that aborts immediately when `ms` elapses.
 */
async function withAbortableTimeout<T>(
  operation: (signal: AbortSignal) => Promise<T>,
  ms: number,
  label: string,
): Promise<T> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  let timedOut = false;

  const taskPromise = Promise.resolve().then(() => operation(controller.signal));

  try {
    return await Promise.race([
      taskPromise,
      new Promise<T>((_, reject) => {
        timer = setTimeout(() => {
          timedOut = true;
          controller.abort();
          reject(new DriverError("TIMEOUT", `${label} exceeded ${ms}ms`, true));
        }, ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
    if (timedOut) {
      // Prevent unhandled rejection if the aborted underlying task settles later.
      taskPromise.catch(() => undefined);
    }
  }
}

function toDriverError(error: unknown): DriverError {
  if (error instanceof DriverError) return error;
  const message = error instanceof Error ? error.message : String(error);
  return new DriverError("DRIVER_ERROR", message, false);
}

export interface RunnerResult {
  report: RunReport;
}

/* ----------------------------------------------------------------------------- */
/* Checkpoint validation & pre-resume live verification                          */
/* ----------------------------------------------------------------------------- */

interface ValidatedCheckpoint {
  prefixLength: number;
  completedIds: string[];
  completedDigests: Record<string, string>;
}

async function validateResumableCheckpoint(
  existing: Checkpoint,
  plan: CuaActionPlan,
  driver: DesktopAutomationDriver,
  planMetaHash: string,
  sessionId: string,
  context: DriverContext,
  timeoutMs: number,
): Promise<ValidatedCheckpoint> {
  if (existing.planMetaHash !== planMetaHash) {
    throw new DriverError(
      "PRECONDITION_FAILED",
      `checkpoint plan content mismatch for '${plan.storyboardId}' (assets, draft title, or timing changed; refusing to skip steps)`,
      false,
    );
  }
  if (existing.draftTitle !== plan.draftTitle) {
    throw new DriverError(
      "PRECONDITION_FAILED",
      `checkpoint draftTitle mismatch: checkpoint='${existing.draftTitle}', current='${plan.draftTitle}'`,
      false,
    );
  }
  if (existing.driver !== driver.name) {
    throw new DriverError(
      "PRECONDITION_FAILED",
      `checkpoint driver mismatch: checkpoint='${existing.driver}', current='${driver.name}'`,
      false,
    );
  }
  if (existing.sessionId !== sessionId) {
    throw new DriverError(
      "PRECONDITION_FAILED",
      `checkpoint session mismatch: checkpoint='${existing.sessionId}', current='${sessionId}'`,
      false,
    );
  }
  if (!Array.isArray(existing.completedActionIds)) {
    throw new DriverError("PRECONDITION_FAILED", "checkpoint completedActionIds is malformed", false);
  }
  if (existing.completedActionIds.length > plan.actions.length) {
    throw new DriverError(
      "PRECONDITION_FAILED",
      `checkpoint has more completed actions (${existing.completedActionIds.length}) than plan (${plan.actions.length})`,
      false,
    );
  }

  const seen = new Set<string>();
  const verifiedDigests: Record<string, string> = {};
  for (let i = 0; i < existing.completedActionIds.length; i += 1) {
    const ckptId = existing.completedActionIds[i]!;
    const expectedAction = plan.actions[i]!;
    if (seen.has(ckptId) || ckptId !== expectedAction.id) {
      throw new DriverError(
        "PRECONDITION_FAILED",
        `checkpoint is not a contiguous prefix at index ${i}: expected '${expectedAction.id}', got '${ckptId}'`,
        false,
      );
    }
    seen.add(ckptId);
    const currentDigest = computeActionDigest(expectedAction);
    const savedDigest = existing.completedActionDigests?.[ckptId];
    if (!savedDigest || savedDigest !== currentDigest) {
      throw new DriverError(
        "PRECONDITION_FAILED",
        `checkpoint action content changed at '${ckptId}'; refusing to skip modified step`,
        false,
      );
    }
    verifiedDigests[ckptId] = currentDigest;
  }

  // Live pre-resume state verification: confirm the driver's actual state reflects the completed prefix.
  if (existing.completedActionIds.length > 0) {
    const completedPrefix = plan.actions.slice(0, existing.completedActionIds.length);
    const persistentChecks = new Set<Assertion["check"]>([
      "draft_created",
      "draft_saved",
      "asset_imported",
      "asset_on_track",
      "clip_duration_set",
      "caption_generated",
      "animation_applied",
      "timeline_matches",
    ]);
    const assertionsToVerify: Assertion[] = [];
    const assertionKeys = new Set<string>();
    let latestFocusAssertion: Assertion | undefined;
    let latestSelectionAssertion: Assertion | undefined;

    for (const action of completedPrefix) {
      for (const post of action.postconditions) {
        if (persistentChecks.has(post.check)) {
          const key = `${post.check}::${post.subject ?? ""}`;
          if (!assertionKeys.has(key)) {
            assertionKeys.add(key);
            assertionsToVerify.push(post);
          }
        } else if (post.check === "window_foregrounded" || post.check === "app_focused") {
          latestFocusAssertion = post;
        } else if (post.check === "clip_selected") {
          latestSelectionAssertion = post;
        }
      }
    }
    if (latestFocusAssertion) {
      assertionsToVerify.unshift(latestFocusAssertion);
    } else if (completedPrefix.some((a) => a.focusCheck.required)) {
      assertionsToVerify.unshift({
        check: "window_foregrounded",
        subject: completedPrefix[0]?.focusCheck.windowTitlePattern,
        description: "live window focus verification before resume",
      });
    }
    // Only check the latest selection when the last completed action itself selected a clip.
    if (
      latestSelectionAssertion &&
      completedPrefix[completedPrefix.length - 1]?.postconditions.some((p) => p.check === "clip_selected")
    ) {
      assertionsToVerify.push(latestSelectionAssertion);
    }

    for (const assertion of assertionsToVerify) {
      let holds: boolean;
      try {
        holds = await withAbortableTimeout(
          (signal) => Promise.resolve(driver.observe(assertion, { ...context, signal })),
          timeoutMs,
          `resume verify ${assertion.check}`,
        );
      } catch (err) {
        const driverErr = toDriverError(err);
        throw new DriverError(
          "PRECONDITION_FAILED",
          `pre-resume live state verification failed on ${assertion.check}: ${driverErr.message}`,
          false,
        );
      }
      if (!holds) {
        throw new DriverError(
          "PRECONDITION_FAILED",
          `pre-resume live state verification failed: ${assertion.check}${assertion.subject ? `(${assertion.subject})` : ""} does not hold in current driver session`,
          false,
        );
      }
    }
  }

  return {
    prefixLength: existing.completedActionIds.length,
    completedIds: [...existing.completedActionIds],
    completedDigests: verifiedDigests,
  };
}

/* ----------------------------------------------------------------------------- */
/* Main runPlan                                                                  */
/* ----------------------------------------------------------------------------- */

/**
 * Run a plan.
 *
 * @returns the final report (including the failed step when `report.ok === false`).
 * @throws RunnerError when preflight, checkpoint validation, or any step fails; valid progress is
 *   checkpointed so a later `runPlan` call on the same plan, driver, draft, and verified session
 *   resumes from the first unfinished action.
 */
export async function runPlan(planInput: CuaActionPlan, driver: DesktopAutomationDriver, options: RunnerOptions = {}): Promise<RunReport> {
  const plan = CuaActionPlanSchema.parse(planInput);
  const clock = options.clock ?? (() => Date.now());
  const runId = options.runId ?? `run-${clock()}`;
  const sessionId = options.sessionId ?? driver.sessionId ?? `${driver.name}::anonymous`;
  const timeoutMs = options.timeoutMs ?? 30000;
  const maxConsecutiveFailures = options.maxConsecutiveFailures ?? 1;
  const store = options.store ?? new MemoryCheckpointStore();

  const startedAt = nowIso(clock);
  const steps: StepAudit[] = [];
  const context: DriverContext = { runId, timeoutMs };

  const planMetaHash = computePlanMetaHash(plan);
  const planHash = computePlanHash(plan);

  const buildAndThrow = (failure: RunnerFailure, completedActions: number, resumedFrom?: string): never => {
    const report: RunReport = RunReportSchema.parse({
      planId: plan.storyboardId,
      title: plan.title,
      driver: driver.name,
      ok: false,
      totalActions: plan.actions.length,
      completedActions,
      failedActionId: failure.actionId,
      ...(resumedFrom ? { resumedFrom } : {}),
      startedAt,
      finishedAt: nowIso(clock),
      steps,
    });
    throw new RunnerError(failure, report);
  };

  // 0. Preflight capability check BEFORE any desktop access or checkpoint skip.
  try {
    if (driver.preflight) {
      await Promise.resolve(driver.preflight(plan));
    }
    if (driver.supportedActionTypes) {
      const unsupported = plan.actions.filter((a) => !driver.supportedActionTypes!.has(a.type));
      if (unsupported.length > 0) {
        throw new DriverError(
          "DRIVER_ERROR",
          `driver '${driver.name}' does not support action types: ${[...new Set(unsupported.map((a) => a.type))].join(", ")}`,
          false,
        );
      }
    }
  } catch (caught) {
    const err = toDriverError(caught);
    const firstAction = plan.actions[0]!;
    steps.push(failStep(firstAction, err.code, err.message, 1, 0, []));
    buildAndThrow({ actionId: firstAction.id, code: err.code, message: err.message, retryable: false }, 0);
  }

  // 1. Load & strictly validate checkpoint binding, contiguous prefix, and live state.
  const existing = await store.load(plan.storyboardId, runId);
  let completedIds: string[] = [];
  let completedDigests: Record<string, string> = {};
  if (existing) {
    try {
      const validated = await validateResumableCheckpoint(existing, plan, driver, planMetaHash, sessionId, context, timeoutMs);
      completedIds = validated.completedIds;
      completedDigests = validated.completedDigests;
    } catch (caught) {
      const err = toDriverError(caught);
      const firstAction = plan.actions[0]!;
      steps.push(failStep(firstAction, err.code, err.message, 1, 0, []));
      buildAndThrow({ actionId: firstAction.id, code: err.code, message: err.message, retryable: false }, 0);
    }
  }

  const completedPrefixCount = completedIds.length;
  const resumedRun = completedPrefixCount > 0;
  let resumedFrom: string | undefined;
  let completedActions = 0;
  let consecutiveFailures = 0;
  const runDeadline = options.maxRunMs !== undefined ? clock() + options.maxRunMs : undefined;

  const persist = async (): Promise<void> => {
    await store.save({
      planId: plan.storyboardId,
      runId,
      planMetaHash,
      planHash,
      draftTitle: plan.draftTitle,
      driver: driver.name,
      sessionId,
      completedActionIds: [...completedIds],
      completedActionDigests: { ...completedDigests },
      updatedAt: nowIso(clock),
    });
  };

  let failure: RunnerFailure | undefined;

  for (let i = 0; i < plan.actions.length; i += 1) {
    const action = plan.actions[i]!;
    if (i < completedPrefixCount) {
      completedActions += 1;
      steps.push({
        actionId: action.id,
        index: action.index,
        phase: action.phase,
        type: action.type,
        title: action.title,
        status: "skipped",
        attempt: 0,
        durationMs: 0,
        detail: { resumed: true, reason: "already completed and verified in current session" },
        preconditionsChecked: [],
        postconditionsChecked: [],
      });
      continue;
    }

    // First action that was NOT already finished: this is where the resumed run picks up.
    if (resumedRun && resumedFrom === undefined) resumedFrom = action.id;

    if (runDeadline !== undefined && clock() > runDeadline) {
      failure = { actionId: action.id, code: "CIRCUIT_OPEN", message: `run exceeded maxRunMs (${options.maxRunMs})`, retryable: false };
      steps.push(failStep(action, "CIRCUIT_OPEN", failure.message, 1, 0, []));
      break;
    }

    const attemptResult = await executeWithRetries(action, driver, context, timeoutMs);
    for (const step of attemptResult.steps) steps.push(step);

    if (!attemptResult.ok) {
      consecutiveFailures += 1;
      failure = attemptResult.failure;
      if (consecutiveFailures >= maxConsecutiveFailures) break;
      continue;
    }
    consecutiveFailures = 0;
    completedIds.push(action.id);
    completedDigests[action.id] = computeActionDigest(action);
    completedActions += 1;
    // Only persist contiguous prefixes (if an earlier step failed and maxConsecutiveFailures > 1,
    // do not persist a gapped checkpoint).
    if (failure === undefined) {
      await persist();
    }
    if (options.onStep) for (const step of attemptResult.steps) options.onStep(step);
  }

  const finishedAt = nowIso(clock);
  const report: RunReport = RunReportSchema.parse({
    planId: plan.storyboardId,
    title: plan.title,
    driver: driver.name,
    ok: failure === undefined,
    totalActions: plan.actions.length,
    completedActions,
    ...(failure ? { failedActionId: failure.actionId } : {}),
    ...(resumedFrom ? { resumedFrom } : {}),
    startedAt,
    finishedAt,
    steps,
  });

  if (failure) throw new RunnerError(failure, report);
  return report;
}

function failStep(action: CuaAction, code: string, message: string, attempt: number, durationMs: number, preChecked: string[]): StepAudit {
  return {
    actionId: action.id,
    index: action.index,
    phase: action.phase,
    type: action.type,
    title: action.title,
    status: code === "SAFETY_VIOLATION" ? "blocked" : "failed",
    attempt,
    durationMs,
    detail: {},
    preconditionsChecked: preChecked,
    postconditionsChecked: [],
    error: { code, message, retryable: false },
  };
}

interface AttemptOutcome {
  ok: boolean;
  steps: StepAudit[];
  failure?: RunnerFailure;
}

async function verifyPostconditions(
  action: CuaAction,
  driver: DesktopAutomationDriver,
  context: DriverContext,
  timeoutMs: number,
): Promise<{ ok: true; checked: string[] } | { ok: false; checked: string[]; message: string }> {
  const checked: string[] = [];
  for (const assertion of action.postconditions) {
    let holds: boolean;
    try {
      holds = await withAbortableTimeout(
        (signal) => Promise.resolve(driver.observe(assertion, { ...context, signal })),
        timeoutMs,
        `postcondition ${assertion.check}`,
      );
    } catch (observeError) {
      const err = toDriverError(observeError);
      return { ok: false, checked, message: `postcondition ${assertion.check} check failed: ${err.message}` };
    }
    if (!holds) {
      return { ok: false, checked, message: `postcondition ${assertion.check} (${assertion.description}) did not hold after execution` };
    }
    checked.push(`${assertion.check}${assertion.subject ? `:${assertion.subject}` : ""}`);
  }
  return { ok: true, checked };
}

async function executeWithRetries(
  action: CuaAction,
  driver: DesktopAutomationDriver,
  context: DriverContext,
  timeoutMs: number,
): Promise<AttemptOutcome> {
  const steps: StepAudit[] = [];
  const maxAttempts = Math.max(1, action.retry.maxAttempts);
  const mutating = isMutatingAction(action);
  let lastFailure: RunnerFailure | undefined;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    const preChecked: string[] = [];
    const postChecked: string[] = [];
    const started = Date.now();

    // 1. Safety: authoritative enforcement, never delegated to a driver.
    const safety = evaluateActionSafety(action);
    if (!safety.ok) {
      const failure: RunnerFailure = { actionId: action.id, code: "SAFETY_VIOLATION", message: safety.reason ?? "unsafe action", retryable: false };
      steps.push({ ...failStep(action, "SAFETY_VIOLATION", failure.message, attempt, Date.now() - started, preChecked) });
      return { ok: false, steps, failure };
    }

    let executeDispatched = false;

    try {
      // 2. Preconditions must each hold before touching the desktop.
      for (const assertion of action.preconditions) {
        let holds: boolean;
        try {
          holds = await withAbortableTimeout(
            (signal) => Promise.resolve(driver.observe(assertion, { ...context, signal })),
            timeoutMs,
            `precondition ${assertion.check}`,
          );
        } catch (observeError) {
          const err = toDriverError(observeError);
          throw new DriverError(
            err.code === "TIMEOUT" ? "TIMEOUT" : "PRECONDITION_FAILED",
            `precondition ${assertion.check} check failed: ${err.message}`,
            err.code === "TIMEOUT",
          );
        }
        if (!holds) {
          throw new DriverError("PRECONDITION_FAILED", `precondition ${assertion.check} (${assertion.description}) did not hold`, false);
        }
        preChecked.push(`${assertion.check}${assertion.subject ? `:${assertion.subject}` : ""}`);
      }

      // 3. Focus check is part of the contract for every action.
      if (action.focusCheck.required) {
        const focused = await withAbortableTimeout(
          (signal) =>
            Promise.resolve(
              driver.observe(
                { check: "window_foregrounded", subject: action.focusCheck.windowTitlePattern, description: "window focus check" },
                { ...context, signal },
              ),
            ),
          timeoutMs,
          "focus check",
        );
        if (!focused) throw new DriverError("FOCUS_LOST", `focus check failed: ${action.focusCheck.appName ?? "target window"} is not foregrounded`, true);
      }

      // 4. Execute with an AbortController-backed timeout (cancels in-flight transport on timeout).
      executeDispatched = true;
      let reconciledAfterTimeout = false;
      try {
        await withAbortableTimeout(
          (signal) => Promise.resolve(driver.execute(action, { ...context, signal })),
          timeoutMs,
          `execute ${action.id}`,
        );
      } catch (execError) {
        const err = toDriverError(execError);
        if (mutating && err.code === "TIMEOUT") {
          // Mutating step timed out in flight: in-flight signal is already aborted.
          // Verify postconditions BEFORE deciding; NEVER blindly replay a mutating write!
          if (action.postconditions.length > 0) {
            const reconciliation = await verifyPostconditions(action, driver, context, timeoutMs);
            if (reconciliation.ok) {
              postChecked.push(...reconciliation.checked);
              reconciledAfterTimeout = true;
            } else {
              throw new DriverError(
                "TIMEOUT",
                `${err.message}; postcondition verification did not confirm completion (${reconciliation.message}); blind replay forbidden`,
                false,
              );
            }
          } else {
            throw new DriverError(
              "TIMEOUT",
              `${err.message}; mutating step outcome is unverifiable (no postconditions); blind replay forbidden`,
              false,
            );
          }
        } else {
          throw err;
        }
      }

      // 5. Postconditions are the evidence that the action actually landed (never re-run execute on observe timeout/failure).
      if (!reconciledAfterTimeout) {
        const postResult = await verifyPostconditions(action, driver, context, timeoutMs);
        postChecked.push(...postResult.checked);
        if (!postResult.ok) {
          throw new DriverError("POSTCONDITION_FAILED", postResult.message, false);
        }
      }

      const durationMs = Date.now() - started;
      steps.push({
        actionId: action.id,
        index: action.index,
        phase: action.phase,
        type: action.type,
        title: action.title,
        status: driver.name === "dry-run" ? "simulated" : "completed",
        attempt,
        durationMs,
        detail: { driver: driver.name, attempt, ...(reconciledAfterTimeout ? { reconciledAfterTimeout: true } : {}) },
        preconditionsChecked: preChecked,
        postconditionsChecked: postChecked,
      });
      return { ok: true, steps };
    } catch (caught) {
      const err = toDriverError(caught);
      // Never blindly replay a mutating action after execute was dispatched and timed out.
      const forbiddenMutatingReplay = mutating && executeDispatched && err.code === "TIMEOUT";
      const retryable =
        !forbiddenMutatingReplay &&
        err.retryable &&
        action.retry.retryOn.includes(err.code as (typeof action.retry.retryOn)[number]) &&
        attempt < maxAttempts;
      const durationMs = Date.now() - started;
      steps.push({
        actionId: action.id,
        index: action.index,
        phase: action.phase,
        type: action.type,
        title: action.title,
        status: "failed",
        attempt,
        durationMs,
        detail: { driver: driver.name, retrying: retryable },
        preconditionsChecked: preChecked,
        postconditionsChecked: postChecked,
        error: { code: err.code, message: err.message, retryable },
      });
      lastFailure = { actionId: action.id, code: err.code, message: err.message, retryable };
      if (!retryable) break;
      if (action.retry.backoffMs > 0) await sleep(action.retry.backoffMs);
    }
  }

  return { ok: false, steps, failure: lastFailure ?? { actionId: action.id, code: "DRIVER_ERROR", message: "unknown failure", retryable: false } };
}
