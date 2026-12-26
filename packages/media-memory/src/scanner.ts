import { createHash } from "node:crypto";
import { lstat, readdir, realpath } from "node:fs/promises";
import { extname, isAbsolute, join, relative, resolve } from "node:path";
import {
  classifyMediaExtension,
  extractPathSemantics,
  normalizeRelativePath,
} from "./semantics.js";
import type {
  DirectorySummary,
  IndexedMediaItem,
  MediaColdIndex,
  ScanOptions,
  ScanResult,
  ScanStats,
} from "./types.js";

const IS_WINDOWS = process.platform === "win32";

function canonicalKey(p: string): string {
  const resolved = resolve(p);
  return IS_WINDOWS ? resolved.toLowerCase() : resolved;
}

/**
 * Checks whether `candidateRealPath` is equal to or strictly contained inside `rootRealPath`.
 */
export function isPathInsideRoot(rootRealPath: string, candidateRealPath: string): boolean {
  const rootNorm = canonicalKey(rootRealPath);
  const targetNorm = canonicalKey(candidateRealPath);
  if (rootNorm === targetNorm) return true;
  const rel = relative(rootNorm, targetNorm);
  return rel !== "" && !rel.startsWith("..") && !isAbsolute(rel);
}

/**
 * Safely resolves a relative media path inside `rootDir`, preventing directory traversal (`..`),
 * null-byte injection, and root escape.
 */
export function resolveSafeLibraryPath(rootDir: string, relativePath: string): string {
  if (relativePath.includes("\0")) {
    throw new Error(`Unsafe media path (null byte): ${relativePath}`);
  }
  const normalized = normalizeRelativePath(relativePath);
  if (normalized === "" || normalized.split("/").some((seg) => seg === "..")) {
    throw new Error(`Unsafe media path (traversal detected): ${relativePath}`);
  }
  const rootResolved = resolve(rootDir);
  const candidateResolved = resolve(rootResolved, normalized);
  if (!isPathInsideRoot(rootResolved, candidateResolved)) {
    throw new Error(`Unsafe media path (escapes library root): ${relativePath}`);
  }
  return candidateResolved;
}

function makeDeterministicAssetId(relativePath: string): string {
  return createHash("sha1").update(relativePath).digest("hex").slice(0, 12);
}

function buildDirectoryMap(items: Record<string, IndexedMediaItem>): Record<string, DirectorySummary> {
  const buckets = new Map<string, { count: number; tagFreq: Map<string, number> }>();

  for (const item of Object.values(items)) {
    const dirKey =
      item.directorySegments.length > 0
        ? item.directorySegments.slice(0, 2).join("/")
        : "(root)";
    let bucket = buckets.get(dirKey);
    if (!bucket) {
      bucket = { count: 0, tagFreq: new Map<string, number>() };
      buckets.set(dirKey, bucket);
    }
    bucket.count += 1;
    for (const tag of item.rawTokens.slice(0, 6)) {
      bucket.tagFreq.set(tag, (bucket.tagFreq.get(tag) ?? 0) + 1);
    }
  }

  const sortedDirs = [...buckets.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  const result: Record<string, DirectorySummary> = {};
  for (const [dir, info] of sortedDirs) {
    const sampleTags = [...info.tagFreq.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, 6)
      .map(([tag]) => tag);
    result[dir] = { count: info.count, sampleTags };
  }
  return result;
}

/**
 * Zero-copy, read-only local media library scanner.
 * - Never copies source media bytes.
 * - Extracts Chinese/English semantic tags from folder hierarchy + file name.
 * - Supports incremental reuse via mtimeMs + sizeBytes.
 * - Guards against symlink cycles and out-of-root directory traversal.
 */
export async function scanMediaLibrary(
  rootDir: string,
  options: ScanOptions = {},
): Promise<ScanResult> {
  const startedAt = performance.now();
  const nowIso = (options.now ? options.now() : new Date()).toISOString();
  const followSymlinks = options.followSymlinks ?? false;
  const ignoreHidden = options.ignoreHidden ?? true;
  const maxDepth = options.maxDepth ?? 16;
  const prevItems = options.previousIndex?.items ?? {};

  const rootRealPath = await realpath(resolve(rootDir));
  const rootStat = await lstat(rootRealPath);
  if (!rootStat.isDirectory()) {
    throw new Error(`Media library root is not a directory: ${rootDir}`);
  }

  const visitedRealDirs = new Set<string>([canonicalKey(rootRealPath)]);
  const nextItems: Record<string, IndexedMediaItem> = {};
  const stats: ScanStats = {
    scannedDirs: 0,
    totalFiles: 0,
    added: 0,
    updated: 0,
    reused: 0,
    removed: 0,
    skippedSymlinks: 0,
    skippedUnsafePaths: 0,
    skippedUnsupported: 0,
    durationMs: 0,
  };

  interface DirFrame {
    absDir: string;
    relDir: string;
    depth: number;
  }

  const stack: DirFrame[] = [{ absDir: rootRealPath, relDir: "", depth: 0 }];

  while (stack.length > 0) {
    const frame = stack.pop()!;
    stats.scannedDirs += 1;

    let entries;
    try {
      entries = await readdir(frame.absDir, { withFileTypes: true });
    } catch {
      continue;
    }

    // Sort deterministically so scans produce stable order across platforms
    entries.sort((a, b) => a.name.localeCompare(b.name));

    const fileCandidates: Array<{ name: string; absPath: string; relPath: string; ext: string; kind: "video" | "image" }> = [];

    for (const entry of entries) {
      const name = entry.name;
      if (ignoreHidden && name.startsWith(".")) {
        continue;
      }
      if (name.includes("\0") || name === "..") {
        stats.skippedUnsafePaths += 1;
        continue;
      }

      const absPath = join(frame.absDir, name);
      const relPath = normalizeRelativePath(frame.relDir ? `${frame.relDir}/${name}` : name);

      if (entry.isSymbolicLink()) {
        let targetReal: string;
        try {
          targetReal = await realpath(absPath);
        } catch {
          stats.skippedSymlinks += 1;
          continue;
        }

        if (!isPathInsideRoot(rootRealPath, targetReal)) {
          stats.skippedUnsafePaths += 1;
          continue;
        }

        if (!followSymlinks) {
          stats.skippedSymlinks += 1;
          continue;
        }

        let targetStat;
        try {
          targetStat = await lstat(targetReal);
        } catch {
          stats.skippedSymlinks += 1;
          continue;
        }

        if (targetStat.isDirectory()) {
          const dirKey = canonicalKey(targetReal);
          if (visitedRealDirs.has(dirKey)) {
            stats.skippedSymlinks += 1;
            continue;
          }
          visitedRealDirs.add(dirKey);
          if (frame.depth < maxDepth) {
            stack.push({ absDir: targetReal, relDir: relPath, depth: frame.depth + 1 });
          }
          continue;
        }

        if (targetStat.isFile()) {
          const ext = extname(name).toLowerCase();
          const kind = classifyMediaExtension(ext);
          if (!kind) {
            stats.skippedUnsupported += 1;
            continue;
          }
          const sizeBytes = targetStat.size;
          const mtimeMs = Math.round(targetStat.mtimeMs);
          const prev = prevItems[relPath];
          if (
            prev &&
            prev.sizeBytes === sizeBytes &&
            Math.abs(prev.mtimeMs - mtimeMs) <= 1 &&
            prev.absolutePath === targetReal
          ) {
            nextItems[relPath] = prev;
            stats.reused += 1;
          } else {
            const semantics = extractPathSemantics(relPath);
            nextItems[relPath] = {
              id: makeDeterministicAssetId(relPath),
              relativePath: relPath,
              absolutePath: targetReal,
              fileName: semantics.fileName,
              ext,
              kind,
              sizeBytes,
              mtimeMs,
              directorySegments: semantics.directorySegments,
              rawTokens: semantics.rawTokens,
              tags: semantics.tags,
              inferredAspectRatio: semantics.inferredAspectRatio,
              indexedAt: nowIso,
            };
            if (prev) stats.updated += 1;
            else stats.added += 1;
          }
          stats.totalFiles += 1;
        }
        continue;
      }

      if (entry.isDirectory()) {
        if (!isPathInsideRoot(rootRealPath, absPath)) {
          stats.skippedUnsafePaths += 1;
          continue;
        }
        const dirKey = canonicalKey(absPath);
        if (visitedRealDirs.has(dirKey)) {
          stats.skippedSymlinks += 1;
          continue;
        }
        visitedRealDirs.add(dirKey);
        if (frame.depth < maxDepth) {
          stack.push({ absDir: absPath, relDir: relPath, depth: frame.depth + 1 });
        }
        continue;
      }

      if (entry.isFile()) {
        const ext = extname(name).toLowerCase();
        const kind = classifyMediaExtension(ext);
        if (!kind) {
          stats.skippedUnsupported += 1;
          continue;
        }
        fileCandidates.push({ name, absPath, relPath, ext, kind });
      }
    }

    // Batch lstat calls per directory for fast incremental scans across thousands of files
    const BATCH_SIZE = 64;
    for (let i = 0; i < fileCandidates.length; i += BATCH_SIZE) {
      const slice = fileCandidates.slice(i, i + BATCH_SIZE);
      const statsBatch = await Promise.all(
        slice.map(async (fc) => {
          try {
            return { fc, stat: await lstat(fc.absPath) };
          } catch {
            return { fc, stat: null };
          }
        }),
      );

      for (const { fc, stat } of statsBatch) {
        if (!stat) {
          stats.skippedUnsafePaths += 1;
          continue;
        }
        const sizeBytes = stat.size;
        const mtimeMs = Math.round(stat.mtimeMs);
        const prev = prevItems[fc.relPath];

        if (
          prev &&
          prev.sizeBytes === sizeBytes &&
          Math.abs(prev.mtimeMs - mtimeMs) <= 1 &&
          prev.absolutePath === fc.absPath
        ) {
          nextItems[fc.relPath] = prev;
          stats.reused += 1;
        } else {
          const semantics = extractPathSemantics(fc.relPath);
          nextItems[fc.relPath] = {
            id: makeDeterministicAssetId(fc.relPath),
            relativePath: fc.relPath,
            absolutePath: fc.absPath,
            fileName: semantics.fileName,
            ext: fc.ext,
            kind: fc.kind,
            sizeBytes,
            mtimeMs,
            directorySegments: semantics.directorySegments,
            rawTokens: semantics.rawTokens,
            tags: semantics.tags,
            inferredAspectRatio: semantics.inferredAspectRatio,
            indexedAt: nowIso,
          };
          if (prev) {
            stats.updated += 1;
          } else {
            stats.added += 1;
          }
        }
        stats.totalFiles += 1;
      }
    }
  }

  for (const prevKey of Object.keys(prevItems)) {
    if (!(prevKey in nextItems)) {
      stats.removed += 1;
    }
  }

  stats.durationMs = Math.max(0, Number((performance.now() - startedAt).toFixed(2)));

  const index: MediaColdIndex = {
    version: 1,
    rootDir: rootRealPath,
    updatedAt: nowIso,
    totalFiles: stats.totalFiles,
    directoryMap: buildDirectoryMap(nextItems),
    items: nextItems,
  };

  return { index, stats };
}
