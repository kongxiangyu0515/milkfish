import { lstat, readdir, realpath } from "node:fs/promises";
import { basename, isAbsolute, join, normalize, parse, resolve } from "node:path";
import {
  DEFAULT_HOT_MEMORY_FILENAME,
  loadBrollMemory,
  matchMediaSlot,
  scanMediaLibrary,
  serializeBrollMemory,
  type AspectRatioHint,
  type MediaPlacement,
} from "@milkfish/media-memory";
import { BodyError } from "./local-api";

const SENSITIVE_SEGMENTS = new Set([
  ".ssh",
  ".gnupg",
  ".aws",
  ".git",
  ".kube",
  "system32",
  "syswow64",
]);

const SENSITIVE_PREFIXES_WIN = [
  "c:\\windows",
  "c:\\program files",
  "c:\\program files (x86)",
  "c:\\programdata",
];

const SENSITIVE_PREFIXES_POSIX = [
  "/etc",
  "/usr",
  "/bin",
  "/sbin",
  "/lib",
  "/proc",
  "/sys",
  "/dev",
  "/system",
  "/private/etc",
];

/**
 * Clean user-pasted local paths (Windows "Copy as path" adds wrapping quotes,
 * users often mix forward/backward slashes or trailing spaces).
 */
export function sanitizeLocalFolderInput(raw: string): string {
  let cleaned = raw.trim();
  // Strip repeated matching surrounding quotes ("..." or '...')
  while (
    cleaned.length >= 2 &&
    ((cleaned.startsWith('"') && cleaned.endsWith('"')) ||
      (cleaned.startsWith("'") && cleaned.endsWith("'")))
  ) {
    cleaned = cleaned.slice(1, -1).trim();
  }
  return cleaned;
}

function isSensitiveSystemPath(resolvedPath: string): boolean {
  const normalized = normalize(resolvedPath);
  const parsed = parse(normalized);
  // Refuse scanning an entire drive root (e.g. C:\ or /)
  if (normalized === parsed.root) return true;

  const lower = normalized.toLowerCase();
  if (process.platform === "win32") {
    const winNorm = lower.replace(/\//g, "\\");
    if (SENSITIVE_PREFIXES_WIN.some((p) => winNorm === p || winNorm.startsWith(p + "\\"))) {
      return true;
    }
  } else {
    if (SENSITIVE_PREFIXES_POSIX.some((p) => lower === p || lower.startsWith(p + "/"))) {
      return true;
    }
  }

  const segments = lower.split(/[\\/]+/).filter(Boolean);
  return segments.some((seg) => SENSITIVE_SEGMENTS.has(seg));
}

/**
 * Strictly validate a local read-only B-roll folder path.
 * Rejects UNC/network shares, traversal (`..`), shell characters, relative paths,
 * drive roots, and sensitive OS/credential directories.
 */
export async function validateLocalFolderPath(rawInput: string): Promise<string> {
  const cleaned = sanitizeLocalFolderInput(rawInput);
  if (!cleaned || cleaned.length > 512) {
    throw new BodyError("请输入有效的本地空镜文件夹路径", 400);
  }
  if (/[\x00-\x1f<>|;&$`"]/.test(cleaned)) {
    throw new BodyError("文件夹路径包含不允许的特殊字符", 400);
  }
  if (/^(?:[\\/]{2}|file:|https?:)/i.test(cleaned)) {
    throw new BodyError("仅支持本机磁盘文件夹，不支持网络路径或链接", 400);
  }
  if (/(?:^|[\\/])\.\.(?:[\\/]|$)/.test(cleaned)) {
    throw new BodyError("文件夹路径不能包含上级目录跳转（..）", 400);
  }
  // Reject alternate data streams or stray colons outside Windows drive letter (e.g. C:\...)
  if (cleaned.replace(/^[A-Za-z]:/, "").includes(":")) {
    throw new BodyError("文件夹路径格式无效", 400);
  }
  // Normalize slashes for current platform while requiring absolute path
  const platformPath = process.platform === "win32" ? cleaned.replace(/\//g, "\\") : cleaned.replace(/\\/g, "/");
  if (!isAbsolute(platformPath)) {
    throw new BodyError("请输入完整的本机文件夹路径（例如 D:\\素材库\\空镜）", 400);
  }

  const candidate = resolve(platformPath);
  if (isSensitiveSystemPath(candidate)) {
    throw new BodyError("为保障本机安全，不允许扫描系统目录或磁盘根目录，请选择具体的素材子文件夹", 400);
  }

  let real: string;
  try {
    const entryStat = await lstat(candidate);
    if (entryStat.isSymbolicLink()) {
      throw new BodyError("为保障本机安全，不支持直接挂载符号链接或快捷方式目录，请选择真实素材文件夹", 400);
    }
    real = await realpath(candidate);
    const info = await lstat(real);
    if (!info.isDirectory()) {
      throw new BodyError("所填路径不是文件夹，请选择存放空镜的文件夹", 400);
    }
    // Verify directory listing permission upfront so unreadable roots never silently look empty.
    await readdir(real);
  } catch (error) {
    if (error instanceof BodyError) throw error;
    throw new BodyError("找不到该本地文件夹或无读取权限，请检查路径是否正确", 400);
  }

  if (isSensitiveSystemPath(real)) {
    throw new BodyError("为保障本机安全，不允许扫描系统目录或敏感目录", 400);
  }

  return real;
}

export interface BrollSlotInput {
  beatId: string;
  query: string;
  aspectRatio?: AspectRatioHint;
  domain?: string;
}

export interface BrollSlotMatchSummary {
  beatId: string;
  query: string;
  fileName: string;
  relativePath: string;
  kind: "video" | "image";
  score: number;
  matchedTags: string[];
  recommendedPlacement: MediaPlacement;
  mute: true;
}

export interface BrollScanSummary {
  folderName: string;
  sanitizedPath: string;
  totalFiles: number;
  videoCount: number;
  imageCount: number;
  tagCount: number;
  topTags: string[];
  directoryCount: number;
  directories: Array<{ name: string; count: number; sampleTags: string[] }>;
  durationMs: number;
  memorySummary: string;
  memoryBytes: number;
  slotMatches: Record<string, BrollSlotMatchSummary>;
}

/**
 * Strictly read-only, zero-copy scan of a local B-roll library via @milkfish/media-memory.
 * Never copies videos and never writes files into the user's folder.
 */
export async function scanBrollFolder(
  rawFolderPath: string,
  options: { slots?: BrollSlotInput[]; domain?: string; aspectRatio?: AspectRatioHint } = {},
): Promise<BrollScanSummary> {
  const safeDir = await validateLocalFolderPath(rawFolderPath);
  const scan = await scanMediaLibrary(safeDir, {
    followSymlinks: false,
    ignoreHidden: true,
    maxDepth: 12,
  });

  // Read existing hot memory if present (strictly read-only; never writes back to user folder).
  const memoryState = await loadBrollMemory(join(safeDir, DEFAULT_HOT_MEMORY_FILENAME));
  const memorySummary = serializeBrollMemory(memoryState, {
    directoryMap: scan.index.directoryMap,
  });

  const items = Object.values(scan.index.items);
  let videoCount = 0;
  let imageCount = 0;
  const tagFreq = new Map<string, number>();

  for (const item of items) {
    if (item.kind === "video") videoCount += 1;
    else imageCount += 1;
    for (const tag of item.tags) {
      tagFreq.set(tag, (tagFreq.get(tag) ?? 0) + 1);
    }
  }

  const topTags = [...tagFreq.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 12)
    .map(([tag]) => tag);

  const directories = Object.entries(scan.index.directoryMap)
    .slice(0, 12)
    .map(([name, info]) => ({
      name: name === "(root)" ? "根目录" : name,
      count: info.count,
      sampleTags: info.sampleTags.slice(0, 4),
    }));

  const slotMatches: Record<string, BrollSlotMatchSummary> = {};
  if (options.slots?.length && items.length > 0) {
    const usedPaths: string[] = [];
    for (const slot of options.slots) {
      const matched = matchMediaSlot(
        {
          query: slot.query,
          domain: slot.domain ?? options.domain,
          aspectRatio: slot.aspectRatio ?? options.aspectRatio,
          excludePaths: usedPaths.slice(-4),
          maxCandidates: 3,
          avoidRecent: true,
        },
        scan.index,
        memoryState,
      );
      const best = matched.candidates[0];
      if (best && best.score > 0) {
        usedPaths.push(best.item.relativePath);
        slotMatches[slot.beatId] = {
          beatId: slot.beatId,
          query: slot.query,
          fileName: best.item.fileName,
          relativePath: best.item.relativePath,
          kind: best.item.kind,
          score: best.score,
          matchedTags: [...new Set([...best.matchedTokens, ...best.matchedSemanticTags])].slice(0, 4),
          recommendedPlacement: best.recommendedPlacement,
          mute: true,
        };
      }
    }
  }

  return {
    folderName: basename(safeDir) || safeDir,
    sanitizedPath: safeDir,
    totalFiles: scan.index.totalFiles,
    videoCount,
    imageCount,
    tagCount: tagFreq.size,
    topTags,
    directoryCount: Object.keys(scan.index.directoryMap).length,
    directories,
    durationMs: scan.stats.durationMs,
    memorySummary,
    memoryBytes: Buffer.byteLength(memorySummary, "utf8"),
    slotMatches,
  };
}
