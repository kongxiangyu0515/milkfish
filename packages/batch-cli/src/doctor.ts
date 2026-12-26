import { execFile } from "node:child_process";
import { constants as fsConstants } from "node:fs";
import { access, stat, statfs } from "node:fs/promises";
import { createRequire } from "node:module";
import { delimiter, dirname, join, resolve } from "node:path";
import { promisify } from "node:util";
import { detectAvailableAsrProviders, type Availability } from "@milkfish/asr-bridge";
import { redactObjectSecrets, redactSecrets, sanitizeUserPath } from "./security.js";
import type { DoctorCheckItem, DoctorOptions, DoctorReport, DoctorStatus } from "./types.js";

const execFileAsync = promisify(execFile);
const require = createRequire(import.meta.url);

const DEFAULT_TIMEOUT_MS = 3500;
const DEFAULT_MIN_FREE_READY_BYTES = 2 * 1024 * 1024 * 1024; // 2 GiB
const DEFAULT_MIN_FREE_WARN_BYTES = 500 * 1024 * 1024; // 500 MiB

/**
 * Explicit allowlist of safe, static ASR diagnostic messages that may be emitted verbatim.
 * Any unrecognized or dynamic reason string is mapped to a fixed diagnostic code so raw
 * credentials, short keys, or arbitrary environment text can never be echoed out.
 */
const ASR_PROVIDERS = new Set<Availability["provider"]>([
  "faster-whisper", "funasr", "whisper", "whisper.cpp", "openai", "vad-segments",
]);
const ALLOWED_ASR_DIAGNOSTIC_REASONS = new Set<string>([
  "FFmpeg unavailable",
  "Python faster_whisper unavailable",
  "Python funasr unavailable",
  "whisper CLI unavailable",
  "Requires whisper-cli and WHISPER_CPP_MODEL",
  "Missing API key or invalid base URL",
]);

function sanitizeAsrDiagnosticReason(
  provider: string,
  available: boolean,
  rawReason: string | undefined,
): string | undefined {
  if (available) return undefined;
  if (!rawReason) return `provider_unavailable:${provider}`;
  const trimmed = rawReason.trim();
  if (ALLOWED_ASR_DIAGNOSTIC_REASONS.has(trimmed)) {
    return trimmed;
  }
  return `provider_unavailable:${provider}`;
}

interface BinaryProbeResult {
  available: boolean;
  executablePath: string;
  versionLine?: string;
  error?: string;
}

async function isExistingFile(filePath: string): Promise<boolean> {
  try {
    const info = await stat(filePath);
    return info.isFile();
  } catch {
    return false;
  }
}

async function probeBinaryVersion(
  executablePath: string,
  args: string[],
  timeoutMs: number,
  env: NodeJS.ProcessEnv,
): Promise<BinaryProbeResult> {
  try {
    const { stdout, stderr } = await execFileAsync(executablePath, args, {
      timeout: timeoutMs,
      windowsHide: true,
      maxBuffer: 512 * 1024,
      env,
    });
    const combined = `${stdout ?? ""}\n${stderr ?? ""}`.trim();
    const firstLine = combined.split(/\r?\n/).find((line) => line.trim().length > 0)?.trim();
    return {
      available: true,
      executablePath,
      versionLine: firstLine?.match(/^(?:ffmpeg|ffprobe) version (?:n|N-)?\d+(?:\.\d+)*/i)?.[0],
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return {
      available: false,
      executablePath,
      error: redactSecrets(message, env),
    };
  }
}

function resolveFfmpegCandidate(env: NodeJS.ProcessEnv): { path: string; source: string } {
  if (env.FFMPEG_PATH?.trim()) {
    return { path: sanitizeUserPath(env.FFMPEG_PATH), source: "FFMPEG_PATH" };
  }
  try {
    const pkg = require("@ffmpeg-installer/ffmpeg") as { path?: string };
    if (pkg?.path) return { path: pkg.path, source: "@ffmpeg-installer/ffmpeg" };
  } catch {
    // Fall through to PATH lookup.
  }
  return { path: "ffmpeg", source: "PATH" };
}

function resolveFfprobeCandidate(env: NodeJS.ProcessEnv): { path: string; source: string } {
  if (env.FFPROBE_PATH?.trim()) {
    return { path: sanitizeUserPath(env.FFPROBE_PATH), source: "FFPROBE_PATH" };
  }
  try {
    const pkg = require("@ffprobe-installer/ffprobe") as { path?: string };
    if (pkg?.path) return { path: pkg.path, source: "@ffprobe-installer/ffprobe" };
  } catch {
    // Fall through to PATH lookup.
  }
  return { path: "ffprobe", source: "PATH" };
}

async function detectBrowserExecutable(
  env: NodeJS.ProcessEnv,
): Promise<{ found: boolean; executablePath?: string; browserName?: string; source?: string }> {
  if (env.MILKFISH_CHROMIUM?.trim()) {
    const customPath = sanitizeUserPath(env.MILKFISH_CHROMIUM);
    if (await isExistingFile(customPath)) {
      return {
        found: true,
        executablePath: customPath,
        browserName: "Custom Chromium (MILKFISH_CHROMIUM)",
        source: "MILKFISH_CHROMIUM",
      };
    }
    return {
      found: false,
      executablePath: customPath,
      browserName: "MILKFISH_CHROMIUM (路径不存在)",
      source: "MILKFISH_CHROMIUM",
    };
  }

  const candidates: Array<{ path: string; name: string; source: string }> = [];

  if (process.platform === "win32") {
    const roots = [
      env["PROGRAMFILES(X86)"],
      env.PROGRAMFILES,
      env.LOCALAPPDATA,
      "C:\\Program Files (x86)",
      "C:\\Program Files",
    ].filter((v): v is string => Boolean(v && v.trim()));

    const uniqueRoots = [...new Set(roots)];
    for (const root of uniqueRoots) {
      candidates.push({
        path: join(root, "Microsoft", "Edge", "Application", "msedge.exe"),
        name: "Microsoft Edge",
        source: "system-windows",
      });
      candidates.push({
        path: join(root, "Google", "Chrome", "Application", "chrome.exe"),
        name: "Google Chrome",
        source: "system-windows",
      });
      candidates.push({
        path: join(root, "Chromium", "Application", "chrome.exe"),
        name: "Chromium",
        source: "system-windows",
      });
    }
  } else if (process.platform === "darwin") {
    candidates.push(
      {
        path: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
        name: "Google Chrome",
        source: "system-macos",
      },
      {
        path: "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
        name: "Microsoft Edge",
        source: "system-macos",
      },
      {
        path: "/Applications/Chromium.app/Contents/MacOS/Chromium",
        name: "Chromium",
        source: "system-macos",
      },
    );
  } else {
    const pathDirs = (env.PATH ?? "").split(delimiter).filter(Boolean);
    const binNames = [
      { bin: "google-chrome", name: "Google Chrome" },
      { bin: "google-chrome-stable", name: "Google Chrome" },
      { bin: "chromium", name: "Chromium" },
      { bin: "chromium-browser", name: "Chromium" },
      { bin: "microsoft-edge", name: "Microsoft Edge" },
    ];
    for (const dir of pathDirs) {
      for (const { bin, name } of binNames) {
        candidates.push({ path: join(dir, bin), name, source: "PATH" });
      }
    }
  }

  for (const candidate of candidates) {
    if (await isExistingFile(candidate.path)) {
      return {
        found: true,
        executablePath: candidate.path,
        browserName: candidate.name,
        source: candidate.source,
      };
    }
  }

  // Fallback: check Playwright-managed Chromium binary without launching it.
  try {
    const pw = require("playwright-core") as { chromium?: { executablePath?: () => string } };
    const pwPath = pw?.chromium?.executablePath?.();
    if (pwPath && (await isExistingFile(pwPath))) {
      return {
        found: true,
        executablePath: pwPath,
        browserName: "Playwright Chromium",
        source: "playwright-core",
      };
    }
  } catch {
    // Playwright optional or binary not downloaded.
  }

  return { found: false };
}

async function findNearestExistingDir(targetPath: string): Promise<string | undefined> {
  let current = resolve(targetPath);
  for (let depth = 0; depth < 64; depth++) {
    try {
      const info = await stat(current);
      if (info.isDirectory()) return current;
      const parent = dirname(current);
      if (parent === current) return undefined;
      current = parent;
    } catch {
      const parent = dirname(current);
      if (parent === current) return undefined;
      current = parent;
    }
  }
  return undefined;
}

function formatBytes(bytes: number): string {
  if (bytes >= 1024 ** 3) return `${(bytes / 1024 ** 3).toFixed(2)} GB`;
  if (bytes >= 1024 ** 2) return `${(bytes / 1024 ** 2).toFixed(1)} MB`;
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${bytes} B`;
}

function checkNodeVersion(): DoctorCheckItem {
  const version = process.version;
  const major = Number(process.versions.node.split(".")[0] ?? 0);
  const ok = Number.isFinite(major) && major >= 20;
  return {
    id: "node",
    name: "Node.js Runtime",
    nameZh: "Node.js 运行环境",
    status: ok ? "READY" : "MISSING",
    summaryZh: ok
      ? `当前版本 ${version}，满足 Milkfish 要求的 Node.js >= 20。`
      : `当前版本 ${version} 偏低，Milkfish 要求 Node.js >= 20。`,
    ...(ok ? {} : { fixZh: "请升级至 Node.js 20 LTS 或 22 LTS（https://nodejs.org/）。" }),
    details: { version, major, requiredMajor: 20 },
  };
}

/**
 * Runs a strictly read-only environment health check for Milkfish local batch rendering.
 * Never writes temporary files and never exposes raw API keys or sensitive env var values.
 */
export async function runDoctor(options: DoctorOptions = {}): Promise<DoctorReport> {
  const env = options.env ?? process.env;
  const timeoutMs = Math.max(500, Math.min(15000, Math.floor(options.timeoutMs ?? DEFAULT_TIMEOUT_MS)));
  const minFreeReady = options.minFreeBytesReady ?? DEFAULT_MIN_FREE_READY_BYTES;
  const minFreeWarn = options.minFreeBytesWarn ?? DEFAULT_MIN_FREE_WARN_BYTES;
  const targetDir = resolve(options.outputDir ? sanitizeUserPath(options.outputDir) : process.cwd());

  const ffmpegCandidate = resolveFfmpegCandidate(env);
  const ffprobeCandidate = resolveFfprobeCandidate(env);
  const asrDetector = options.detectAsr ?? detectAvailableAsrProviders;

  const [ffmpegProbe, ffprobeProbe, browserInfo, rawAsrProviders, existingAncestor] = await Promise.all([
    probeBinaryVersion(ffmpegCandidate.path, ["-version"], timeoutMs, env),
    probeBinaryVersion(ffprobeCandidate.path, ["-version"], timeoutMs, env),
    detectBrowserExecutable(env),
    asrDetector(timeoutMs).catch((): Availability[] => []),
    findNearestExistingDir(targetDir),
  ]);

  // Sanitize ASR provider diagnostics strictly through a static allowlist so neither
  // short secrets nor arbitrary echoed strings can leak into DoctorReport JSON.
  const asrProviders: Availability[] = rawAsrProviders.filter((item) => ASR_PROVIDERS.has(item.provider)).map((item) => {
    const available = Boolean(item.available);
    const safeReason = sanitizeAsrDiagnosticReason(item.provider, available, item.reason);
    return {
      provider: item.provider,
      available,
      ...(safeReason ? { reason: safeReason } : {}),
    };
  });

  const checks: DoctorCheckItem[] = [];

  // 1. Node.js
  checks.push(checkNodeVersion());

  // 2. FFmpeg
  checks.push({
    id: "ffmpeg",
    name: "FFmpeg",
    nameZh: "FFmpeg 视频合成引擎",
    status: ffmpegProbe.available ? "READY" : "MISSING",
    summaryZh: ffmpegProbe.available
      ? `已就绪（来源：${ffmpegCandidate.source}，${ffmpegProbe.versionLine ?? "可执行"}）。`
      : `未检测到可用 FFmpeg（尝试路径：${ffmpegCandidate.path}）。`,
    ...(ffmpegProbe.available
      ? {}
      : { fixZh: "请在仓库根目录执行 npm ci 安装内置 @ffmpeg-installer/ffmpeg，或设置环境变量 FFMPEG_PATH 指向 ffmpeg 可执行文件。" }),
    details: {
      source: ffmpegCandidate.source,
      executablePath: ffmpegProbe.executablePath,
      versionLine: ffmpegProbe.versionLine,
    },
  });

  // 3. FFprobe
  checks.push({
    id: "ffprobe",
    name: "FFprobe",
    nameZh: "FFprobe 媒体探测工具",
    status: ffprobeProbe.available ? "READY" : "MISSING",
    summaryZh: ffprobeProbe.available
      ? `已就绪（来源：${ffprobeCandidate.source}，${ffprobeProbe.versionLine ?? "可执行"}）。`
      : `未检测到可用 FFprobe（尝试路径：${ffprobeCandidate.path}）。`,
    ...(ffprobeProbe.available
      ? {}
      : { fixZh: "请在仓库根目录执行 npm ci 安装内置 @ffprobe-installer/ffprobe，或设置环境变量 FFPROBE_PATH 指向 ffprobe 可执行文件。" }),
    details: {
      source: ffprobeCandidate.source,
      executablePath: ffprobeProbe.executablePath,
      versionLine: ffprobeProbe.versionLine,
    },
  });

  // 4. Chromium / Edge Browser
  checks.push({
    id: "browser",
    name: "Chromium / Edge Browser",
    nameZh: "本机 Chromium / Edge 渲染浏览器",
    status: browserInfo.found ? "READY" : "MISSING",
    summaryZh: browserInfo.found
      ? `已检测到 ${browserInfo.browserName}（${browserInfo.executablePath}）。`
      : "未检测到本机 Edge / Chrome / Chromium 可执行文件，无法光栅化透明动效层。",
    ...(browserInfo.found
      ? {}
      : { fixZh: "请安装 Microsoft Edge / Google Chrome，或设置环境变量 MILKFISH_CHROMIUM 指向浏览器可执行文件完整路径。" }),
    details: {
      found: browserInfo.found,
      browserName: browserInfo.browserName,
      executablePath: browserInfo.executablePath,
      source: browserInfo.source,
    },
  });

  // 5. ASR Providers
  const sttProviders = asrProviders.filter((p) => p.available && p.provider !== "vad-segments");
  const vadReady = asrProviders.some((p) => p.available && p.provider === "vad-segments");
  const cloudKeyConfigured = Boolean((env.ASR_API_KEY || env.OPENAI_API_KEY)?.trim());
  let asrStatus: DoctorStatus;
  let asrSummaryZh: string;
  let asrFixZh: string | undefined;

  if (sttProviders.length > 0) {
    asrStatus = "READY";
    asrSummaryZh = `已检测到 ${sttProviders.length} 个可用语音听写后端：${sttProviders.map((p) => p.provider).join("、")}。`;
  } else if (vadReady) {
    asrStatus = "OPTIONAL";
    asrSummaryZh =
      "未检测到离线语音转文字模型（支持直接使用已有 .srt / .txt 文稿出片，或降级为 FFmpeg 有声区间切分）。";
    asrFixZh =
      "如需自动将纯视频转成带时间码的字幕，可选安装 pip install faster-whisper（或 funasr），或在需要云端转写时配置 ASR_API_KEY。";
  } else {
    asrStatus = "MISSING";
    asrSummaryZh = "ASR 听写与 FFmpeg 有声检测均不可用。";
    asrFixZh = "请先修复 FFmpeg，再按需安装 faster-whisper / funasr 本地模型或配置云端转写环境变量。";
  }

  checks.push({
    id: "asr",
    name: "ASR Backends",
    nameZh: "自动语音听写（ASR）后端",
    status: asrStatus,
    summaryZh: asrSummaryZh,
    ...(asrFixZh ? { fixZh: asrFixZh } : {}),
    details: {
      availableSttProviders: sttProviders.map((p) => p.provider),
      vadFallbackAvailable: vadReady,
      cloudKeyConfigured,
    },
  });

  // 6. Output Directory Writability (strictly read-only metadata/permission probe)
  let outputWritable = false;
  let outputTargetExists = false;
  let outputError: string | undefined;
  try {
    const info = await stat(targetDir);
    outputTargetExists = info.isDirectory();
  } catch {
    outputTargetExists = false;
  }

  if (existingAncestor) {
    try {
      await access(existingAncestor, fsConstants.W_OK | fsConstants.R_OK);
      outputWritable = true;
    } catch (error) {
      outputError = error instanceof Error ? error.message : String(error);
    }
  } else {
    outputError = "无法定位目标输出目录的现有父目录。";
  }

  checks.push({
    id: "outputDir",
    name: "Output Directory Permissions",
    nameZh: "输出目录可写权限",
    status: outputWritable ? "READY" : "MISSING",
    summaryZh: outputWritable
      ? outputTargetExists
        ? `输出目录可正常读写：${targetDir}`
        : `目标目录尚未创建，其上级目录可写（运行时自动建目录）：${existingAncestor}`
      : `输出目录不可写：${targetDir}（${outputError ?? "权限不足"}）。`,
    ...(outputWritable
      ? {}
      : { fixZh: "请更换为当前用户有写权限的本地输出目录（例如 --out ./outputs/batch），避免写入系统受保护目录。" }),
    details: {
      targetDir,
      exists: outputTargetExists,
      checkedAncestor: existingAncestor,
      writable: outputWritable,
    },
  });

  // 7. Disk Free Space (read-only statfs)
  let diskStatus: DoctorStatus = "OPTIONAL";
  let diskSummaryZh = "未能读取磁盘剩余空间信息。";
  let diskFixZh: string | undefined;
  let freeBytes: number | undefined;
  let totalBytes: number | undefined;

  if (existingAncestor) {
    try {
      const fsStats = await statfs(existingAncestor);
      freeBytes = Number(fsStats.bavail) * Number(fsStats.bsize);
      totalBytes = Number(fsStats.blocks) * Number(fsStats.bsize);
      if (freeBytes >= minFreeReady) {
        diskStatus = "READY";
        diskSummaryZh = `磁盘剩余空间充足：可用 ${formatBytes(freeBytes)} / 总计 ${formatBytes(totalBytes)}。`;
      } else if (freeBytes >= minFreeWarn) {
        diskStatus = "OPTIONAL";
        diskSummaryZh = `磁盘剩余空间偏紧：可用 ${formatBytes(freeBytes)}（建议批量出片至少预留 ${formatBytes(minFreeReady)}）。`;
        diskFixZh = "建议清理临时文件或将 --out 指向剩余空间更大的磁盘分区。";
      } else {
        diskStatus = "MISSING";
        diskSummaryZh = `磁盘剩余空间不足：仅剩 ${formatBytes(freeBytes)}，渲染 MP4 可能中途失败。`;
        diskFixZh = `请至少释放 ${formatBytes(minFreeReady)} 可用空间，或切换输出目录至其他磁盘分区。`;
      }
    } catch (error) {
      diskStatus = "OPTIONAL";
      diskSummaryZh = `跳过磁盘空间探测（${error instanceof Error ? error.message : String(error)}）。`;
      diskFixZh = "请人工确认输出所在磁盘至少有 2 GB 可用空间。";
    }
  }

  checks.push({
    id: "diskSpace",
    name: "Disk Free Space",
    nameZh: "磁盘剩余空间",
    status: diskStatus,
    summaryZh: diskSummaryZh,
    ...(diskFixZh ? { fixZh: diskFixZh } : {}),
    details: {
      checkedPath: existingAncestor,
      freeBytes,
      totalBytes,
      freeHuman: freeBytes !== undefined ? formatBytes(freeBytes) : undefined,
      recommendedMinBytes: minFreeReady,
    },
  });

  const counts = {
    ready: checks.filter((c) => c.status === "READY").length,
    optional: checks.filter((c) => c.status === "OPTIONAL").length,
    missing: checks.filter((c) => c.status === "MISSING").length,
  };

  const requiredIdsForRender = new Set(["node", "ffmpeg", "ffprobe", "browser", "outputDir", "diskSpace"]);
  const ready = checks
    .filter((c) => requiredIdsForRender.has(c.id))
    .every((c) => c.status !== "MISSING");

  const dryRunReady = checks
    .filter((c) => c.id === "node" || c.id === "outputDir")
    .every((c) => c.status === "READY");

  const report: DoctorReport = {
    checkedAt: new Date().toISOString(),
    platform: process.platform,
    arch: process.arch,
    targetDir,
    ready,
    dryRunReady,
    counts,
    checks,
    asrProviders,
  };

  return redactObjectSecrets(report, env);
}

/**
 * Formats a DoctorReport into a plain-language Chinese diagnostic report with one-step fix advice.
 */
export function formatDoctorReportZh(report: DoctorReport, env: NodeJS.ProcessEnv = process.env): string {
  const lines: string[] = [
    "Milkfish 本机环境一键体检报告（milkfish doctor）",
    "==================================================",
    `系统平台：${report.platform} (${report.arch})`,
    `检查目录：${report.targetDir}`,
    `体检结论：${
      report.ready
        ? "环境已就绪，可直接批量一键成片（含本地 MP4 渲染）"
        : report.dryRunReady
          ? "暂缺部分渲染依赖，但可先运行 --dry-run 生成分镜与合规报告"
          : "存在必要依赖缺失，请按下方一步修复建议处理"
    }`,
    `汇总统计：READY ${report.counts.ready} 项 ｜ OPTIONAL ${report.counts.optional} 项 ｜ MISSING ${report.counts.missing} 项`,
    "",
  ];

  for (const item of report.checks) {
    lines.push(`[${item.status}] ${item.nameZh}：${item.summaryZh}`);
    if (item.fixZh) {
      lines.push(`         修复建议：${item.fixZh}`);
    }
  }

  if (report.asrProviders.length > 0) {
    lines.push("", "ASR 后端探测明细：");
    for (const provider of report.asrProviders) {
      const state = provider.available ? "可用" : `未就绪（${provider.reason ?? "不可用"}）`;
      lines.push(`  - ${provider.provider}: ${state}`);
    }
  }

  return redactSecrets(lines.join("\n"), env);
}
