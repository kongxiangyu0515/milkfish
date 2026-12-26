import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { normalizeRelativePath } from "./semantics.js";
import type {
  AssetMemoryEntry,
  AssetQualityFlags,
  BrollMemoryState,
  DirectorySummary,
  MediaColdIndex,
} from "./types.js";

export const DEFAULT_COLD_INDEX_FILENAME = ".milkfish-media-index.json";
export const DEFAULT_HOT_MEMORY_FILENAME = "BROLL_MEMORY.md";
export const DEFAULT_HOT_MEMORY_MAX_BYTES = 4096;
export const DEFAULT_MAX_RECENT_SHOTS = 12;

export const DEFAULT_AESTHETIC_PREFERENCES: readonly string[] = [
  "所有 B-roll 默认强制静音 (mute: true)，绝不混入主口播人声轨",
  "9:16 竖屏口播优先竖屏素材；横屏素材默认仅用于 split 分屏或 pip 画中画",
  "命中水印、硬字幕、480p 糊片或竖屏裁切丢主体的素材永久拉黑避雷",
];

export interface SerializeMemoryOptions {
  /** Strict UTF-8 byte ceiling for BROLL_MEMORY.md (default 4096 bytes / 4KB). */
  maxBytes?: number;
  /** Optional compact directory overview from the cold index. */
  directoryMap?: Record<string, DirectorySummary>;
}

export function createEmptyBrollMemory(now: Date = new Date()): BrollMemoryState {
  return {
    version: 1,
    updatedAt: now.toISOString(),
    preferences: [...DEFAULT_AESTHETIC_PREFERENCES],
    assets: {},
    recentUsed: [],
  };
}

function sanitizeInline(value: string, maxChars = 64): string {
  const cleaned = value.replace(/[\r\n|`]+/g, " ").replace(/\s+/g, " ").trim();
  if (cleaned.length <= maxChars) return cleaned;
  return `${cleaned.slice(0, Math.max(1, maxChars - 1))}…`;
}

function formatQualityFlags(flags?: AssetQualityFlags): string {
  if (!flags) return "";
  const list: string[] = [];
  if (flags.hasWatermark) list.push("watermark");
  if (flags.hasBurnedText) list.push("burned-text");
  if (flags.resolutionOk === false) list.push("low-res");
  if (flags.verticalCropSafe === false) list.push("bad-vertical-crop");
  if (flags.verticalCropSafe === true) list.push("vertical-crop-safe");
  return list.join(",");
}

function parseQualityFlags(raw: string): AssetQualityFlags | undefined {
  const tokens = raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (tokens.length === 0) return undefined;
  const flags: AssetQualityFlags = {};
  for (const t of tokens) {
    if (t === "watermark") flags.hasWatermark = true;
    if (t === "burned-text") flags.hasBurnedText = true;
    if (t === "low-res") flags.resolutionOk = false;
    if (t === "bad-vertical-crop") flags.verticalCropSafe = false;
    if (t === "vertical-crop-safe") flags.verticalCropSafe = true;
  }
  return flags;
}

function formatBlacklistLine(entry: AssetMemoryEntry): string {
  const parts = [`- \`${entry.relativePath}\``];
  if (entry.blacklistReason) {
    parts.push(`reason: ${sanitizeInline(entry.blacklistReason, 48)}`);
  }
  const flags = formatQualityFlags(entry.qualityFlags);
  if (flags) {
    parts.push(`flags: ${flags}`);
  }
  return parts.join(" | ");
}

function formatAssetLine(entry: AssetMemoryEntry): string {
  const parts = [
    `- \`${entry.relativePath}\``,
    `status: ${entry.status}`,
    `uses: ${entry.useCount}`,
  ];
  if (entry.tags.length > 0) {
    parts.push(`tags: ${entry.tags.slice(0, 5).map((t) => sanitizeInline(t, 16)).join(",")}`);
  }
  if (entry.lastUsedAt) {
    parts.push(`last: ${entry.lastUsedAt.slice(0, 10)}`);
  }
  if (entry.preferredInMs !== undefined || entry.preferredOutMs !== undefined) {
    parts.push(`trim: ${entry.preferredInMs ?? 0}-${entry.preferredOutMs ?? ""}`);
  }
  if (entry.notes) {
    parts.push(`note: ${sanitizeInline(entry.notes, 36)}`);
  }
  return parts.join(" | ");
}

function formatRecentLine(entry: { relativePath: string; usedAt: string; query?: string }): string {
  const parts = [`- \`${entry.relativePath}\``, `at: ${entry.usedAt}`];
  if (entry.query) {
    parts.push(`query: ${sanitizeInline(entry.query, 32)}`);
  }
  return parts.join(" | ");
}

function truncateUtf8ToBytes(text: string, maxBytes: number): string {
  if (Buffer.byteLength(text, "utf8") <= maxBytes) return text;
  if (maxBytes <= 0) return "";
  let low = 0;
  let high = text.length;
  while (low < high) {
    const mid = Math.ceil((low + high) / 2);
    if (Buffer.byteLength(text.slice(0, mid), "utf8") <= maxBytes) {
      low = mid;
    } else {
      high = mid - 1;
    }
  }
  return text.slice(0, low);
}

/**
 * Serializes hot memory into a compact, human- & agent-readable Markdown file (`BROLL_MEMORY.md`),
 * strictly bounded by `maxBytes` (default 4096 bytes / 4KB).
 */
export function serializeBrollMemory(
  state: BrollMemoryState,
  options: SerializeMemoryOptions = {},
): string {
  const maxBytes = Math.max(256, options.maxBytes ?? DEFAULT_HOT_MEMORY_MAX_BYTES);

  const allEntries = Object.values(state.assets);
  const blacklisted = allEntries
    .filter((e) => e.status === "blacklisted")
    .sort((a, b) => a.relativePath.localeCompare(b.relativePath));

  const activeAssets = allEntries
    .filter((e) => e.status !== "blacklisted")
    .sort((a, b) => {
      const aApproved = a.status === "approved" ? 1 : 0;
      const bApproved = b.status === "approved" ? 1 : 0;
      if (bApproved !== aApproved) return bApproved - aApproved;
      if (b.useCount !== a.useCount) return b.useCount - a.useCount;
      const aLast = a.lastUsedAt ?? "";
      const bLast = b.lastUsedAt ?? "";
      if (bLast !== aLast) return bLast.localeCompare(aLast);
      return a.relativePath.localeCompare(b.relativePath);
    });

  const prefLines = state.preferences.map((p) => `- ${sanitizeInline(p, 96)}`);
  const blacklistLines = blacklisted.map(formatBlacklistLine);
  const assetLines = activeAssets.map(formatAssetLine);
  const recentLines = state.recentUsed.slice(0, DEFAULT_MAX_RECENT_SHOTS).map(formatRecentLine);
  const dirLines = options.directoryMap
    ? Object.entries(options.directoryMap)
        .slice(0, 12)
        .map(([dir, info]) => `- \`${dir}\` (${info.count}) | tags: ${info.sampleTags.slice(0, 4).join(",")}`)
    : [];

  const renderDoc = (
    pCount: number,
    bCount: number,
    aCount: number,
    rCount: number,
    dCount: number,
  ): string => {
    const sections: string[] = [];
    sections.push(
      `# BROLL_MEMORY\n<!-- updated: ${state.updatedAt} | total: ${allEntries.length} | blacklisted: ${blacklisted.length} | budget: ${maxBytes}B -->`,
    );

    if (pCount > 0) {
      sections.push(`## Preferences\n${prefLines.slice(0, pCount).join("\n")}`);
    }

    if (bCount > 0) {
      const hidden = blacklistLines.length - bCount;
      const suffix = hidden > 0 ? `\n- _(+${hidden} more blacklisted in cold index)_` : "";
      sections.push(`## Blacklist\n${blacklistLines.slice(0, bCount).join("\n")}${suffix}`);
    }

    if (aCount > 0) {
      const hidden = assetLines.length - aCount;
      const suffix = hidden > 0 ? `\n- _(+${hidden} more assets in cold index)_` : "";
      sections.push(`## Verified & Frequent Assets\n${assetLines.slice(0, aCount).join("\n")}${suffix}`);
    }

    if (rCount > 0) {
      sections.push(`## Recent Shots\n${recentLines.slice(0, rCount).join("\n")}`);
    }

    if (dCount > 0) {
      sections.push(`## Directory Map\n${dirLines.slice(0, dCount).join("\n")}`);
    }

    return `${sections.join("\n\n")}\n`;
  };

  let pCount = prefLines.length;
  let bCount = blacklistLines.length;
  let aCount = assetLines.length;
  let rCount = recentLines.length;
  let dCount = dirLines.length;

  let doc = renderDoc(pCount, bCount, aCount, rCount, dCount);
  const fits = (text: string) => Buffer.byteLength(text, "utf8") <= maxBytes;

  // Deterministic priority trimming: Directory Map -> Recent Shots -> Frequent Assets -> Preferences -> Blacklist
  while (!fits(doc) && dCount > 0) {
    dCount -= 1;
    doc = renderDoc(pCount, bCount, aCount, rCount, dCount);
  }
  while (!fits(doc) && rCount > 0) {
    rCount -= 1;
    doc = renderDoc(pCount, bCount, aCount, rCount, dCount);
  }
  while (!fits(doc) && aCount > 0) {
    aCount -= 1;
    doc = renderDoc(pCount, bCount, aCount, rCount, dCount);
  }
  while (!fits(doc) && pCount > 1) {
    pCount -= 1;
    doc = renderDoc(pCount, bCount, aCount, rCount, dCount);
  }
  while (!fits(doc) && bCount > 0) {
    bCount -= 1;
    doc = renderDoc(pCount, bCount, aCount, rCount, dCount);
  }
  while (!fits(doc) && pCount > 0) {
    pCount -= 1;
    doc = renderDoc(pCount, bCount, aCount, rCount, dCount);
  }

  if (!fits(doc)) {
    doc = truncateUtf8ToBytes(doc, maxBytes);
  }
  return doc;
}

/**
 * Parses a `BROLL_MEMORY.md` document back into structured `BrollMemoryState`.
 */
export function parseBrollMemory(markdown: string): BrollMemoryState {
  const state: BrollMemoryState = {
    version: 1,
    updatedAt: new Date(0).toISOString(),
    preferences: [],
    assets: {},
    recentUsed: [],
  };

  const updatedMatch = markdown.match(/<!--\s*updated:\s*([^|\s>]+)/);
  if (updatedMatch?.[1]) {
    state.updatedAt = updatedMatch[1].trim();
  }

  let currentSection: "none" | "preferences" | "blacklist" | "assets" | "recent" | "dirs" = "none";

  for (const rawLine of markdown.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;

    if (line.startsWith("## ")) {
      const heading = line.slice(3).trim().toLowerCase();
      if (heading.includes("preference")) currentSection = "preferences";
      else if (heading.includes("blacklist")) currentSection = "blacklist";
      else if (heading.includes("verified") || heading.includes("asset")) currentSection = "assets";
      else if (heading.includes("recent")) currentSection = "recent";
      else if (heading.includes("directory")) currentSection = "dirs";
      else currentSection = "none";
      continue;
    }

    if (!line.startsWith("- ")) continue;
    const body = line.slice(2).trim();
    if (body.startsWith("_(+")) continue; // Overflow notice

    if (currentSection === "preferences") {
      state.preferences.push(body);
      continue;
    }

    const pathMatch = body.match(/^`([^`]+)`(?:\s*\|\s*(.*))?$/);
    if (!pathMatch?.[1]) continue;
    const relPath = normalizeRelativePath(pathMatch[1]);
    const rest = pathMatch[2] ?? "";
    const fields = new Map<string, string>();
    for (const part of rest.split("|")) {
      const idx = part.indexOf(":");
      if (idx > 0) {
        const key = part.slice(0, idx).trim().toLowerCase();
        const val = part.slice(idx + 1).trim();
        fields.set(key, val);
      }
    }

    if (currentSection === "blacklist") {
      state.assets[relPath] = {
        relativePath: relPath,
        status: "blacklisted",
        useCount: 0,
        tags: [],
        blacklistReason: fields.get("reason") ?? "blacklisted",
        qualityFlags: fields.has("flags") ? parseQualityFlags(fields.get("flags")!) : undefined,
      };
    } else if (currentSection === "assets") {
      const rawStatus = fields.get("status");
      const status =
        rawStatus === "approved" || rawStatus === "blacklisted" || rawStatus === "pending"
          ? rawStatus
          : "pending";
      const useCount = Number.parseInt(fields.get("uses") ?? "0", 10);
      const tags = (fields.get("tags") ?? "")
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean);

      let preferredInMs: number | undefined;
      let preferredOutMs: number | undefined;
      const trim = fields.get("trim");
      if (trim) {
        const [inStr, outStr] = trim.split("-");
        if (inStr) {
          const n = Number.parseInt(inStr, 10);
          if (Number.isFinite(n)) preferredInMs = n;
        }
        if (outStr) {
          const n = Number.parseInt(outStr, 10);
          if (Number.isFinite(n)) preferredOutMs = n;
        }
      }

      state.assets[relPath] = {
        relativePath: relPath,
        status,
        useCount: Number.isFinite(useCount) ? useCount : 0,
        tags,
        lastUsedAt: fields.get("last"),
        preferredInMs,
        preferredOutMs,
        notes: fields.get("note"),
      };
    } else if (currentSection === "recent") {
      state.recentUsed.push({
        relativePath: relPath,
        usedAt: fields.get("at") ?? state.updatedAt,
        query: fields.get("query"),
      });
    }
  }

  return state;
}

async function atomicWriteUtf8(filePath: string, content: string): Promise<void> {
  await mkdir(dirname(filePath), { recursive: true });
  const tmpPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  await writeFile(tmpPath, content, "utf8");
  await rename(tmpPath, filePath);
}

export async function saveColdIndex(filePath: string, index: MediaColdIndex): Promise<void> {
  await atomicWriteUtf8(filePath, `${JSON.stringify(index, null, 2)}\n`);
}

export async function loadColdIndex(filePath: string): Promise<MediaColdIndex | null> {
  try {
    const raw = await readFile(filePath, "utf8");
    const parsed = JSON.parse(raw) as MediaColdIndex;
    if (parsed && parsed.version === 1 && typeof parsed.items === "object") {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export async function saveBrollMemory(
  filePath: string,
  state: BrollMemoryState,
  options: SerializeMemoryOptions = {},
): Promise<{ markdown: string; bytes: number }> {
  const markdown = serializeBrollMemory(state, options);
  await atomicWriteUtf8(filePath, markdown);
  return { markdown, bytes: Buffer.byteLength(markdown, "utf8") };
}

export async function loadBrollMemory(filePath: string): Promise<BrollMemoryState> {
  try {
    const raw = await readFile(filePath, "utf8");
    return parseBrollMemory(raw);
  } catch {
    return createEmptyBrollMemory();
  }
}

/**
 * Stateful manager for `BROLL_MEMORY.md` tracking usage counts, approvals, blacklist rules,
 * aesthetic preferences, and recent anti-repeat history.
 */
export class BrollMemoryStore {
  private state: BrollMemoryState;
  private readonly maxBytes: number;
  private readonly now: () => Date;

  constructor(
    initialState?: BrollMemoryState,
    options: { maxBytes?: number; now?: () => Date } = {},
  ) {
    this.state = initialState ?? createEmptyBrollMemory(options.now ? options.now() : new Date());
    this.maxBytes = options.maxBytes ?? DEFAULT_HOT_MEMORY_MAX_BYTES;
    this.now = options.now ?? (() => new Date());
  }

  getState(): BrollMemoryState {
    return this.state;
  }

  addPreference(rule: string): void {
    const cleaned = rule.trim();
    if (!cleaned) return;
    if (!this.state.preferences.includes(cleaned)) {
      this.state.preferences.push(cleaned);
      this.touch();
    }
  }

  recordUsage(
    relativePath: string,
    opts: { query?: string; tags?: string[]; label?: string; usedAt?: string } = {},
  ): AssetMemoryEntry {
    const key = normalizeRelativePath(relativePath);
    const usedAt = opts.usedAt ?? this.now().toISOString();
    const existing = this.state.assets[key];
    const mergedTags = [...new Set([...(existing?.tags ?? []), ...(opts.tags ?? [])])];

    const entry: AssetMemoryEntry = {
      relativePath: key,
      label: opts.label ?? existing?.label,
      status: existing?.status ?? "pending",
      useCount: (existing?.useCount ?? 0) + 1,
      tags: mergedTags,
      lastUsedAt: usedAt,
      approvedAt: existing?.approvedAt,
      blacklistReason: existing?.blacklistReason,
      qualityFlags: existing?.qualityFlags,
      preferredInMs: existing?.preferredInMs,
      preferredOutMs: existing?.preferredOutMs,
      notes: existing?.notes,
    };

    this.state.assets[key] = entry;
    this.state.recentUsed = [
      { relativePath: key, usedAt, query: opts.query },
      ...this.state.recentUsed.filter((r) => r.relativePath !== key),
    ].slice(0, DEFAULT_MAX_RECENT_SHOTS);
    this.touch();
    return entry;
  }

  approveAsset(
    relativePath: string,
    opts: {
      tags?: string[];
      notes?: string;
      label?: string;
      preferredInMs?: number;
      preferredOutMs?: number;
      qualityFlags?: AssetQualityFlags;
    } = {},
  ): AssetMemoryEntry {
    const key = normalizeRelativePath(relativePath);
    const nowIso = this.now().toISOString();
    const existing = this.state.assets[key];
    const mergedTags = [...new Set([...(existing?.tags ?? []), ...(opts.tags ?? [])])];

    const entry: AssetMemoryEntry = {
      relativePath: key,
      label: opts.label ?? existing?.label,
      status: "approved",
      useCount: existing?.useCount ?? 0,
      tags: mergedTags,
      lastUsedAt: existing?.lastUsedAt,
      approvedAt: nowIso,
      blacklistReason: undefined,
      qualityFlags: { ...existing?.qualityFlags, ...opts.qualityFlags },
      preferredInMs: opts.preferredInMs ?? existing?.preferredInMs,
      preferredOutMs: opts.preferredOutMs ?? existing?.preferredOutMs,
      notes: opts.notes ?? existing?.notes,
    };

    this.state.assets[key] = entry;
    this.touch();
    return entry;
  }

  blacklistAsset(
    relativePath: string,
    reason: string,
    qualityFlags?: AssetQualityFlags,
  ): AssetMemoryEntry {
    const key = normalizeRelativePath(relativePath);
    const existing = this.state.assets[key];
    const entry: AssetMemoryEntry = {
      relativePath: key,
      label: existing?.label,
      status: "blacklisted",
      useCount: existing?.useCount ?? 0,
      tags: existing?.tags ?? [],
      lastUsedAt: existing?.lastUsedAt,
      approvedAt: undefined,
      blacklistReason: reason.trim() || "blacklisted",
      qualityFlags: { ...existing?.qualityFlags, ...qualityFlags },
      notes: existing?.notes,
    };

    this.state.assets[key] = entry;
    this.touch();
    return entry;
  }

  unblacklistAsset(relativePath: string): void {
    const key = normalizeRelativePath(relativePath);
    const existing = this.state.assets[key];
    if (existing && existing.status === "blacklisted") {
      existing.status = "pending";
      existing.blacklistReason = undefined;
      this.touch();
    }
  }

  isBlacklisted(relativePath: string): boolean {
    const key = normalizeRelativePath(relativePath);
    return this.state.assets[key]?.status === "blacklisted";
  }

  getAsset(relativePath: string): AssetMemoryEntry | undefined {
    return this.state.assets[normalizeRelativePath(relativePath)];
  }

  serialize(directoryMap?: Record<string, DirectorySummary>): string {
    return serializeBrollMemory(this.state, { maxBytes: this.maxBytes, directoryMap });
  }

  async saveToFile(
    filePath: string,
    directoryMap?: Record<string, DirectorySummary>,
  ): Promise<{ markdown: string; bytes: number }> {
    return saveBrollMemory(filePath, this.state, { maxBytes: this.maxBytes, directoryMap });
  }

  static async loadFromFile(
    filePath: string,
    options: { maxBytes?: number; now?: () => Date } = {},
  ): Promise<BrollMemoryStore> {
    const state = await loadBrollMemory(filePath);
    return new BrollMemoryStore(state, options);
  }

  private touch(): void {
    this.state.updatedAt = this.now().toISOString();
  }
}
