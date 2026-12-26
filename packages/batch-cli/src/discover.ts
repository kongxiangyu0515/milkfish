import { readdir, realpath, stat } from "node:fs/promises";
import { basename, extname, join, relative, resolve } from "node:path";
import {
  SecurityPathError,
  isPathInside,
  sanitizeUserPath,
  sha256Text,
  toPosixPath,
} from "./security.js";
import type {
  BatchDomain,
  DiscoverOptions,
  DiscoverResult,
  DiscoveredBatchJob,
  RejectedDiscoveryEntry,
  ScriptFileKind,
} from "./types.js";

const VIDEO_EXTENSIONS = new Set([".mp4", ".mov"]);
const SCRIPT_PRIORITY: Record<string, { kind: ScriptFileKind; rank: number }> = {
  ".srt": { kind: "srt", rank: 0 },
  ".vtt": { kind: "vtt", rank: 1 },
  ".txt": { kind: "txt", rank: 2 },
  ".md": { kind: "md", rank: 3 },
};

const IGNORED_DIRS = new Set([
  ".git",
  "node_modules",
  ".next",
  ".milkfish-edits",
]);

const IGNORED_FILES = new Set([
  "batch-checkpoint.json",
  "batch-summary.json",
  "batch-summary.md",
  ".milkfish-media-index.json",
  "broll_memory.md",
]);

interface ScannedFile {
  absPath: string;
  relativePath: string;
  relativeDir: string;
  fileName: string;
  stem: string;
  ext: string;
}

function normalizeCompare(p: string): string {
  return process.platform === "win32" ? resolve(p).toLowerCase() : resolve(p);
}

/**
 * Normalizes a filename stem to match nearby creator naming variants such as:
 * `01-港险避坑_原片.mp4` <-> `01_港险避坑_字幕.srt`
 * `ep02-ai-agent.mp4` <-> `ep02-ai-agent.zh.srt`
 */
function normalizeStemForPairing(stem: string): string {
  let s = stem.trim().toLowerCase();
  // Strip common trailing language codes like `.zh`, `.zh-cn`, `.en`
  s = s.replace(/\.(?:zh(?:-[a-z]+)?|en(?:-[a-z]+)?|chs|cht)$/i, "");
  // Strip common creator role/version suffixes iteratively
  const suffixRe =
    /(?:[-_.\s]+|^)(?:raw|orig|original|source|src|cut|trimmed|final|export|video|clip|script|transcript|sub|subs|subtitle|subtitles|caption|captions|srt|txt|v\d+|原片|素材|口播|文稿|逐字稿|脚本|字幕|成片|终版|精剪|粗剪)$/i;
  for (let i = 0; i < 3; i++) {
    const next = s.replace(suffixRe, "");
    if (next === s || !next.trim()) break;
    s = next;
  }
  // Remove separators and common decorative brackets
  return s.replace(/[\s_\-.()（）【】[\]]+/g, "");
}

function inferDomainHint(relativeKey: string): BatchDomain | undefined {
  const lower = relativeKey.toLowerCase();
  if (/(?:finance|insurance|irr|港险|分红|保单|储蓄险|年金|重疾|理财|收益|养老金|保险)/.test(lower)) {
    return "finance-insurance";
  }
  if (/(?:ai|llm|gpt|claude|gemini|deepseek|agent|mcp|benchmark|测评|大模型|模型|算力|提示词|编程)/.test(lower)) {
    return "ai-creator";
  }
  if (/(?:knowledge|history|book|business|科普|知识|商业|解读|书评|逻辑)/.test(lower)) {
    return "general-knowledge";
  }
  return undefined;
}

function buildSafeJobId(relativeKey: string, usedIds: Set<string>): string {
  const baseSlug = relativeKey
    .replace(/[<>:"/\\|?*\x00-\x1f]+/g, "-")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 64) || "job";

  if (!usedIds.has(baseSlug)) {
    usedIds.add(baseSlug);
    return baseSlug;
  }
  const suffix = sha256Text(relativeKey).slice(0, 8);
  const candidate = `${baseSlug.slice(0, 55)}-${suffix}`;
  usedIds.add(candidate);
  return candidate;
}

function pickBestScript(scripts: ScannedFile[]): { primary: ScannedFile; alternates: ScannedFile[] } {
  const sorted = [...scripts].sort((a, b) => {
    const rankDiff = (SCRIPT_PRIORITY[a.ext]?.rank ?? 99) - (SCRIPT_PRIORITY[b.ext]?.rank ?? 99);
    if (rankDiff !== 0) return rankDiff;
    return a.relativePath.localeCompare(b.relativePath);
  });
  return { primary: sorted[0]!, alternates: sorted.slice(1) };
}

function isCleanPrefixMatch(a: string, b: string): boolean {
  const lowerA = a.toLowerCase();
  const lowerB = b.toLowerCase();
  if (lowerA === lowerB) return true;
  const shorter = lowerA.length <= lowerB.length ? lowerA : lowerB;
  const longer = lowerA.length <= lowerB.length ? lowerB : lowerA;
  if (shorter.length < 3 || !longer.startsWith(shorter)) return false;
  const nextChar = longer[shorter.length] ?? "";
  return /^[-_.\s(（【[]$/.test(nextChar);
}

/**
 * Scans a read-only input directory and pairs `.mp4`/`.mov` videos with `.srt`/`.vtt`/`.txt`/`.md` scripts.
 * Enforces strict path containment, rejects symlink escapes and directory loops, and cleans Windows quotes.
 */
export async function discoverBatchJobs(
  rawInputDir: string,
  options: DiscoverOptions = {},
): Promise<DiscoverResult> {
  const recursive = options.recursive ?? true;
  const maxDepth = Math.max(0, Math.min(32, Math.floor(options.maxDepth ?? 8)));
  const strictSymlinks = options.strictSymlinks ?? false;

  const cleanedInputDir = sanitizeUserPath(rawInputDir);
  const resolvedInputDir = resolve(cleanedInputDir);

  if (options.allowedRoot) {
    const allowedReal = await realpath(resolve(sanitizeUserPath(options.allowedRoot)));
    if (!isPathInside(allowedReal, resolvedInputDir)) {
      throw new SecurityPathError(
        "path-traversal",
        `输入目录越界：${resolvedInputDir} 不在允许根目录 ${allowedReal} 之内。`,
      );
    }
  }

  let rootRealPath: string;
  try {
    rootRealPath = await realpath(resolvedInputDir);
  } catch {
    throw new SecurityPathError("missing-input-dir", `输入目录不存在或无法访问：${resolvedInputDir}`);
  }

  if (options.allowedRoot) {
    const allowedReal = await realpath(resolve(sanitizeUserPath(options.allowedRoot)));
    if (!isPathInside(allowedReal, rootRealPath)) {
      throw new SecurityPathError(
        "path-traversal",
        `输入目录真实路径越界：${rootRealPath} 不在允许根目录 ${allowedReal} 之内。`,
      );
    }
  }

  const rootStats = await stat(rootRealPath);
  if (!rootStats.isDirectory()) {
    throw new SecurityPathError("not-a-directory", `输入路径不是文件夹：${rootRealPath}`);
  }

  const rejected: RejectedDiscoveryEntry[] = [];
  const warnings: string[] = [];
  const scannedVideos: ScannedFile[] = [];
  const scannedScripts: ScannedFile[] = [];
  const visitedRealDirs = new Set<string>([normalizeCompare(rootRealPath)]);

  const recordRejection = (entry: RejectedDiscoveryEntry) => {
    rejected.push(entry);
    warnings.push(`已拒绝不安全路径 ${entry.relativePath}（${entry.reason}）：${entry.detail}`);
    if (strictSymlinks) {
      throw new SecurityPathError(entry.reason, `${entry.relativePath}: ${entry.detail}`);
    }
  };

  async function walk(currentDir: string, depth: number): Promise<void> {
    const dirents = await readdir(currentDir, { withFileTypes: true });
    dirents.sort((a, b) => a.name.localeCompare(b.name));

    for (const dirent of dirents) {
      const name = dirent.name;
      const lowerName = name.toLowerCase();
      const absPath = join(currentDir, name);
      const relPath = toPosixPath(relative(rootRealPath, absPath));

      if (dirent.isDirectory() && (IGNORED_DIRS.has(lowerName) || lowerName.startsWith(".milkfish-"))) {
        continue;
      }
      if (!dirent.isDirectory() && IGNORED_FILES.has(lowerName)) {
        continue;
      }

      if (dirent.isSymbolicLink()) {
        let targetReal: string;
        try {
          targetReal = await realpath(absPath);
        } catch (error) {
          const code = (error as NodeJS.ErrnoException)?.code;
          recordRejection({
            relativePath: relPath,
            reason: code === "ELOOP" ? "symlink-loop" : "broken-symlink",
            detail: code === "ELOOP" ? "检测到符号链接循环引用。" : "符号链接目标不存在或无法解析。",
          });
          continue;
        }

        if (!isPathInside(rootRealPath, targetReal)) {
          recordRejection({
            relativePath: relPath,
            reason: "symlink-escape",
            detail: `符号链接指向输入目录之外的目标（${targetReal}），已强制拦截。`,
          });
          continue;
        }

        const targetStat = await stat(targetReal);
        if (targetStat.isDirectory()) {
          const normDir = normalizeCompare(targetReal);
          if (visitedRealDirs.has(normDir)) {
            recordRejection({
              relativePath: relPath,
              reason: "symlink-loop",
              detail: "目录符号链接指向已遍历目录，已阻止死循环。",
            });
            continue;
          }
          if (recursive && depth < maxDepth) {
            visitedRealDirs.add(normDir);
            await walk(targetReal, depth + 1);
          }
          continue;
        }

        if (targetStat.isFile()) {
          classifyFile(targetReal, relPath, name);
        }
        continue;
      }

      if (dirent.isDirectory()) {
        if (recursive && depth < maxDepth) {
          const realSubdir = await realpath(absPath);
          if (!isPathInside(rootRealPath, realSubdir)) {
            recordRejection({
              relativePath: relPath,
              reason: "path-traversal",
              detail: "子目录真实路径越出输入根目录。",
            });
            continue;
          }
          const normDir = normalizeCompare(realSubdir);
          if (visitedRealDirs.has(normDir)) {
            recordRejection({
              relativePath: relPath,
              reason: "symlink-loop",
              detail: "子目录指向已访问目录，已阻止循环。",
            });
            continue;
          }
          visitedRealDirs.add(normDir);
          await walk(realSubdir, depth + 1);
        }
        continue;
      }

      if (dirent.isFile()) {
        classifyFile(absPath, relPath, name);
      }
    }
  }

  function classifyFile(absPath: string, relPath: string, fileName: string) {
    const ext = extname(fileName).toLowerCase();
    const stem = basename(fileName, extname(fileName));
    const slashIdx = relPath.lastIndexOf("/");
    const normalizedRelDir = slashIdx >= 0 ? relPath.slice(0, slashIdx) : "";
    const item: ScannedFile = {
      absPath,
      relativePath: relPath,
      relativeDir: normalizedRelDir,
      fileName,
      stem,
      ext,
    };

    if (VIDEO_EXTENSIONS.has(ext)) {
      scannedVideos.push(item);
    } else if (Object.hasOwn(SCRIPT_PRIORITY, ext)) {
      scannedScripts.push(item);
    }
  }

  await walk(rootRealPath, 0);

  // Group files by relative directory so identically named files in different subfolders stay isolated.
  const dirs = new Set<string>([
    ...scannedVideos.map((f) => f.relativeDir),
    ...scannedScripts.map((f) => f.relativeDir),
  ]);

  const rawJobs: Array<Omit<DiscoveredBatchJob, "jobId">> = [];

  for (const relDir of [...dirs].sort()) {
    const videos = scannedVideos.filter((v) => v.relativeDir === relDir);
    const scripts = scannedScripts.filter((s) => s.relativeDir === relDir);

    const matchedScripts = new Set<string>();
    const videoMatches = new Map<string, { scripts: ScannedFile[]; matchType: "exact" | "normalized" | "prefix" }>();

    // Pass 1: Exact case-insensitive stem match
    for (const video of videos) {
      const exact = scripts.filter(
        (s) => !matchedScripts.has(s.relativePath) && s.stem.toLowerCase() === video.stem.toLowerCase(),
      );
      if (exact.length > 0) {
        videoMatches.set(video.relativePath, { scripts: exact, matchType: "exact" });
        for (const s of exact) matchedScripts.add(s.relativePath);
      }
    }

    // Pass 2: Normalized stem match (handles _原片/_字幕/_script/_v1/spaces/hyphens)
    for (const video of videos) {
      if (videoMatches.has(video.relativePath)) continue;
      const normVideo = normalizeStemForPairing(video.stem);
      if (!normVideo) continue;
      const near = scripts.filter(
        (s) => !matchedScripts.has(s.relativePath) && normalizeStemForPairing(s.stem) === normVideo,
      );
      if (near.length > 0) {
        videoMatches.set(video.relativePath, { scripts: near, matchType: "normalized" });
        for (const s of near) matchedScripts.add(s.relativePath);
      }
    }

    // Pass 3: Clean prefix match (only when 1-to-1 unambiguous among remaining videos)
    const remainingVideos = videos.filter((v) => !videoMatches.has(v.relativePath));
    for (const video of remainingVideos) {
      const candidates = scripts.filter(
        (s) => !matchedScripts.has(s.relativePath) && isCleanPrefixMatch(video.stem, s.stem),
      );
      if (candidates.length === 0) continue;
      // Ensure no other unmatched video claims the same candidate script
      const unambiguous = candidates.filter(
        (s) =>
          remainingVideos.filter((other) => other !== video && isCleanPrefixMatch(other.stem, s.stem)).length === 0,
      );
      if (unambiguous.length > 0) {
        videoMatches.set(video.relativePath, { scripts: unambiguous, matchType: "prefix" });
        for (const s of unambiguous) matchedScripts.add(s.relativePath);
      }
    }

    // Emit paired & video-only jobs
    for (const video of videos) {
      const matched = videoMatches.get(video.relativePath);
      const relKey = relDir ? `${relDir}/${video.stem}` : video.stem;
      if (matched && matched.scripts.length > 0) {
        const { primary, alternates } = pickBestScript(matched.scripts);
        rawJobs.push({
          title: video.stem,
          relativeKey: relKey,
          relativeDir: relDir,
          mode: "paired",
          needsTranscript: false,
          videoPath: video.absPath,
          videoRelativePath: video.relativePath,
          scriptPath: primary.absPath,
          scriptRelativePath: primary.relativePath,
          scriptKind: SCRIPT_PRIORITY[primary.ext]!.kind,
          alternateScriptPaths: alternates.map((a) => a.absPath),
          matchType: matched.matchType,
          suggestedDomain: inferDomainHint(relKey),
        });
      } else {
        rawJobs.push({
          title: video.stem,
          relativeKey: relKey,
          relativeDir: relDir,
          mode: "video-only",
          needsTranscript: true,
          videoPath: video.absPath,
          videoRelativePath: video.relativePath,
          alternateScriptPaths: [],
          matchType: "single-source",
          suggestedDomain: inferDomainHint(relKey),
        });
      }
    }

    // Group remaining unmatched scripts by normalized stem (e.g. `foo.srt` + `foo.txt` with no video)
    const remainingScripts = scripts.filter((s) => !matchedScripts.has(s.relativePath));
    const scriptGroups = new Map<string, ScannedFile[]>();
    for (const script of remainingScripts) {
      const groupKey = normalizeStemForPairing(script.stem) || script.stem.toLowerCase();
      const list = scriptGroups.get(groupKey) ?? [];
      list.push(script);
      scriptGroups.set(groupKey, list);
    }

    for (const group of scriptGroups.values()) {
      const { primary, alternates } = pickBestScript(group);
      const relKey = relDir ? `${relDir}/${primary.stem}` : primary.stem;
      rawJobs.push({
        title: primary.stem,
        relativeKey: relKey,
        relativeDir: relDir,
        mode: "script-only",
        needsTranscript: false,
        scriptPath: primary.absPath,
        scriptRelativePath: primary.relativePath,
        scriptKind: SCRIPT_PRIORITY[primary.ext]!.kind,
        alternateScriptPaths: alternates.map((a) => a.absPath),
        matchType: "single-source",
        suggestedDomain: inferDomainHint(relKey),
      });
    }
  }

  rawJobs.sort((a, b) => a.relativeKey.localeCompare(b.relativeKey));

  const usedIds = new Set<string>();
  const jobs: DiscoveredBatchJob[] = rawJobs.map((job) => ({
    ...job,
    jobId: buildSafeJobId(job.relativeKey, usedIds),
  }));

  return {
    inputDir: rootRealPath,
    jobs,
    rejected,
    warnings,
    stats: {
      totalJobs: jobs.length,
      paired: jobs.filter((j) => j.mode === "paired").length,
      scriptOnly: jobs.filter((j) => j.mode === "script-only").length,
      videoOnly: jobs.filter((j) => j.mode === "video-only").length,
      rejected: rejected.length,
    },
  };
}
