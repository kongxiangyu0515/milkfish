import type { Availability } from "@milkfish/asr-bridge";
import type { DirectorStoryboard, TimedTranscript } from "@milkfish/director";

export type BatchDomain = "finance-insurance" | "ai-creator" | "general-knowledge";

export type ThemeKitId =
  | "finance-obsidian-gold"
  | "editorial-porcelain-blue"
  | "magazine-warm-amber"
  | "ai-cyber-slate";

export type RenderPresetId = "finance-porcelain-v2" | "ai-cyber-v2";

export type BatchThemeOption = ThemeKitId | RenderPresetId;

export type DoctorStatus = "READY" | "OPTIONAL" | "MISSING";

export interface DoctorCheckItem {
  id: "node" | "ffmpeg" | "ffprobe" | "browser" | "asr" | "outputDir" | "diskSpace";
  name: string;
  nameZh: string;
  status: DoctorStatus;
  summaryZh: string;
  fixZh?: string;
  details?: Record<string, unknown>;
}

export interface DoctorReport {
  checkedAt: string;
  platform: NodeJS.Platform;
  arch: string;
  targetDir: string;
  ready: boolean;
  dryRunReady: boolean;
  counts: {
    ready: number;
    optional: number;
    missing: number;
  };
  checks: DoctorCheckItem[];
  asrProviders: Availability[];
}

export interface DoctorOptions {
  /** Target output directory to probe writability and free disk space (defaults to cwd). */
  outputDir?: string;
  /** Timeout per binary/provider probe in milliseconds (default 3500). */
  timeoutMs?: number;
  /** Minimum recommended free disk space in bytes for READY status (default 2 GiB). */
  minFreeBytesReady?: number;
  /** Minimum free disk space in bytes before MISSING status (default 500 MiB). */
  minFreeBytesWarn?: number;
  /** Optional environment map override (defaults to process.env). */
  env?: NodeJS.ProcessEnv;
  /** Optional override for ASR availability detection (useful for testing). */
  detectAsr?: (timeoutMs?: number) => Promise<Availability[]>;
}

export type BatchJobMode = "paired" | "script-only" | "video-only";

export type ScriptFileKind = "srt" | "vtt" | "txt" | "md";

export interface DiscoveredBatchJob {
  /** Stable, filesystem-safe, collision-free job identifier. */
  jobId: string;
  /** Human-readable display stem (e.g. "01-港险分红"). */
  title: string;
  /** Normalized relative key within inputDir (forward-slash separated). */
  relativeKey: string;
  /** Relative subdirectory inside inputDir ("" for root). */
  relativeDir: string;
  mode: BatchJobMode;
  /** True when a video exists without any matching .srt/.vtt/.txt/.md transcript. */
  needsTranscript: boolean;
  videoPath?: string;
  videoRelativePath?: string;
  scriptPath?: string;
  scriptRelativePath?: string;
  scriptKind?: ScriptFileKind;
  /** Additional text/subtitle files matched to the same job with lower priority. */
  alternateScriptPaths: string[];
  /** Pairing confidence descriptor. */
  matchType: "exact" | "normalized" | "prefix" | "single-source";
  /** Optional heuristic domain hint from folder/filename (never overrides explicit --domain). */
  suggestedDomain?: BatchDomain;
}

export interface RejectedDiscoveryEntry {
  relativePath: string;
  reason: "symlink-escape" | "symlink-loop" | "broken-symlink" | "path-traversal";
  detail: string;
}

export interface DiscoverOptions {
  /** Recurse into subdirectories (default true). */
  recursive?: boolean;
  /** Maximum recursion depth (default 8). */
  maxDepth?: number;
  /** Optional allowed ancestor boundary; throws SecurityPathError if inputDir escapes it. */
  allowedRoot?: string;
  /** If true, throw SecurityPathError immediately on any symlink escape/loop instead of skipping & logging. */
  strictSymlinks?: boolean;
}

export interface DiscoverResult {
  inputDir: string;
  jobs: DiscoveredBatchJob[];
  rejected: RejectedDiscoveryEntry[];
  warnings: string[];
  stats: {
    totalJobs: number;
    paired: number;
    scriptOnly: number;
    videoOnly: number;
    rejected: number;
  };
}

export interface ComplianceViolation {
  beatId: string;
  effectId: string;
  code:
    | "fabricated-number"
    | "fabricated-qualifier"
    | "dropped-negative-sign"
    | "truncated-range"
    | "missing-qualifier"
    | "missing-source-quantity";
  messageZh: string;
  sourceSnippet: string;
  offendingValue: string;
}

export interface ComplianceAuditReport {
  passed: boolean;
  domain: BatchDomain;
  checkedShots: number;
  totalRenderedNumericTokens: number;
  violations: ComplianceViolation[];
  warnings: string[];
  disclaimerRecommended: boolean;
  hasSourceDisclaimer: boolean;
  summaryZh: string;
}

export type BatchJobStatus = "succeeded" | "skipped" | "needs_transcript" | "failed";

export interface BatchJobArtifacts {
  jobDir: string;
  storyboardJson?: string;
  directorJson?: string;
  complianceJson?: string;
  brollMatchesJson?: string;
  renderedMp4?: string;
}

export interface BatchJobResult {
  jobId: string;
  title: string;
  mode: BatchJobMode;
  status: BatchJobStatus;
  resumed: boolean;
  needsTranscript: boolean;
  fingerprint: string;
  durationMs: number;
  shotCount: number;
  activeEffectCount: number;
  brollMatchedCount: number;
  compliance?: ComplianceAuditReport;
  artifacts: BatchJobArtifacts;
  noteZh?: string;
  error?: string;
}

export interface BatchCheckpointEntry {
  jobId: string;
  status: BatchJobStatus;
  fingerprint: string;
  completedAt: string;
  durationMs: number;
  shotCount: number;
  activeEffectCount: number;
  brollMatchedCount: number;
  compliancePassed: boolean;
  artifacts: BatchJobArtifacts;
  noteZh?: string;
  error?: string;
}

export interface BatchCheckpoint {
  version: 1;
  inputDir: string;
  outputDir: string;
  configHash: string;
  updatedAt: string;
  entries: Record<string, BatchCheckpointEntry>;
}

export interface BatchRenderRequest {
  job: DiscoveredBatchJob;
  videoPath: string;
  scriptPath?: string;
  scriptKind?: ScriptFileKind;
  storyboardJsonPath: string;
  outputMp4Path: string;
  preset: RenderPresetId;
  trimSilence: boolean;
  timeoutMs: number;
}

export interface BatchRenderOutcome {
  outputMp4Path: string;
  commandArgs: string[];
  stdout?: string;
  stderr?: string;
}

export type BatchRenderExecutor = (request: BatchRenderRequest) => Promise<BatchRenderOutcome>;

export type BatchDirectorFn = (
  transcript: TimedTranscript,
  domain: BatchDomain,
) => Promise<DirectorStoryboard>;

export interface BatchPipelineOptions {
  inputDir: string;
  outputDir: string;
  domain?: BatchDomain;
  theme?: BatchThemeOption;
  brollDir?: string;
  trimSilence?: boolean;
  dryRun?: boolean;
  resume?: boolean;
  /** Maximum time in milliseconds for a single video render child process (default 600000 = 10 min). */
  renderTimeoutMs?: number;
  /** Continue processing remaining jobs when one job fails (default true). */
  continueOnError?: boolean;
  /** Fail jobs that violate numeric/financial compliance checks (default true). */
  strictCompliance?: boolean;
  /** Optional discovery controls. */
  discoverOptions?: DiscoverOptions;
  /** Optional custom render executor (primarily for unit testing or external integrations). */
  renderer?: BatchRenderExecutor;
  /** Optional custom director function (primarily for unit testing). */
  directorFn?: BatchDirectorFn;
}

export interface BatchSummaryReport {
  version: 1;
  startedAt: string;
  finishedAt: string;
  totalDurationMs: number;
  inputDir: string;
  outputDir: string;
  domain: BatchDomain;
  theme: ThemeKitId;
  renderPreset: RenderPresetId;
  brollDir?: string;
  trimSilence: boolean;
  dryRun: boolean;
  resume: boolean;
  counts: {
    total: number;
    succeeded: number;
    skipped: number;
    needsTranscript: number;
    failed: number;
    rejectedInputs: number;
  };
  rejectedInputs: RejectedDiscoveryEntry[];
  warnings: string[];
  checkpointPath: string;
  summaryJsonPath: string;
  summaryMdPath: string;
  results: BatchJobResult[];
}
