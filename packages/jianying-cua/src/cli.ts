#!/usr/bin/env node
/**
 * @milkfish/jianying-cua CLI
 *
 *   jianying-cua dry-run --storyboard <file.json> [--out plan.json] [--report report.json] [--checkpoint-dir <dir>]
 *   jianying-cua execute --storyboard <file.json> [--live] [--run-id <id>] [--transport orca|cua-driver] [--app JianyingPro] [--window-id <id>] [--checkpoint-dir <dir>]
 *
 * `dry-run` compiles and simulates the plan with DryRunDriver (never touches the desktop).
 * `execute` runs the plan against the real desktop ONLY when `--live` is explicitly enabled
 * (never `--live false`), `--app` is JianyingPro, and `--window-id` is supplied.
 */
import { existsSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { exportJianyingBundle, verifyJianyingBundle } from "./bundle.js";
import { compileStoryboard } from "./compiler.js";
import {
  DryRunDriver,
  MAX_WAIT_TIMEOUT_MS,
  OrcaComputerDriver,
  isAllowedJianyingApp,
  type DesktopAutomationDriver,
} from "./driver.js";
import {
  FileCheckpointStore,
  MemoryCheckpointStore,
  runPlan,
  RunnerError,
  type CheckpointStore,
  type RunnerOptions,
} from "./runner.js";
import { CUA_PHASE_ORDER, type CuaActionPlan, type RunReport } from "./types.js";

const HELP = `Milkfish · @milkfish/jianying-cua

Usage:
  jianying-cua dry-run --storyboard <storyboard.json> [--out plan.json] [--report report.json] [--run-id <id>] [--checkpoint-dir <dir>]
  jianying-cua execute --storyboard <storyboard.json> --live --window-id <id> [--run-id <id>] [--transport orca|cua-driver] [--app JianyingPro] [--checkpoint-dir <dir>] [--out plan.json] [--report report.json]
  jianying-cua bundle --director <director-storyboard.json> --video <main.mp4> --overlays <beatId=path,beatId=path> --out-dir <dir> [--srt <file.srt>] [--bgm <file.mp3>] [--workspace-root <dir>] [--id <id>] [--title <title>] [--aspect 9:16] [--fps 30] [--max-overlay-tracks 8]
  jianying-cua verify-bundle --bundle <dir>

Bundle output (5-piece set + guide):
  captions.srt        drag-into-Jianying captions (verbatim copy of the chosen cues)
  jianying-input.json normalized JianyingStoryboardSpec (portable workspace-relative paths)
  cua-plan.json       compiled CuaActionPlan (absolute local paths, safety-gated)
  dry-run-report.json DryRunDriver rehearsal result (no desktop input)
  manifest.json       material readiness (ready/missing) + SHA-256 + warnings
  使用说明-先看我.md    plain-language guide (<= 30 lines)

Options:
  --storyboard <file>      Path to a JianyingStoryboardSpec JSON file (dry-run / execute)
  --director <file>        Path to a DirectorStoryboard JSON file (bundle)
  --video <file>           Absolute path to the talking-head main video (bundle)
  --overlays <pairs>       Comma-separated beatId=absolute overlay path pairs, e.g. "b-1=/abs/a.mov,b-2=/abs/b.mov" (bundle; repeatable)
  --srt <file>             Optional SRT path; cues become caption copy verbatim (bundle)
  --bgm <file>             Optional BGM audio path (bundle)
  --workspace-root <dir>   Media root for path-containment checks (bundle; defaults to the common parent of inputs)
  --out-dir <dir>          Output directory of the self-contained bundle (bundle, required)
  --bundle <dir>           Bundle directory to verify (verify-bundle)
  --max-overlay-tracks <n> Overlay row cap 1..8 (bundle, default 8)
  --out <file>             Write the compiled CuaActionPlan JSON here
  --report <file>          Write the execution RunReport JSON here
  --live                   REQUIRED for real desktop execution (execute subcommand; '--live false' disables)
  --run-id <id>            Resume id; a rerun with the same id resumes verified progress from checkpoint
  --checkpoint-dir <dir>   Directory for persistent checkpoint JSON files
  --transport <name>       orca (default) | cua-driver
  --app <name>             Target app selector (restricted to JianyingPro / pid:N, default JianyingPro)
  --window-id <id>         Exact owned window id from "orca computer list-windows"
  --timeout-ms <ms>        Per-action timeout in ms (500..120000, default 30000)
  --help                   Show this help
`;

const BOOLEAN_FLAGS = new Set(["live", "help"]);
const VALUE_FLAGS = new Set([
  "storyboard",
  "out",
  "report",
  "run-id",
  "transport",
  "app",
  "window-id",
  "timeout-ms",
  "checkpoint-dir",
  "director",
  "video",
  "overlays",
  "overlay",
  "srt",
  "bgm",
  "workspace-root",
  "out-dir",
  "bundle",
  "id",
  "title",
  "aspect",
  "fps",
  "max-overlay-tracks",
]);
/** Value flags that may be repeated (repeatable by accumulating into a list). */
const REPEATABLE_FLAGS = new Set(["overlays", "overlay"]);

export type CliCommand = "dry-run" | "execute" | "bundle" | "verify-bundle" | "help";

export interface ParsedArgs {
  command: CliCommand;
  flags: Map<string, string | boolean>;
  /** Accumulated values for repeatable flags. */
  lists: Map<string, string[]>;
  errors: string[];
}

export function parseCliArgs(argv: string[]): ParsedArgs {
  const [command, ...rest] = argv;
  if (!command || command === "--help" || command === "-h" || command === "help") {
    return { command: "help", flags: new Map(), lists: new Map(), errors: [] };
  }
  if (command !== "dry-run" && command !== "execute" && command !== "bundle" && command !== "verify-bundle") {
    return { command: "help", flags: new Map(), lists: new Map(), errors: [`unknown command '${command}'`] };
  }

  const flags = new Map<string, string | boolean>();
  const lists = new Map<string, string[]>();
  const errors: string[] = [];

  const recordValue = (key: string, value: string): void => {
    if (REPEATABLE_FLAGS.has(key)) {
      const list = lists.get(key) ?? [];
      list.push(value);
      lists.set(key, list);
    }
    if (!flags.has(key)) flags.set(key, value);
  };

  for (let i = 0; i < rest.length; i += 1) {
    const token = rest[i]!;
    if (!token.startsWith("--")) {
      errors.push(`unexpected positional argument '${token}'`);
      continue;
    }

    const eqIndex = token.indexOf("=");
    const key = eqIndex >= 0 ? token.slice(2, eqIndex) : token.slice(2);
    const inlineValue = eqIndex >= 0 ? token.slice(eqIndex + 1) : undefined;

    if (BOOLEAN_FLAGS.has(key)) {
      if (inlineValue !== undefined) {
        const lower = inlineValue.toLowerCase();
        if (lower === "true") flags.set(key, true);
        else if (lower === "false") flags.set(key, false);
        else errors.push(`flag '--${key}' expects 'true' or 'false' (got '${inlineValue}')`);
        continue;
      }
      const next = rest[i + 1];
      if (next !== undefined && !next.startsWith("--")) {
        const lower = next.toLowerCase();
        if (lower === "true") {
          flags.set(key, true);
          i += 1;
        } else if (lower === "false") {
          flags.set(key, false);
          i += 1;
        } else {
          errors.push(`flag '--${key}' expects 'true' or 'false' (got '${next}')`);
          i += 1;
        }
      } else {
        flags.set(key, true);
      }
      continue;
    }

    if (VALUE_FLAGS.has(key)) {
      if (inlineValue !== undefined) {
        if (inlineValue.trim().length === 0) {
          errors.push(`flag '--${key}' requires a non-empty value`);
        } else {
          recordValue(key, inlineValue);
        }
        continue;
      }
      const next = rest[i + 1];
      if (next === undefined || next.startsWith("--") || next.trim().length === 0) {
        errors.push(`flag '--${key}' requires a value`);
      } else {
        recordValue(key, next);
        i += 1;
      }
      continue;
    }

    errors.push(`unknown flag '--${key}'`);
  }

  return { command, flags, lists, errors };
}

function stringFlag(flags: Map<string, string | boolean>, key: string): string | undefined {
  const value = flags.get(key);
  return typeof value === "string" ? value : undefined;
}

function boolFlag(flags: Map<string, string | boolean>, key: string): boolean {
  return flags.get(key) === true;
}

/** Exported CLI helpers that tests reuse without spawning a process. */
export { parseCliArgs as parseCliArguments };

function printPlanSummary(plan: CuaActionPlan): string {
  const lines: string[] = [];
  lines.push(`Plan ${plan.storyboardId} · ${plan.title}`);
  lines.push(`  domain=${plan.domain} aspect=${plan.aspectRatio} fps=${plan.fps} durationMs=${plan.durationMs}`);
  lines.push(`  draftTitle=${plan.draftTitle}`);
  lines.push(`  assets=${Object.keys(plan.assets).length} actions=${plan.actions.length}`);
  for (const phase of CUA_PHASE_ORDER) {
    lines.push(`  ${phase.padEnd(24)} ${String(plan.phaseCounts[phase] ?? 0).padStart(3)}`);
  }
  lines.push("  safety boundaries:");
  for (const boundary of plan.safetyBoundaries) lines.push(`    - ${boundary}`);
  return lines.join("\n");
}

function printReport(report: RunReport): string {
  const lines: string[] = [];
  lines.push(`Run ${report.planId} (driver=${report.driver}) ok=${report.ok} ${report.completedActions}/${report.totalActions}`);
  for (const step of report.steps) {
    const mark = step.status === "failed" || step.status === "blocked" ? "✗" : step.status === "skipped" ? "·" : "✓";
    lines.push(`  ${mark} ${String(step.index).padStart(3)} ${step.phase.padEnd(24)} ${step.type.padEnd(16)} ${step.status.padEnd(9)} ${step.title}`);
    if (step.error) lines.push(`      error[${step.error.code}]: ${step.error.message}`);
  }
  return lines.join("\n");
}

export function defaultCheckpointDir(): string {
  return join(tmpdir(), "milkfish-jianying-cua-checkpoints");
}

/** Parse repeatable `--overlays beatId=path` / `--overlay beatId=path` values into a mapping. */
export function parseOverlayPairs(values: readonly string[]): { overlays: Record<string, string>; errors: string[] } {
  const overlays: Record<string, string> = {};
  const errors: string[] = [];
  for (const raw of values) {
    // A single value may contain comma-separated pairs (paths themselves must not contain commas).
    for (const pair of raw.split(",")) {
      const trimmed = pair.trim();
      if (trimmed.length === 0) continue;
      const eq = trimmed.indexOf("=");
      if (eq <= 0) {
        errors.push(`invalid --overlays entry '${trimmed}' (expected beatId=/absolute/path.mov)`);
        continue;
      }
      const beatId = trimmed.slice(0, eq).trim();
      const filePath = trimmed.slice(eq + 1).trim();
      if (!beatId || !filePath) {
        errors.push(`invalid --overlays entry '${trimmed}' (expected beatId=/absolute/path.mov)`);
        continue;
      }
      if (overlays[beatId] !== undefined) {
        errors.push(`duplicate --overlays entry for beatId '${beatId}'`);
        continue;
      }
      overlays[beatId] = filePath;
    }
  }
  return { overlays, errors };
}

function parsePositiveNumber(raw: string | undefined, label: string, min: number, max: number): number | undefined {
  if (raw === undefined) return undefined;
  const value = Number(raw);
  if (!Number.isFinite(value) || value < min || value > max) {
    throw new Error(`${label} must be a number between ${min} and ${max} (got '${raw}')`);
  }
  return value;
}

export async function main(argv: string[] = process.argv.slice(2)): Promise<number> {
  const { command, flags, lists, errors } = parseCliArgs(argv);
  if (command === "help" && errors.length === 0) {
    process.stdout.write(HELP);
    return 0;
  }
  if (boolFlag(flags, "help")) {
    process.stdout.write(HELP);
    return 0;
  }
  if (errors.length > 0) {
    process.stderr.write(`error: ${errors.join("; ")}\n\n` + HELP);
    return 2;
  }

  /* ---------------------------------------------------------------------- */
  /* verify-bundle: pure on-disk verification, no desktop access            */
  /* ---------------------------------------------------------------------- */
  if (command === "verify-bundle") {
    const bundleDir = stringFlag(flags, "bundle");
    if (!bundleDir) {
      process.stderr.write("error: --bundle <dir> is required for verify-bundle\n");
      return 2;
    }
    const result = verifyJianyingBundle(bundleDir);
    if (result.ok && result.manifest && result.plan && result.dryRunReport) {
      process.stdout.write(
        `Bundle OK: ${result.manifest.bundleId}\n` +
          `  plan=${result.plan.storyboardId} actions=${result.plan.actions.length} assets=${Object.keys(result.plan.assets).length}\n` +
          `  dry-run ok=${result.dryRunReport.ok} steps=${result.dryRunReport.steps.length}\n`,
      );
      return 0;
    }
    process.stderr.write(`Bundle FAILED: ${bundleDir}\n`);
    for (const issue of result.issues) process.stderr.write(`  [${issue.code}] ${issue.file}: ${issue.message}\n`);
    return 1;
  }

  /* ---------------------------------------------------------------------- */
  /* bundle: Director storyboard -> self-contained Jianying bundle            */
  /* ---------------------------------------------------------------------- */
  if (command === "bundle") {
    const directorPath = stringFlag(flags, "director");
    const videoPath = stringFlag(flags, "video");
    const outDir = stringFlag(flags, "out-dir");
    if (!directorPath || !videoPath || !outDir) {
      process.stderr.write("error: bundle requires --director <file>, --video <file> and --out-dir <dir>\n");
      return 2;
    }
    let directorJson: unknown;
    try {
      directorJson = JSON.parse(readFileSync(resolve(directorPath), "utf8").replace(/^\uFEFF/, ""));
    } catch (error) {
      process.stderr.write(`error: cannot read director storyboard JSON ${directorPath}: ${error instanceof Error ? error.message : String(error)}\n`);
      return 2;
    }
    const pairs = parseOverlayPairs([...(lists.get("overlays") ?? []), ...(lists.get("overlay") ?? [])]);
    if (pairs.errors.length > 0) {
      process.stderr.write(`error: ${pairs.errors.join("; ")}\n`);
      return 2;
    }
    let aspect: "16:9" | "9:16" | "1:1" | undefined;
    const aspectFlag = stringFlag(flags, "aspect");
    if (aspectFlag !== undefined) {
      if (aspectFlag !== "16:9" && aspectFlag !== "9:16" && aspectFlag !== "1:1") {
        process.stderr.write(`error: --aspect must be 16:9, 9:16 or 1:1 (got '${aspectFlag}')\n`);
        return 2;
      }
      aspect = aspectFlag;
    }
    try {
      const fps = parsePositiveNumber(stringFlag(flags, "fps"), "--fps", 1, 120);
      const maxOverlayTracks = parsePositiveNumber(stringFlag(flags, "max-overlay-tracks"), "--max-overlay-tracks", 1, 8);
      const result = await exportJianyingBundle({
        storyboard: directorJson,
        mainVideoPath: resolve(videoPath),
        overlayFilesByShotId: Object.fromEntries(Object.entries(pairs.overlays).map(([k, v]) => [k, resolve(v)])),
        srtPath: stringFlag(flags, "srt") ? resolve(stringFlag(flags, "srt")!) : undefined,
        bgmPath: stringFlag(flags, "bgm") ? resolve(stringFlag(flags, "bgm")!) : undefined,
        outputDir: resolve(outDir),
        workspaceRoot: stringFlag(flags, "workspace-root") ? resolve(stringFlag(flags, "workspace-root")!) : undefined,
        id: stringFlag(flags, "id"),
        title: stringFlag(flags, "title"),
        aspectRatio: aspect,
        fps,
        ...(maxOverlayTracks !== undefined ? { maxOverlayTracks } : {}),
      });
      process.stdout.write(
        `Bundle written: ${result.outputDir}\n` +
          `  files: ${result.files.join(", ")}\n` +
          `  plan=${result.plan.storyboardId} actions=${result.plan.actions.length} assets=${Object.keys(result.plan.assets).length}\n` +
          `  materials: ready=${result.manifest.materialStatus.readyCount} missing=${result.manifest.materialStatus.missingCount} allReady=${result.manifest.materialStatus.allReady}\n` +
          `  dry-run ok=${result.dryRunReport.ok} steps=${result.dryRunReport.steps.length} (no desktop input was issued)\n`,
      );
      if (!result.manifest.materialStatus.allReady) {
        for (const asset of result.manifest.assets.filter((a) => a.status === "missing")) {
          process.stderr.write(`material missing: ${asset.assetId}${asset.reason ? ` — ${asset.reason}` : ""}\n`);
        }
      }
      if (result.manifest.warnings.length > 0) {
        for (const w of result.manifest.warnings) process.stderr.write(`warning [${w.code}]${w.shotId ? ` ${w.shotId}` : ""}: ${w.message}\n`);
      }
      if (!result.manifest.dryRun.passed) {
        process.stderr.write("error: bundle dry-run did not pass\n");
        return 1;
      }
      return 0;
    } catch (error) {
      process.stderr.write(`error: bundle export failed: ${error instanceof Error ? error.message : String(error)}\n`);
      return 2;
    }
  }

  const storyboardPath = stringFlag(flags, "storyboard");
  if (!storyboardPath) {
    process.stderr.write("error: --storyboard <file.json> is required\n\n" + HELP);
    return 2;
  }

  const rawTimeout = stringFlag(flags, "timeout-ms");
  const timeoutMs = rawTimeout !== undefined ? Number(rawTimeout) : 30000;
  if (!Number.isInteger(timeoutMs) || timeoutMs < 500 || timeoutMs > MAX_WAIT_TIMEOUT_MS) {
    process.stderr.write(`error: --timeout-ms must be an integer between 500 and ${MAX_WAIT_TIMEOUT_MS} (got '${rawTimeout ?? ""}')\n`);
    return 2;
  }

  let storyboardJson: unknown;
  try {
    storyboardJson = JSON.parse(readFileSync(resolve(storyboardPath), "utf8"));
  } catch (error) {
    process.stderr.write(`error: cannot read storyboard JSON ${storyboardPath}: ${error instanceof Error ? error.message : String(error)}\n`);
    return 2;
  }

  let plan: CuaActionPlan;
  try {
    plan = compileStoryboard(storyboardJson);
  } catch (error) {
    process.stderr.write(`error: storyboard validation failed:\n  ${error instanceof Error ? error.message : String(error)}\n`);
    return 2;
  }

  const outPath = stringFlag(flags, "out");
  if (outPath) writeFileSync(resolve(outPath), JSON.stringify(plan, null, 2));
  const reportPath = stringFlag(flags, "report");
  const checkpointDir = stringFlag(flags, "checkpoint-dir");

  if (command === "dry-run") {
    process.stdout.write(printPlanSummary(plan) + "\n\n");
    const driver = new DryRunDriver();
    const store: CheckpointStore = checkpointDir ? new FileCheckpointStore(checkpointDir) : new MemoryCheckpointStore();
    const runnerOptions: RunnerOptions = {
      timeoutMs,
      runId: stringFlag(flags, "run-id") ?? "cli-dry-run",
      store,
    };
    try {
      const report = await runPlan(plan, driver, runnerOptions);
      if (reportPath) writeFileSync(resolve(reportPath), JSON.stringify(report, null, 2));
      process.stdout.write(printReport(report) + "\n");
      process.stdout.write("Dry-run complete: no real desktop input was issued.\n");
      return 0;
    } catch (error) {
      if (error instanceof RunnerError) {
        if (reportPath) writeFileSync(resolve(reportPath), JSON.stringify(error.report, null, 2));
        process.stderr.write(printReport(error.report) + "\n");
        process.stderr.write(`Dry-run failed at ${error.actionId}: [${error.code}] ${error.message}\n`);
        return 1;
      }
      process.stderr.write(`error: ${error instanceof Error ? error.message : String(error)}\n`);
      return 1;
    }
  }

  // execute
  if (!boolFlag(flags, "live")) {
    process.stderr.write(
      "error: 'execute' refuses to touch the real desktop without --live.\n" +
        "Use 'dry-run' for a safe simulation, or pass --live after reviewing the plan.\n" +
        `  dry-run:  jianying-cua dry-run --storyboard "${storyboardPath}" --out plan.json\n` +
        `  live:     jianying-cua execute --storyboard "${storyboardPath}" --live --window-id <owned-window-id>\n`,
    );
    return 3;
  }

  const transportFlag = stringFlag(flags, "transport") ?? "orca";
  if (transportFlag !== "orca" && transportFlag !== "cua-driver") {
    process.stderr.write(`error: --transport must be 'orca' or 'cua-driver' (got '${transportFlag}')\n`);
    return 2;
  }

  const appFlag = stringFlag(flags, "app") ?? "JianyingPro";
  if (!isAllowedJianyingApp(appFlag)) {
    process.stderr.write(
      `error: --app '${appFlag}' is not permitted; live execution is restricted to JianyingPro (or verified pid:N).\n`,
    );
    return 3;
  }

  const windowId = stringFlag(flags, "window-id")?.trim();
  if (!windowId) {
    process.stderr.write(
      "error: live execution requires --window-id <id> for an owned JianyingPro window (from 'orca computer list-windows --app JianyingPro --json').\n" +
        "Refusing to touch a user-visible window without explicit ownership proof.\n",
    );
    return 3;
  }

  const runId = stringFlag(flags, "run-id") ?? `cli-live-${Date.now()}`;
  const store = new FileCheckpointStore(checkpointDir ?? defaultCheckpointDir());
  const driver: DesktopAutomationDriver = new OrcaComputerDriver({
    transport: transportFlag,
    app: appFlag,
    windowId,
    sessionId: runId,
    timeoutMs,
  });
  try {
    const report = await runPlan(plan, driver, { timeoutMs, runId, store, sessionId: driver.sessionId });
    if (reportPath) writeFileSync(resolve(reportPath), JSON.stringify(report, null, 2));
    process.stdout.write(printReport(report) + "\n");
    return 0;
  } catch (error) {
    if (error instanceof RunnerError) {
      if (reportPath) writeFileSync(resolve(reportPath), JSON.stringify(error.report, null, 2));
      process.stderr.write(printReport(error.report) + "\n");
      process.stderr.write(`Live run failed at ${error.actionId}: [${error.code}] ${error.message}\n`);
      return 1;
    }
    process.stderr.write(`error: ${error instanceof Error ? error.message : String(error)}\n`);
    return 1;
  }
}

function canonicalModulePath(p: string): string {
  const resolved = resolve(p);
  let real = resolved;
  try {
    if (existsSync(resolved)) {
      real = typeof realpathSync.native === "function" ? realpathSync.native(resolved) : realpathSync(resolved);
    }
  } catch {
    real = resolved;
  }
  return process.platform === "win32" ? real.toLowerCase() : real;
}

/** Exact entrypoint check: true ONLY when `argv1` resolves to this exact module file. */
export function isDirectCliRun(argv1: string | undefined, metaUrl: string): boolean {
  if (!argv1 || !metaUrl.startsWith("file:")) return false;
  try {
    const entryPath = canonicalModulePath(argv1);
    const selfPath = canonicalModulePath(fileURLToPath(metaUrl));
    return entryPath === selfPath;
  } catch {
    return false;
  }
}

if (isDirectCliRun(process.argv[1], import.meta.url)) {
  main().then((code) => {
    if (code !== 0) process.exitCode = code;
  });
}
