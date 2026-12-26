import { execFile } from "node:child_process";
import { lstat, mkdir, readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import {
  directStoryboard,
  estimateTranscript,
  parseSubtitles,
  toStoryboardSpec,
  type DirectorStoryboard,
  type TimedTranscript,
} from "@milkfish/director";
import { MediaMemoryLibrary } from "@milkfish/media-memory";
import {
  CHECKPOINT_FILENAME,
  canResumeJob,
  computeConfigHash,
  computeJobFingerprint,
  loadCheckpoint,
  saveCheckpointAtomic,
} from "./checkpoint.js";
import { auditStoryboardCompliance } from "./compliance.js";
import { discoverBatchJobs } from "./discover.js";
import {
  SecurityPathError,
  assertSafeOutputPath,
  isPathInside,
  redactSecrets,
  sanitizeUserPath,
  writeFileAtomic,
} from "./security.js";
import type {
  BatchCheckpoint,
  BatchDomain,
  BatchJobArtifacts,
  BatchJobResult,
  BatchPipelineOptions,
  BatchRenderExecutor,
  BatchRenderOutcome,
  BatchRenderRequest,
  BatchSummaryReport,
  BatchThemeOption,
  DiscoveredBatchJob,
  RenderPresetId,
  ScriptFileKind,
  ThemeKitId,
} from "./types.js";

const execFileAsync = promisify(execFile);
const require = createRequire(import.meta.url);

export const SUMMARY_JSON_FILENAME = "batch-summary.json";
export const SUMMARY_MD_FILENAME = "batch-summary.md";
const DEFAULT_RENDER_TIMEOUT_MS = 10 * 60 * 1000; // 10 minutes per video

const VALID_DOMAINS: readonly BatchDomain[] = [
  "finance-insurance",
  "ai-creator",
  "general-knowledge",
];

const VALID_THEMES: readonly ThemeKitId[] = [
  "finance-obsidian-gold",
  "editorial-porcelain-blue",
  "magazine-warm-amber",
  "ai-cyber-slate",
];

function isThemeKitId(value: string): value is ThemeKitId {
  return (VALID_THEMES as readonly string[]).includes(value);
}

export function isBatchDomain(value: string): value is BatchDomain {
  return (VALID_DOMAINS as readonly string[]).includes(value);
}

export function resolveThemeAndPreset(
  domain: BatchDomain,
  themeOption?: BatchThemeOption,
): { theme: ThemeKitId; renderPreset: RenderPresetId } {
  if (!themeOption) {
    if (domain === "ai-creator") {
      return { theme: "ai-cyber-slate", renderPreset: "ai-cyber-v2" };
    }
    if (domain === "general-knowledge") {
      return { theme: "magazine-warm-amber", renderPreset: "finance-porcelain-v2" };
    }
    return { theme: "editorial-porcelain-blue", renderPreset: "finance-porcelain-v2" };
  }

  if (themeOption === "finance-porcelain-v2") {
    return { theme: "editorial-porcelain-blue", renderPreset: "finance-porcelain-v2" };
  }
  if (themeOption === "ai-cyber-v2") {
    return { theme: "ai-cyber-slate", renderPreset: "ai-cyber-v2" };
  }
  if (isThemeKitId(themeOption)) {
    const renderPreset: RenderPresetId =
      themeOption === "ai-cyber-slate" ? "ai-cyber-v2" : "finance-porcelain-v2";
    return { theme: themeOption, renderPreset };
  }

  throw new Error(
    `未知主题 "${String(themeOption)}"。可选值：editorial-porcelain-blue, finance-obsidian-gold, magazine-warm-amber, ai-cyber-slate, finance-porcelain-v2, ai-cyber-v2`,
  );
}

function normalizeMarkdownScript(raw: string): string {
  return raw
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => line.replace(/^\s{0,3}#{1,6}\s+/, "").replace(/^\s*[-*+]\s+/, ""))
    .filter((line) => !/^\s*(?:---+|===+|\*\*\*+)\s*$/.test(line))
    .join("\n")
    .replace(/\*\*(.+?)\*\*/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .trim();
}

async function parseJobTranscript(scriptPath: string, kind: ScriptFileKind): Promise<TimedTranscript> {
  const raw = (await readFile(scriptPath, "utf8")).replace(/^\uFEFF/, "");
  if (!raw.trim()) {
    throw new Error(`文稿文件为空：${scriptPath}`);
  }
  if (kind === "srt" || kind === "vtt") {
    return parseSubtitles(raw);
  }
  const body = kind === "md" ? normalizeMarkdownScript(raw) : raw.trim();
  if (!body) {
    throw new Error(`文稿内容经清理后为空：${scriptPath}`);
  }
  return estimateTranscript(body);
}

function resolveRepoRoot(): string {
  const here = dirname(fileURLToPath(import.meta.url));
  return resolve(here, "..", "..", "..");
}

/**
 * Default safe render executor using `execFile` (zero shell invocation, strict timeout).
 * - For `.srt` + video: invokes `scripts/render/cli.ts` in automatic editing mode (`--srt`, `--preset`, optional `--trim-silence`).
 * - For `.vtt`/`.txt`/`.md` + video: invokes `scripts/render/cli.ts` with the prebuilt `--storyboard` JSON.
 */
export const defaultSafeRenderExecutor: BatchRenderExecutor = async (
  request: BatchRenderRequest,
): Promise<BatchRenderOutcome> => {
  const repoRoot = resolveRepoRoot();
  const renderCliPath = resolve(repoRoot, "scripts", "render", "cli.ts");
  const tsxCliPath = require.resolve("tsx/cli");

  const cliArgs: string[] = [
    tsxCliPath,
    renderCliPath,
    "--video",
    request.videoPath,
    "--out",
    request.outputMp4Path,
  ];

  if (request.scriptKind === "srt" && request.scriptPath) {
    cliArgs.push("--srt", request.scriptPath, "--preset", request.preset);
    if (request.trimSilence) {
      cliArgs.push("--trim-silence");
    }
  } else {
    cliArgs.push("--storyboard", request.storyboardJsonPath);
  }

  const { stdout, stderr } = await execFileAsync(process.execPath, cliArgs, {
    cwd: repoRoot,
    shell: false,
    timeout: request.timeoutMs,
    windowsHide: true,
    maxBuffer: 10 * 1024 * 1024,
  });

  return {
    outputMp4Path: request.outputMp4Path,
    commandArgs: cliArgs,
    stdout: stdout ? redactSecrets(stdout) : undefined,
    stderr: stderr ? redactSecrets(stderr) : undefined,
  };
};

interface ShotBrollSuggestion {
  beatId: string;
  query: string;
  mood?: string;
  matchedRelativePaths: string[];
  topScore?: number;
}

async function prepareBrollLibrary(
  rawBrollDir: string | undefined,
  canonicalOutDir: string,
  inputRealDir: string,
  warnings: string[],
): Promise<{ library?: MediaMemoryLibrary; resolvedDir?: string }> {
  if (!rawBrollDir?.trim()) return {};
  const cleaned = sanitizeUserPath(rawBrollDir);
  const resolvedDir = resolve(cleaned);
  try {
    const stateDir = await assertSafeOutputPath(
      join(canonicalOutDir, ".milkfish-broll-state"),
      inputRealDir,
      canonicalOutDir,
    );
    await mkdir(stateDir, { recursive: true });
    const library = new MediaMemoryLibrary({ rootDir: resolvedDir, stateDir });
    await library.scan();
    return { library, resolvedDir };
  } catch (error) {
    if (error instanceof SecurityPathError) throw error;
    const msg = error instanceof Error ? error.message : String(error);
    warnings.push(`B-roll 素材库扫描跳过（${resolvedDir}）：${redactSecrets(msg)}`);
    return { resolvedDir };
  }
}

function matchJobBroll(
  board: DirectorStoryboard,
  domain: BatchDomain,
  library: MediaMemoryLibrary | undefined,
): ShotBrollSuggestion[] {
  if (!library) return [];
  const suggestions: ShotBrollSuggestion[] = [];
  for (const shot of board.shots) {
    if (!shot.mediaSlot?.query) continue;
    const result = library.match({
      query: shot.mediaSlot.query,
      domain,
      aspectRatio: "9:16",
      maxCandidates: 3,
    });
    suggestions.push({
      beatId: shot.beatId,
      query: shot.mediaSlot.query,
      mood: shot.mediaSlot.mood,
      matchedRelativePaths: result.candidates.map((c) => c.item.relativePath),
      topScore: result.candidates[0]?.score,
    });
  }
  return suggestions;
}

function formatDurationHuman(ms: number): string {
  if (ms < 1000) return `${ms} ms`;
  return `${(ms / 1000).toFixed(2)} s`;
}

function statusBadgeZh(result: BatchJobResult): string {
  switch (result.status) {
    case "succeeded":
      return "成功";
    case "skipped":
      return "跳过（续跑命中）";
    case "needs_transcript":
      return "待听写（缺字幕）";
    case "failed":
      return "失败";
  }
}

/**
 * Formats a clean, human-readable Chinese Markdown summary report (`batch-summary.md`).
 */
export function formatBatchSummaryMd(report: BatchSummaryReport): string {
  const lines: string[] = [
    "# Milkfish 批量成片执行汇总报告",
    "",
    `- **执行模式**：${report.dryRun ? "演练模式（`--dry-run`，仅生成分镜与合规校验，不触发视频渲染）" : "完整出片模式（分镜 + 合规审计 + 本地 MP4 渲染）"}`,
    `- **断点续跑**：${report.resume ? "已开启（`--resume`）" : "未开启"}`,
    `- **目标领域**：\`${report.domain}\``,
    `- **商业皮肤 / 渲染预设**：\`${report.theme}\` / \`${report.renderPreset}\``,
    `- **自动去静音**：${report.trimSilence ? "开启（`--trim-silence`）" : "关闭"}`,
    `- **输入目录**：\`${report.inputDir}\``,
    `- **输出目录**：\`${report.outputDir}\``,
    ...(report.brollDir ? [`- **B-roll 素材库**：\`${report.brollDir}\``] : []),
    `- **开始 / 结束时间**：${report.startedAt} ～ ${report.finishedAt}（总耗时 ${formatDurationHuman(report.totalDurationMs)}）`,
    "",
    "## 一、总体统计",
    "",
    "| 指标 | 数量 |",
    "|---|---:|",
    `| 发现任务总数 | ${report.counts.total} |`,
    `| 本次成功 | ${report.counts.succeeded} |`,
    `| 断点续跑跳过 | ${report.counts.skipped} |`,
    `| 单视频待听写（\`needsTranscript\`） | ${report.counts.needsTranscript} |`,
    `| 失败（已隔离） | ${report.counts.failed} |`,
    `| 已拦截不安全输入路径 | ${report.counts.rejectedInputs} |`,
    "",
    "## 二、逐条任务明细",
    "",
    "| 任务 ID | 模式 | 状态 | 耗时 | 动效镜头数 | 合规校验 | 主要产物 / 说明 |",
    "|---|---|---|---:|---:|---|---|",
  ];

  for (const r of report.results) {
    const complianceText = r.compliance
      ? r.compliance.passed
        ? "通过（零编造）"
        : `未通过（${r.compliance.violations.length} 项违规）`
      : r.resumed
        ? "沿用上次通过记录"
        : "—";
    const artifactDisplay =
      r.artifacts.renderedMp4 ??
      r.artifacts.storyboardJson ??
      r.noteZh ??
      r.error ??
      "—";
    const safeCell = (s: string) => s.replace(/\|/g, "\\|").replace(/\r?\n/g, " ");
    lines.push(
      `| \`${safeCell(r.jobId)}\` | \`${r.mode}\` | ${statusBadgeZh(r)} | ${formatDurationHuman(r.durationMs)} | ${r.activeEffectCount}/${r.shotCount} | ${complianceText} | ${safeCell(artifactDisplay)} |`,
    );
  }

  const failedItems = report.results.filter((r) => r.status === "failed");
  if (failedItems.length > 0) {
    lines.push("", "## 三、失败任务详情（已单条隔离）", "");
    for (const item of failedItems) {
      lines.push(`- **\`${item.jobId}\`**：${item.error ?? "未知错误"}`);
      if (item.compliance && !item.compliance.passed) {
        for (const v of item.compliance.violations) {
          lines.push(`  - [${v.code}] ${v.messageZh}`);
        }
      }
    }
  }

  const needsTranscriptItems = report.results.filter((r) => r.status === "needs_transcript");
  if (needsTranscriptItems.length > 0) {
    lines.push("", "## 待听写单视频清单", "");
    for (const item of needsTranscriptItems) {
      lines.push(`- **\`${item.jobId}\`**：${item.noteZh ?? "缺少配套 .srt/.txt 文稿，请先使用 asr-bridge 转写。"}`);
    }
  }

  if (report.rejectedInputs.length > 0) {
    lines.push("", "## 安全拦截记录（防路径穿越 / 符号链接越界）", "");
    for (const rej of report.rejectedInputs) {
      lines.push(`- \`${rej.relativePath}\`（\`${rej.reason}\`）：${rej.detail}`);
    }
  }

  if (report.warnings.length > 0) {
    lines.push("", "## 注意事项与告警", "");
    for (const w of report.warnings) {
      lines.push(`- ${w}`);
    }
  }

  lines.push("");
  return lines.join("\n");
}

/**
 * Runs the Milkfish multi-video batch production pipeline with:
 * - Automatic video/script discovery & pairing
 * - Domain-aware storyboarding (`finance-insurance`, `ai-creator`, `general-knowledge`)
 * - Strict zero-fabrication financial/numeric compliance auditing
 * - Optional read-only local B-roll library matching (`@milkfish/media-memory`)
 * - Atomic `batch-checkpoint.json` with content-hash-validated `--resume`
 * - Single-job failure isolation
 * - `--dry-run` simulation mode and safe `execFile` renderer execution
 * - Structured `batch-summary.json` and Chinese `batch-summary.md` reporting
 */
export async function runBatchPipeline(options: BatchPipelineOptions): Promise<BatchSummaryReport> {
  const startedMs = Date.now();
  const startedAt = new Date(startedMs).toISOString();

  const domain: BatchDomain = options.domain ?? "finance-insurance";
  if (!isBatchDomain(domain)) {
    throw new Error(`不支持的领域 "${String(domain)}"。可选值：${VALID_DOMAINS.join(", ")}`);
  }

  const { theme, renderPreset } = resolveThemeAndPreset(domain, options.theme);
  const trimSilence = Boolean(options.trimSilence);
  const dryRun = Boolean(options.dryRun);
  const resume = Boolean(options.resume);
  const continueOnError = options.continueOnError ?? true;
  const strictCompliance = options.strictCompliance ?? true;
  const renderTimeoutMs = Math.max(
    1000,
    Math.min(60 * 60 * 1000, Math.floor(options.renderTimeoutMs ?? DEFAULT_RENDER_TIMEOUT_MS)),
  );
  const renderExecutor = options.renderer ?? defaultSafeRenderExecutor;
  const directorFn =
    options.directorFn ??
    ((transcript: TimedTranscript, targetDomain: BatchDomain) =>
      directStoryboard(transcript, { domainPack: targetDomain }));

  const discovery = await discoverBatchJobs(options.inputDir, options.discoverOptions);
  const cleanedOutDir = sanitizeUserPath(options.outputDir);
  const resolvedOutDir = resolve(cleanedOutDir);

  // Resolve nearest existing ancestor via realpath BEFORE mkdir to block symlink/junction aliases into inputDir.
  const preCanonicalOutDir = await assertSafeOutputPath(resolvedOutDir, discovery.inputDir);
  await mkdir(preCanonicalOutDir, { recursive: true });
  const canonicalOutDir = await assertSafeOutputPath(preCanonicalOutDir, discovery.inputDir);

  // Guard the `jobs` container directory against pre-existing symlink/junction aliases pointing into inputDir or escaping outputDir.
  const jobsRootDir = await assertSafeOutputPath(
    join(canonicalOutDir, "jobs"),
    discovery.inputDir,
    canonicalOutDir,
  );
  if (isPathInside(jobsRootDir, discovery.inputDir)) {
    throw new SecurityPathError(
      "output-inside-input",
      `任务输出目录（${jobsRootDir}）覆盖了只读输入目录（${discovery.inputDir}），已拒绝写入。`,
    );
  }

  const warnings = [...discovery.warnings];
  const { library: brollLibrary, resolvedDir: resolvedBrollDir } = await prepareBrollLibrary(
    options.brollDir,
    canonicalOutDir,
    discovery.inputDir,
    warnings,
  );

  const configHash = computeConfigHash({
    domain,
    theme,
    renderPreset,
    brollDir: resolvedBrollDir,
    trimSilence,
    dryRun,
    strictCompliance,
  });

  const checkpointPath = await assertSafeOutputPath(
    join(canonicalOutDir, CHECKPOINT_FILENAME),
    discovery.inputDir,
    canonicalOutDir,
  );
  const existingCheckpoint = resume ? await loadCheckpoint(checkpointPath) : null;
  const checkpoint: BatchCheckpoint = {
    version: 1,
    inputDir: discovery.inputDir,
    outputDir: canonicalOutDir,
    configHash,
    updatedAt: startedAt,
    entries: existingCheckpoint ? { ...existingCheckpoint.entries } : {},
  };

  const results: BatchJobResult[] = [];

  for (const job of discovery.jobs) {
    const jobStartMs = Date.now();
    // Validate pre-existing per-job directory aliases BEFORE touching disk.
    const jobDir = await assertSafeOutputPath(
      join(jobsRootDir, job.jobId),
      discovery.inputDir,
      jobsRootDir,
    );
    const artifacts: BatchJobArtifacts = { jobDir };

    let fingerprint = "";
    try {
      fingerprint = await computeJobFingerprint(job, configHash);
    } catch (error) {
      const errMsg = redactSecrets(error instanceof Error ? error.message : String(error));
      const failedResult: BatchJobResult = {
        jobId: job.jobId,
        title: job.title,
        mode: job.mode,
        status: "failed",
        resumed: false,
        needsTranscript: job.needsTranscript,
        fingerprint: "",
        durationMs: Date.now() - jobStartMs,
        shotCount: 0,
        activeEffectCount: 0,
        brollMatchedCount: 0,
        artifacts,
        error: `计算源文件指纹失败：${errMsg}`,
      };
      results.push(failedResult);
      checkpoint.entries[job.jobId] = {
        jobId: job.jobId,
        status: "failed",
        fingerprint: "",
        completedAt: new Date().toISOString(),
        durationMs: failedResult.durationMs,
        shotCount: 0,
        activeEffectCount: 0,
        brollMatchedCount: 0,
        compliancePassed: false,
        artifacts,
        error: failedResult.error,
      };
      await saveCheckpointAtomic(checkpointPath, checkpoint);
      if (!continueOnError) break;
      continue;
    }

    // Video-only mode: mark needsTranscript transparently without fabricating content
    if (job.needsTranscript || job.mode === "video-only") {
      const noteZh =
        "检测到纯视频文件但缺少同名 .srt / .vtt / .txt / .md 文稿，已标记 needsTranscript（绝不伪造台词）；请先使用 asr-bridge 转写或补充配套字幕。";
      const result: BatchJobResult = {
        jobId: job.jobId,
        title: job.title,
        mode: job.mode,
        status: "needs_transcript",
        resumed: false,
        needsTranscript: true,
        fingerprint,
        durationMs: Date.now() - jobStartMs,
        shotCount: 0,
        activeEffectCount: 0,
        brollMatchedCount: 0,
        artifacts,
        noteZh,
      };
      results.push(result);
      checkpoint.entries[job.jobId] = {
        jobId: job.jobId,
        status: "needs_transcript",
        fingerprint,
        completedAt: new Date().toISOString(),
        durationMs: result.durationMs,
        shotCount: 0,
        activeEffectCount: 0,
        brollMatchedCount: 0,
        compliancePassed: true,
        artifacts,
        noteZh,
      };
      await saveCheckpointAtomic(checkpointPath, checkpoint);
      continue;
    }

    // Resume check: skip ONLY when previously succeeded, source content + config hash match, and artifacts exist
    if (resume) {
      const prevEntry = checkpoint.entries[job.jobId];
      if (await canResumeJob(prevEntry, fingerprint, job, dryRun)) {
        const skippedResult: BatchJobResult = {
          jobId: job.jobId,
          title: job.title,
          mode: job.mode,
          status: "skipped",
          resumed: true,
          needsTranscript: false,
          fingerprint,
          durationMs: Date.now() - jobStartMs,
          shotCount: prevEntry!.shotCount,
          activeEffectCount: prevEntry!.activeEffectCount,
          brollMatchedCount: prevEntry!.brollMatchedCount,
          artifacts: prevEntry!.artifacts,
          noteZh: "断点续跑命中：源文件哈希与配置未变，已跳过重复执行。",
        };
        results.push(skippedResult);
        continue;
      }
    }

    // Execute job inside strict failure-isolation boundary
    try {
      await mkdir(jobDir, { recursive: true });
      const transcript = await parseJobTranscript(job.scriptPath!, job.scriptKind!);
      const directorBoard = await directorFn(transcript, domain);
      const compliance = auditStoryboardCompliance(directorBoard, domain);

      const complianceJsonPath = join(jobDir, "compliance-audit.json");
      await writeFileAtomic(complianceJsonPath, JSON.stringify(compliance, null, 2) + "\n");
      artifacts.complianceJson = complianceJsonPath;

      const directorJsonPath = join(jobDir, "director-storyboard.json");
      await writeFileAtomic(directorJsonPath, JSON.stringify(directorBoard, null, 2) + "\n");
      artifacts.directorJson = directorJsonPath;

      if (strictCompliance && !compliance.passed) {
        const violationSummary = compliance.violations.map((v) => v.messageZh).join("；");
        throw new Error(`金融/数字合规校验拦截：${violationSummary}`);
      }

      const storyboardSpec = toStoryboardSpec(directorBoard, {
        title: job.title,
        aspectRatio: "9:16",
        fps: 30,
      });
      const storyboardJsonPath = join(jobDir, "storyboard.json");
      await writeFileAtomic(storyboardJsonPath, JSON.stringify(storyboardSpec, null, 2) + "\n");
      artifacts.storyboardJson = storyboardJsonPath;

      const brollMatches = matchJobBroll(directorBoard, domain, brollLibrary);
      if (brollMatches.length > 0) {
        const brollJsonPath = join(jobDir, "broll-matches.json");
        await writeFileAtomic(brollJsonPath, JSON.stringify(brollMatches, null, 2) + "\n");
        artifacts.brollMatchesJson = brollJsonPath;
      }

      let noteZh: string | undefined;
      if (job.mode === "script-only") {
        noteZh = "纯文稿模式：已生成分镜与合规报告（无源视频，跳过 MP4 渲染）。";
      } else if (dryRun) {
        noteZh = "演练模式（--dry-run）：已生成分镜与合规报告，未触发重量级 MP4 渲染。";
      } else if (job.videoPath) {
        // Renderers may truncate an existing file in place, unlike atomic JSON writes.
        const outputMp4Path = join(jobDir, "final.mp4");
        const existing = await lstat(outputMp4Path).catch((error: NodeJS.ErrnoException) => {
          if (error.code !== "ENOENT") throw error;
          return undefined;
        });
        if (existing && (!existing.isFile() || existing.nlink > 1)) {
          throw new SecurityPathError("unsafe-render-target", "拒绝写入链接或非常规文件：" + outputMp4Path);
        }
        const renderOutcome = await renderExecutor({
          job,
          videoPath: job.videoPath,
          scriptPath: job.scriptPath,
          scriptKind: job.scriptKind,
          storyboardJsonPath,
          outputMp4Path,
          preset: renderPreset,
          trimSilence,
          timeoutMs: renderTimeoutMs,
        });
        artifacts.renderedMp4 = renderOutcome.outputMp4Path;
        noteZh = `已完成本地 MP4 渲染（预设：${renderPreset}${trimSilence ? "，已自动去静音" : ""}）。`;
      }

      const activeEffectCount = directorBoard.shots.filter((s) => s.effectId !== "passthrough").length;
      const brollMatchedCount = brollMatches.filter((m) => m.matchedRelativePaths.length > 0).length;
      const durationMs = Date.now() - jobStartMs;

      const succeededResult: BatchJobResult = {
        jobId: job.jobId,
        title: job.title,
        mode: job.mode,
        status: "succeeded",
        resumed: false,
        needsTranscript: false,
        fingerprint,
        durationMs,
        shotCount: directorBoard.shots.length,
        activeEffectCount,
        brollMatchedCount,
        compliance,
        artifacts,
        noteZh,
      };
      results.push(succeededResult);

      checkpoint.entries[job.jobId] = {
        jobId: job.jobId,
        status: "succeeded",
        fingerprint,
        completedAt: new Date().toISOString(),
        durationMs,
        shotCount: succeededResult.shotCount,
        activeEffectCount: succeededResult.activeEffectCount,
        brollMatchedCount: succeededResult.brollMatchedCount,
        compliancePassed: compliance.passed,
        artifacts,
        noteZh,
      };
      await saveCheckpointAtomic(checkpointPath, checkpoint);
    } catch (error) {
      const durationMs = Date.now() - jobStartMs;
      const errMsg = redactSecrets(error instanceof Error ? error.message : String(error));
      let complianceFromDisk = undefined;
      if (artifacts.complianceJson) {
        try {
          complianceFromDisk = JSON.parse(await readFile(artifacts.complianceJson, "utf8"));
        } catch {
          // Ignore unreadable audit file
        }
      }

      const failedResult: BatchJobResult = {
        jobId: job.jobId,
        title: job.title,
        mode: job.mode,
        status: "failed",
        resumed: false,
        needsTranscript: false,
        fingerprint,
        durationMs,
        shotCount: 0,
        activeEffectCount: 0,
        brollMatchedCount: 0,
        compliance: complianceFromDisk,
        artifacts,
        error: errMsg,
      };
      results.push(failedResult);

      checkpoint.entries[job.jobId] = {
        jobId: job.jobId,
        status: "failed",
        fingerprint,
        completedAt: new Date().toISOString(),
        durationMs,
        shotCount: 0,
        activeEffectCount: 0,
        brollMatchedCount: 0,
        compliancePassed: Boolean(complianceFromDisk?.passed),
        artifacts,
        error: errMsg,
      };
      await saveCheckpointAtomic(checkpointPath, checkpoint);

      if (!continueOnError) {
        break;
      }
    }
  }

  // Always persist checkpoint even if directory had 0 jobs
  await saveCheckpointAtomic(checkpointPath, checkpoint);

  const finishedMs = Date.now();
  const finishedAt = new Date(finishedMs).toISOString();
  const summaryJsonPath = await assertSafeOutputPath(
    join(canonicalOutDir, SUMMARY_JSON_FILENAME),
    discovery.inputDir,
    canonicalOutDir,
  );
  const summaryMdPath = await assertSafeOutputPath(
    join(canonicalOutDir, SUMMARY_MD_FILENAME),
    discovery.inputDir,
    canonicalOutDir,
  );

  const summary: BatchSummaryReport = {
    version: 1,
    startedAt,
    finishedAt,
    totalDurationMs: finishedMs - startedMs,
    inputDir: discovery.inputDir,
    outputDir: canonicalOutDir,
    domain,
    theme,
    renderPreset,
    ...(resolvedBrollDir ? { brollDir: resolvedBrollDir } : {}),
    trimSilence,
    dryRun,
    resume,
    counts: {
      total: discovery.jobs.length,
      succeeded: results.filter((r) => r.status === "succeeded").length,
      skipped: results.filter((r) => r.status === "skipped").length,
      needsTranscript: results.filter((r) => r.status === "needs_transcript").length,
      failed: results.filter((r) => r.status === "failed").length,
      rejectedInputs: discovery.rejected.length,
    },
    rejectedInputs: discovery.rejected,
    warnings,
    checkpointPath,
    summaryJsonPath,
    summaryMdPath,
    results,
  };

  await writeFileAtomic(summaryJsonPath, JSON.stringify(summary, null, 2) + "\n");
  await writeFileAtomic(summaryMdPath, formatBatchSummaryMd(summary));

  return summary;
}
