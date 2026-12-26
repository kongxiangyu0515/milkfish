export type MediaKind = "video" | "image";

export type AspectRatioHint = "9:16" | "16:9" | "1:1" | "4:5" | "unknown";

export type MediaPlacement = "cover" | "split" | "pip";

export type AssetMemoryStatus = "approved" | "pending" | "blacklisted";

export interface MediaAssetRef {
  /** Absolute local path (zero-copy reference, never duplicated). */
  path: string;
  /** Optional trim in-point in milliseconds. */
  inMs?: number;
  /** Optional trim out-point in milliseconds. */
  outMs?: number;
  /** Mandatory default true so B-roll audio never pollutes voiceover tracks. */
  mute: boolean;
}

export interface MediaSlotQuery {
  /** Natural language visual intent from the director layer. */
  query: string;
  /** Optional domain context (e.g. "finance-insurance", "ai-creator", "general"). */
  domain?: string;
  /** Target video aspect ratio (e.g. "9:16", "16:9"). */
  aspectRatio?: AspectRatioHint;
  /** Intended screen layout placement for the B-roll clip. */
  placement?: MediaPlacement;
  /** Optional media kind filter (videos vs still images). */
  preferredKinds?: MediaKind[];
  /** Relative or absolute paths to explicitly exclude. */
  excludePaths?: string[];
  /** Top-K candidates to return (defaults to 5). */
  maxCandidates?: number;
  /** Penalize recently used clips to avoid visual repetition (defaults to true). */
  avoidRecent?: boolean;
}

export interface MediaSlot extends MediaSlotQuery {
  /** Backfilled zero-copy asset reference once resolved. */
  assetRef?: MediaAssetRef;
}

export interface ProbeMetadata {
  width?: number;
  height?: number;
  durationMs?: number;
  aspectRatio: AspectRatioHint;
  hasAudio?: boolean;
  codec?: string;
  probedAt: string;
}

export interface IndexedMediaItem {
  id: string;
  /** POSIX-normalized relative path from library rootDir. */
  relativePath: string;
  /** Resolved canonical absolute path on disk. */
  absolutePath: string;
  fileName: string;
  ext: string;
  kind: MediaKind;
  sizeBytes: number;
  mtimeMs: number;
  directorySegments: string[];
  /** Direct tokens extracted from folder hierarchy and filename. */
  rawTokens: string[];
  /** Normalized + synonym-expanded semantic tags for fast matching. */
  tags: string[];
  inferredAspectRatio: AspectRatioHint;
  /** Lazily populated only when this asset is probed on demand. */
  probeMeta?: ProbeMetadata;
  indexedAt: string;
}

export interface DirectorySummary {
  count: number;
  sampleTags: string[];
}

export interface MediaColdIndex {
  version: 1;
  rootDir: string;
  updatedAt: string;
  totalFiles: number;
  /** Compact directory overview (~1KB) suitable for prompt context. */
  directoryMap: Record<string, DirectorySummary>;
  /** Keyed by POSIX-normalized relativePath. */
  items: Record<string, IndexedMediaItem>;
}

export interface ScanStats {
  scannedDirs: number;
  totalFiles: number;
  added: number;
  updated: number;
  reused: number;
  removed: number;
  skippedSymlinks: number;
  skippedUnsafePaths: number;
  skippedUnsupported: number;
  durationMs: number;
}

export interface ScanOptions {
  /** Existing cold index to enable mtimeMs + sizeBytes incremental scanning. */
  previousIndex?: MediaColdIndex;
  /** Whether to follow safe in-root symlinks (still blocks cycles and root escapes). Default false. */
  followSymlinks?: boolean;
  /** Ignore hidden dot-files/folders (e.g. .git, .milkfish-media-index.json). Default true. */
  ignoreHidden?: boolean;
  /** Maximum directory traversal depth. Default 16. */
  maxDepth?: number;
  /** Custom clock for deterministic tests. */
  now?: () => Date;
}

export interface ScanResult {
  index: MediaColdIndex;
  stats: ScanStats;
}

export interface AssetQualityFlags {
  hasWatermark?: boolean;
  hasBurnedText?: boolean;
  resolutionOk?: boolean;
  verticalCropSafe?: boolean;
}

export interface AssetMemoryEntry {
  relativePath: string;
  label?: string;
  status: AssetMemoryStatus;
  useCount: number;
  tags: string[];
  lastUsedAt?: string;
  approvedAt?: string;
  blacklistReason?: string;
  qualityFlags?: AssetQualityFlags;
  preferredInMs?: number;
  preferredOutMs?: number;
  notes?: string;
}

export interface RecentShotEntry {
  relativePath: string;
  usedAt: string;
  query?: string;
}

export interface BrollMemoryState {
  version: 1;
  updatedAt: string;
  /** Creator-level aesthetic and safety rules persisted in hot memory. */
  preferences: string[];
  /** Asset-level usage, approval, and blacklist records keyed by normalized relativePath. */
  assets: Record<string, AssetMemoryEntry>;
  /** Most recently used shots for anti-repeat cooldown. */
  recentUsed: RecentShotEntry[];
}

export interface MediaMatchCandidate {
  item: IndexedMediaItem;
  /** Deterministic match score (higher is better). */
  score: number;
  matchedTokens: string[];
  matchedSemanticTags: string[];
  reasons: string[];
  memoryStatus: AssetMemoryStatus | "unseen";
  useCount: number;
  recommendedPlacement: MediaPlacement;
  assetRef: MediaAssetRef;
}

export interface MatchResult {
  query: string;
  queryTokens: string[];
  expandedQueryTags: string[];
  candidates: MediaMatchCandidate[];
  totalIndexed: number;
  excludedBlacklisted: number;
  excludedExplicit: number;
  usedHotMemory: boolean;
}

export interface FrameSample {
  timestampMs: number;
  outputPath: string;
  width?: number;
  height?: number;
  dryRun: boolean;
}

export interface ProbeInspectOptions {
  /** Number of keyframes to sample (clamped to 1..3). Default 3. */
  frameCount?: number;
  /** Target thumbnail width in pixels. Default 320. */
  thumbnailWidth?: number;
  /** Directory where extracted temporary thumbnails will be placed. */
  outputDir?: string;
  /** Optional explicit timestamps in ms (at most 3). */
  timestampsMs?: number[];
  /** Timeout per binary call in ms. Default 15000. */
  timeoutMs?: number;
}

export interface ProbeInspectionResult {
  assetPath: string;
  relativePath: string;
  kind: MediaKind;
  metadata: ProbeMetadata;
  frames: FrameSample[];
  warnings: string[];
  dryRun: boolean;
  commandLog: string[];
}

export interface FrameProbeAdapter {
  readonly name: string;
  inspectAsset(
    item: IndexedMediaItem,
    options?: ProbeInspectOptions,
  ): Promise<ProbeInspectionResult>;
}

export interface BatchProbeResult {
  probed: ProbeInspectionResult[];
  skippedCount: number;
  maxProbeCap: number;
}
