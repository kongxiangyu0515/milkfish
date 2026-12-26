import { createHash, randomBytes } from "node:crypto";
import { createReadStream } from "node:fs";
import { lstat, mkdir, open, realpath, rename, stat, unlink } from "node:fs/promises";
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from "node:path";

export class SecurityPathError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = "SecurityPathError";
    this.code = code;
  }
}

/**
 * Cleans a user-supplied filesystem path, handling Windows quote wrapping,
 * PowerShell drag-and-drop prefixes (`& 'C:\...'`), and whitespace.
 */
export function sanitizeUserPath(rawPath: string): string {
  if (typeof rawPath !== "string") {
    throw new SecurityPathError("invalid-path", "Path must be a string.");
  }
  if (rawPath.includes("\0")) {
    throw new SecurityPathError("null-byte", "Path contains illegal null byte.");
  }

  let cleaned = rawPath.trim();

  // Handle PowerShell drag-and-drop syntax: `& 'C:\dir'` or `& "C:\dir"`
  if (/^&\s+['"]/.test(cleaned)) {
    cleaned = cleaned.replace(/^&\s+/, "").trim();
  }

  // Iteratively strip matching outer quotes (`"..."` or `'...'`)
  while (
    cleaned.length >= 2 &&
    ((cleaned.startsWith('"') && cleaned.endsWith('"')) ||
      (cleaned.startsWith("'") && cleaned.endsWith("'")))
  ) {
    cleaned = cleaned.slice(1, -1).trim();
  }

  // Handle accidental trailing backslash before quote in Windows cmd (e.g. `C:\foo\"`)
  if (cleaned.endsWith('"') && !cleaned.startsWith('"')) {
    cleaned = cleaned.slice(0, -1).trim();
  }
  if (cleaned.startsWith('"') && !cleaned.endsWith('"')) {
    cleaned = cleaned.slice(1).trim();
  }

  if (!cleaned) {
    throw new SecurityPathError("empty-path", "Path cannot be empty.");
  }
  return cleaned;
}

/**
 * Checks whether `candidatePath` is equal to or strictly inside `rootPath`.
 * Case-insensitive on Windows to match NTFS semantics.
 */
export function isPathInside(rootPath: string, candidatePath: string): boolean {
  const normRoot = resolve(rootPath);
  const normCandidate = resolve(candidatePath);
  const compareRoot = process.platform === "win32" ? normRoot.toLowerCase() : normRoot;
  const compareCandidate = process.platform === "win32" ? normCandidate.toLowerCase() : normCandidate;
  const rel = relative(compareRoot, compareCandidate);
  if (rel === "") return true;
  if (rel === ".." || rel.startsWith(".." + sep) || isAbsolute(rel)) return false;
  return true;
}

/**
 * Converts a path to forward-slash normalized form for cross-platform reports.
 */
export function toPosixPath(p: string): string {
  return p.replace(/\\/g, "/");
}

/**
 * Sensitive environment variable name patterns whose values must never leak into logs or JSON.
 */
const SENSITIVE_ENV_KEY_RE =
  /(?:^|_)(?:API_?KEY|SECRET|TOKEN|PASSWORD|PASSWD|PRIVATE_KEY|ACCESS_KEY|CREDENTIAL|AUTH_KEY)(?:$|_)/i;

const SECRET_VALUE_PATTERNS: readonly RegExp[] = [
  /\bsk-[A-Za-z0-9_-]{8,}\b/g,
  /\bsk-proj-[A-Za-z0-9_-]{8,}\b/g,
  /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{12,}\b/g,
  /\bAIza[0-9A-Za-z\-_]{20,}\b/g,
  /\bBearer\s+[A-Za-z0-9._~+/=-]{8,}/gi,
  /([?&](?:api_?key|token|access_token|secret|key)=)([^&\s]+)/gi,
  /((?:OPENAI_API_KEY|ASR_API_KEY|ANTHROPIC_API_KEY|GEMINI_API_KEY|DEEPSEEK_API_KEY|API_KEY|SECRET_KEY|ACCESS_TOKEN)\s*[=:]\s*)([^\s'"]+)/gi,
];

function escapeRegExp(literal: string): string {
  return literal.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Redacts API keys, bearer tokens, credential query parameters, and any concrete
 * sensitive environment variable values from arbitrary text.
 */
export function redactSecrets(input: string, env: NodeJS.ProcessEnv = process.env): string {
  let output = input;

  for (const pattern of SECRET_VALUE_PATTERNS) {
    output = output.replace(pattern, (...args: unknown[]) => {
      const full = String(args[0] ?? "");
      // Patterns with 2 capture groups preserve the key prefix and mask the value.
      if (typeof args[1] === "string" && typeof args[2] === "string") {
        return `${args[1]}[REDACTED]`;
      }
      if (/^Bearer\s+/i.test(full)) {
        return "Bearer [REDACTED]";
      }
      return "[REDACTED]";
    });
  }

  // Also scrub any concrete secret value currently loaded in env, including short keys.
  const secretValues: string[] = [];
  for (const [key, value] of Object.entries(env)) {
    const trimmed = value?.trim();
    if (!trimmed) continue;
    if (SENSITIVE_ENV_KEY_RE.test(key)) {
      secretValues.push(trimmed);
      if (value && value !== trimmed) secretValues.push(value);
    }
  }
  const uniqueSecrets = [...new Set(secretValues)].sort((a, b) => b.length - a.length);
  for (const secret of uniqueSecrets) {
    if (!output.includes(secret)) continue;
    if (secret.length >= 3) {
      output = output.replace(new RegExp(escapeRegExp(secret), "g"), "[REDACTED]");
    } else {
      // For ultra-short 1-2 char secrets, match on token boundaries to avoid mangling unrelated text.
      output = output.replace(
        new RegExp(`(?<![A-Za-z0-9_])${escapeRegExp(secret)}(?![A-Za-z0-9_])`, "g"),
        "[REDACTED]",
      );
    }
  }

  return output;
}

/**
 * Recursively redacts all string fields inside a JSON-serializable object.
 */
export function redactObjectSecrets<T>(value: T, env: NodeJS.ProcessEnv = process.env): T {
  if (typeof value === "string") {
    return redactSecrets(value, env) as T;
  }
  if (Array.isArray(value)) {
    return value.map((item) => redactObjectSecrets(item, env)) as T;
  }
  if (value && typeof value === "object") {
    const result: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      if (SENSITIVE_ENV_KEY_RE.test(key) && typeof val === "string" && val.length > 0) {
        result[key] = "[REDACTED]";
      } else {
        result[key] = redactObjectSecrets(val, env);
      }
    }
    return result as T;
  }
  return value;
}

/**
 * Writes UTF-8 content atomically using a unique sibling temporary file + rename.
 * Includes a bounded retry for transient Windows AV/indexer locks (`EPERM`/`EBUSY`).
 */
export async function writeFileAtomic(targetPath: string, content: string): Promise<void> {
  const dir = dirname(targetPath);
  await mkdir(dir, { recursive: true });
  const tmpName = `.milkfish-atomic-${process.pid}-${randomBytes(6).toString("hex")}.tmp`;
  const tmpPath = resolve(dir, tmpName);

  const handle = await open(tmpPath, "wx");
  try {
    await handle.writeFile(content, "utf8");
    await handle.sync();
  } catch (error) {
    await handle.close().catch(() => undefined);
    await unlink(tmpPath).catch(() => undefined);
    throw error;
  }
  await handle.close();

  let lastError: unknown;
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      await rename(tmpPath, targetPath);
      return;
    } catch (error) {
      lastError = error;
      const code = (error as NodeJS.ErrnoException)?.code;
      if (code === "EPERM" || code === "EBUSY" || code === "EACCES") {
        await new Promise((r) => setTimeout(r, 25 * (attempt + 1)));
        continue;
      }
      break;
    }
  }

  await unlink(tmpPath).catch(() => undefined);
  throw lastError;
}

const STREAM_HIGH_WATER_MARK = 1024 * 1024; // 1 MiB streaming buffer

/**
 * Computes a deterministic full-content SHA-256 fingerprint of a file via streaming.
 * Reads every byte regardless of file size so any single-byte edit at any offset invalidates caches.
 */
export async function hashFileContent(filePath: string): Promise<string> {
  const info = await stat(filePath);
  const hash = createHash("sha256");
  hash.update(`v2:size:${info.size}:`);

  await new Promise<void>((resolvePromise, reject) => {
    const stream = createReadStream(filePath, { highWaterMark: STREAM_HIGH_WATER_MARK });
    stream.on("data", (chunk) => hash.update(chunk));
    stream.on("error", reject);
    stream.on("end", resolvePromise);
  });

  return hash.digest("hex");
}

/**
 * Resolves the canonical real path for a target output path that may not exist yet.
 * Walks upward to the nearest existing ancestor, resolves symlinks/junctions via `realpath`,
 * and re-attaches non-existent trailing path segments.
 */
export async function resolveCanonicalOutputPath(targetPath: string): Promise<string> {
  let current = resolve(targetPath);
  const pendingSegments: string[] = [];

  while (true) {
    try {
      const realAncestor = await realpath(current);
      return pendingSegments.length > 0 ? join(realAncestor, ...pendingSegments.reverse()) : realAncestor;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
      // A dangling junction is not a missing directory. Never reconstruct it as one.
      const entry = await lstat(current).catch((err: NodeJS.ErrnoException) => {
        if (err.code !== "ENOENT") throw err;
        return undefined;
      });
      const parent = dirname(current);
      if (entry || parent === current) {
        throw new SecurityPathError("unresolved-output", "无法确认输出路径的真实位置：" + current);
      }
      pendingSegments.push(basename(current));
      current = parent;
    }
  }
}

/**
 * Validates that an output path's canonical real path (resolving any Windows junctions or symlinks
 * along existing ancestors) does not point into or equal the read-only `inputRealDir`, and
 * optionally stays strictly inside `allowedOutputRootReal`.
 */
export async function assertSafeOutputPath(
  targetPath: string,
  inputRealDir: string,
  allowedOutputRootReal?: string,
): Promise<string> {
  const canonicalPath = await resolveCanonicalOutputPath(targetPath);
  if (isPathInside(inputRealDir, targetPath) || isPathInside(inputRealDir, canonicalPath)) {
    throw new SecurityPathError(
      "output-inside-input",
      `输出路径（真实目标：${canonicalPath}）与只读输入目录（${inputRealDir}）重叠或位于其内部，已拒绝写入。`,
    );
  }
  if (allowedOutputRootReal && (relative(allowedOutputRootReal, canonicalPath) === "" || !isPathInside(allowedOutputRootReal, canonicalPath))) {
    throw new SecurityPathError(
      "output-escape",
      `输出子路径（真实目标：${canonicalPath}）越出输出根目录（${allowedOutputRootReal}），已拒绝写入。`,
    );
  }
  return canonicalPath;
}

/**
 * Computes a stable SHA-256 hex digest of an arbitrary string.
 */
export function sha256Text(text: string): string {
  return createHash("sha256").update(text, "utf8").digest("hex");
}
