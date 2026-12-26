import { join } from "node:path";
import { matchMediaSlot, type MatchOptions } from "./matcher.js";
import {
  BrollMemoryStore,
  DEFAULT_COLD_INDEX_FILENAME,
  DEFAULT_HOT_MEMORY_FILENAME,
  DEFAULT_HOT_MEMORY_MAX_BYTES,
  loadColdIndex,
  saveColdIndex,
} from "./memory.js";
import {
  DryRunProbe,
  probeTopCandidates,
  type ProbeTopCandidatesOptions,
} from "./probe.js";
import { scanMediaLibrary } from "./scanner.js";
import type {
  AssetQualityFlags,
  BatchProbeResult,
  FrameProbeAdapter,
  MatchResult,
  MediaColdIndex,
  MediaSlotQuery,
  ScanOptions,
  ScanResult,
} from "./types.js";

export * from "./types.js";
export * from "./semantics.js";
export * from "./scanner.js";
export * from "./memory.js";
export * from "./matcher.js";
export * from "./probe.js";

export interface MediaMemoryLibraryOptions {
  /** Root directory of the local media library (read-only, zero-copy). */
  rootDir: string;
  /** Optional directory where `.milkfish-media-index.json` and `BROLL_MEMORY.md` are stored (defaults to `rootDir`). */
  stateDir?: string;
  /** Strict byte budget for `BROLL_MEMORY.md` (default 4096 bytes). */
  hotMemoryMaxBytes?: number;
  /** Default probe adapter (defaults to `DryRunProbe`). */
  probeAdapter?: FrameProbeAdapter;
}

/**
 * Convenience facade uniting zero-copy scanning, cold index caching, 4KB `BROLL_MEMORY.md`,
 * semantic slot matching, and bounded Top-K on-demand frame probing.
 */
export class MediaMemoryLibrary {
  readonly rootDir: string;
  readonly stateDir: string;
  readonly coldIndexPath: string;
  readonly hotMemoryPath: string;
  readonly probeAdapter: FrameProbeAdapter;
  readonly memory: BrollMemoryStore;
  private index: MediaColdIndex | null = null;

  constructor(options: MediaMemoryLibraryOptions) {
    this.rootDir = options.rootDir;
    this.stateDir = options.stateDir ?? options.rootDir;
    this.coldIndexPath = join(this.stateDir, DEFAULT_COLD_INDEX_FILENAME);
    this.hotMemoryPath = join(this.stateDir, DEFAULT_HOT_MEMORY_FILENAME);
    this.probeAdapter = options.probeAdapter ?? new DryRunProbe();
    this.memory = new BrollMemoryStore(undefined, {
      maxBytes: options.hotMemoryMaxBytes ?? DEFAULT_HOT_MEMORY_MAX_BYTES,
    });
  }

  getIndex(): MediaColdIndex | null {
    return this.index;
  }

  async loadState(): Promise<void> {
    this.index = await loadColdIndex(this.coldIndexPath);
    const loadedStore = await BrollMemoryStore.loadFromFile(this.hotMemoryPath);
    Object.assign(this.memory.getState(), loadedStore.getState());
  }

  async scan(options: ScanOptions = {}): Promise<ScanResult> {
    const previousIndex = options.previousIndex ?? this.index ?? (await loadColdIndex(this.coldIndexPath)) ?? undefined;
    const result = await scanMediaLibrary(this.rootDir, {
      ...options,
      previousIndex,
    });
    this.index = result.index;
    await saveColdIndex(this.coldIndexPath, result.index);
    return result;
  }

  match(slot: MediaSlotQuery, options?: MatchOptions): MatchResult {
    if (!this.index) {
      throw new Error("Media index not loaded. Call scan() or loadState() before match().");
    }
    return matchMediaSlot(slot, this.index, this.memory.getState(), options);
  }

  async matchAndProbe(
    slot: MediaSlotQuery,
    probeOptions: ProbeTopCandidatesOptions = {},
  ): Promise<{ match: MatchResult; probe: BatchProbeResult }> {
    const match = this.match(slot);
    const probe = await probeTopCandidates(match.candidates, {
      adapter: this.probeAdapter,
      ...probeOptions,
    });
    if (this.index && probe.probed.length > 0) {
      await saveColdIndex(this.coldIndexPath, this.index);
    }
    return { match, probe };
  }

  async approve(
    relativePath: string,
    opts?: { tags?: string[]; notes?: string; preferredInMs?: number; preferredOutMs?: number; qualityFlags?: AssetQualityFlags },
  ): Promise<void> {
    this.memory.approveAsset(relativePath, opts);
    await this.saveMemory();
  }

  async blacklist(
    relativePath: string,
    reason: string,
    qualityFlags?: AssetQualityFlags,
  ): Promise<void> {
    this.memory.blacklistAsset(relativePath, reason, qualityFlags);
    await this.saveMemory();
  }

  async recordUsage(
    relativePath: string,
    opts?: { query?: string; tags?: string[] },
  ): Promise<void> {
    this.memory.recordUsage(relativePath, opts);
    await this.saveMemory();
  }

  async saveMemory(): Promise<{ markdown: string; bytes: number }> {
    return this.memory.saveToFile(this.hotMemoryPath, this.index?.directoryMap);
  }
}
