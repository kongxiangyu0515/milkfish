import { execFile, spawn, type ChildProcess } from "node:child_process";
import { createWriteStream } from "node:fs";
import { open } from "node:fs/promises";
import { basename, extname, join, resolve } from "node:path";
import type { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import busboy from "next/dist/compiled/busboy";
import {
  applyGlossary,
  parseSrt,
  toSrt,
  type AsrTranscriptResult,
  type Availability,
  type Correction,
  type Domain,
  type Provider,
  type Segment,
} from "@milkfish/asr-bridge";
import { BodyError, bodyChunks, jsonLimit, multipartLimit, videoLimit } from "./local-api";
import { parseSrtScript } from "./wizard";

export const asrMediaExtension = /\.(mp4|mov|webm|mp3|wav|m4a|aac|flac)$/i;
export const asrSrtExtension = /\.srt$/i;
export const asrAllowedExtension = /\.(mp4|mov|webm|mp3|wav|m4a|aac|flac|srt)$/i;

export type WebAsrDomain = "finance-insurance" | "ai-creator" | "general-knowledge";

export function toGlossaryDomain(domain?: WebAsrDomain): Domain | undefined {
  if (domain === "finance-insurance" || domain === "ai-creator") return domain;
  return undefined;
}

export interface AsrSetupGuide {
  headline: string;
  summary: string;
  quickSteps: string[];
  advancedCommands: string[];
}

export interface AsrAvailabilitySummary {
  readyLocal: boolean;
  readyCloud: boolean;
  readyFfmpeg: boolean;
  recommendedMode: "local" | "cloud" | "srt-fallback";
  localProviders: string[];
  setupGuide: AsrSetupGuide;
}

const PROVIDER_LABELS: Record<Provider, string> = {
  "faster-whisper": "本机离线听写（极速版）",
  funasr: "本机中文离线听写",
  whisper: "本机离线听写",
  "whisper.cpp": "本机轻量离线听写",
  openai: "云端语音听写",
  "vad-segments": "音频区间探测（待配置离线语音包）",
};

export function providerLabel(provider: Provider): string {
  return PROVIDER_LABELS[provider] ?? "本机语音处理";
}

export function summarizeAvailability(availability: Availability[]): AsrAvailabilitySummary {
  const localProviders = availability
    .filter((a) => a.available && a.provider !== "openai" && a.provider !== "vad-segments")
    .map((a) => a.provider);
  const readyLocal = localProviders.length > 0;
  const readyCloud = availability.some((a) => a.available && a.provider === "openai");
  const readyFfmpeg = availability.some((a) => a.available && a.provider === "vad-segments");
  const recommendedMode = readyLocal ? "local" : readyCloud ? "cloud" : "srt-fallback";

  return {
    readyLocal,
    readyCloud,
    readyFfmpeg,
    recommendedMode,
    localProviders,
    setupGuide: {
      headline: readyLocal
        ? "本机离线听写已就绪"
        : readyCloud
          ? "已检测到云端听写配置，可按需开启"
          : "本机暂未安装离线语音听写包",
      summary: readyLocal
        ? "上传原片后将在本机直接转写字幕，并自动纠偏金融与科技专有名词，全程不上传云端。"
        : readyCloud
          ? "你可以勾选“允许使用已配置的云端语音听写”，或直接拖入 .srt 字幕文件自动完成专有名词校对。"
          : "最省事的方式：直接拖入剪映/必剪导出的 .srt 字幕文件，立即享受专有名词纠偏与数字 100% 保护；也可一步安装本机离线听写。",
      quickSteps: [
        "方式一（零配置推荐）：直接拖入或导入 .srt 字幕文件，自动纠偏专有名词并精准对齐时间轴。",
        "方式二（本机完全离线）：安装一份轻量语音模型后重启工作台，即可上传视频一键听写。",
        "方式三（云端听写）：在本机环境变量中填写语音服务密钥后，勾选允许云端听写即可。",
      ],
      advancedCommands: [
        "pip install faster-whisper   # 推荐：本机离线听写（首次运行自动下载轻量模型）",
        "pip install funasr           # 中文口播高精度离线听写",
        "# 或配置环境变量：ASR_API_KEY / OPENAI_API_KEY（重启工作台后生效）",
      ],
    },
  };
}

export function buildCorrectionAuditSummary(
  corrections: readonly Correction[],
  domain?: WebAsrDomain,
  provider?: Provider,
  segmentCount = 0,
): string {
  if (provider === "vad-segments") {
    return `已扫描到 ${segmentCount} 段有声口播区间；当前本机暂未安装离线听写模型，建议直接拖入 .srt 字幕继续。`;
  }
  if (corrections.length > 0) {
    if (domain === "finance-insurance") {
      return `已自动纠偏 ${corrections.length} 处专有名词，全部金融数字与正负号 100% 保留未改动`;
    }
    if (domain === "ai-creator") {
      return `已自动纠偏 ${corrections.length} 处科技专有名词，全部数值与比例 100% 保留未改动`;
    }
    return `已自动纠偏 ${corrections.length} 处专有名词，全部数字与符号 100% 保留未改动`;
  }
  return domain === "finance-insurance"
    ? "已完成字幕专有名词校对，全部金融数字与正负号 100% 保留未改动"
    : "已完成字幕校对，全部专有名词与数字原样保留未改动";
}

export function correctSrtText(srtText: string, domain?: WebAsrDomain) {
  const cleaned = srtText.replace(/^\uFEFF/, "").trim();
  if (!cleaned) {
    throw new BodyError("字幕内容为空，请粘贴或导入有效的 .srt 字幕", 400);
  }
  let rawSegments: Segment[];
  try {
    rawSegments = parseSrt(cleaned);
  } catch {
    // Fallback for slightly relaxed SRT numbering or milliseconds format
    const fallback = parseSrtScript(cleaned);
    if (!fallback.length) {
      throw new BodyError("未能识别字幕时间轴，请检查是否为标准 .srt 格式", 400);
    }
    rawSegments = fallback.map(({ startMs, endMs, text }) => ({ startMs, endMs, text }));
  }
  if (!rawSegments.length) {
    throw new BodyError("字幕中没有有效的时间轴片段", 400);
  }
  const glossaryDomain = toGlossaryDomain(domain);
  const { segments, corrections } = applyGlossary(rawSegments, glossaryDomain);
  const srt = toSrt(segments);
  const durationMs = segments.at(-1)?.endMs ?? 0;
  return {
    mode: "srt-glossary" as const,
    provider: "srt-glossary" as const,
    providerLabel: "字幕专有名词校对",
    needsSetup: false,
    durationMs,
    srt,
    segments,
    silences: [],
    corrections,
    auditSummary: buildCorrectionAuditSummary(corrections, domain, undefined, segments.length),
  };
}

/** Validate container magic bytes before passing uploaded files to FFmpeg. */
export async function checkAudioVideoContainer(filePath: string, extension: string) {
  const ext = extension.toLowerCase();
  const handle = await open(filePath, "r");
  try {
    const header = Buffer.alloc(16);
    const { bytesRead } = await handle.read(header, 0, 16, 0);
    if (bytesRead < 4) throw new BodyError("媒体文件不完整，无法识别格式", 400);

    // Reject obvious text/playlist spoofing (e.g. #EXTM3U, HTML, shell script)
    const asciiStart = header.toString("ascii", 0, Math.min(bytesRead, 12));
    if (/^(#EXTM3U|#!|<!DOCTYPE|<html|ffconcat)/i.test(asciiStart)) {
      throw new BodyError("文件头校验未通过，请上传真实的音视频文件", 400);
    }

    if (ext === ".mp4" || ext === ".mov" || ext === ".m4a") {
      const box = header.toString("ascii", 4, 8);
      if (box !== "ftyp" && box !== "moov" && box !== "mdat" && box !== "wide" && box !== "free") {
        throw new BodyError("视频或音频封装格式异常，请确认是有效的 MP4 / MOV / M4A 文件", 400);
      }
      return;
    }
    if (ext === ".webm") {
      if (header.readUInt32BE(0) !== 0x1a45dfa3) {
        throw new BodyError("WebM 文件头校验失败", 400);
      }
      return;
    }
    if (ext === ".wav") {
      if (header.toString("ascii", 0, 4) !== "RIFF" || header.toString("ascii", 8, 12) !== "WAVE") {
        throw new BodyError("WAV 音频文件头校验失败", 400);
      }
      return;
    }
    if (ext === ".flac") {
      if (header.toString("ascii", 0, 4) !== "fLaC") {
        throw new BodyError("FLAC 音频文件头校验失败", 400);
      }
      return;
    }
    if (ext === ".mp3" || ext === ".aac") {
      const isId3 = header.toString("ascii", 0, 3) === "ID3";
      const isSync = header[0] === 0xff && ((header[1] ?? 0) & 0xe0) === 0xe0;
      if (!isId3 && !isSync) {
        throw new BodyError("音频文件头校验失败，请确认是有效的 MP3 / AAC 文件", 400);
      }
    }
  } finally {
    await handle.close();
  }
}

export interface ParsedAsrUpload {
  filePath: string;
  extension: string;
  isSrt: boolean;
  domain: WebAsrDomain;
  allowCloud: boolean;
}

export async function readAsrUpload(request: Request, destDir: string): Promise<ParsedAsrUpload> {
  const parser = busboy({
    headers: { "content-type": request.headers.get("content-type")!.trim() },
    limits: { files: 1, fields: 4, parts: 6, fileSize: videoLimit + 1, fieldSize: 4096 },
  });

  let domain: WebAsrDomain = "finance-insurance";
  let allowCloud = false;
  let extension = "";
  let filePath = "";
  let isSrt = false;
  let write: Promise<void> | undefined;
  let invalid: Error | undefined;

  const reject = (error = new BodyError("每次仅支持上传一个音视频或字幕文件", 400)) => {
    invalid ??= error;
    parser.destroy(invalid);
  };

  for (const event of ["filesLimit", "fieldsLimit", "partsLimit"]) {
    parser.on(event, () => reject());
  }

  parser.on("field", (key: string, value: string, info: { valueTruncated: boolean }) => {
    if (info.valueTruncated) return reject(new BodyError("参数字段过长", 400));
    if (key === "domain") {
      if (value === "finance-insurance" || value === "ai-creator" || value === "general-knowledge") {
        domain = value;
      } else {
        return reject(new BodyError("不支持的内容领域参数", 400));
      }
    } else if (key === "allowCloud") {
      allowCloud = value === "true" || value === "1";
    } else {
      return reject(new BodyError("包含未识别的表单字段", 400));
    }
  });

  parser.on("file", (key: string, file: Readable, info: { filename: string }) => {
    const ext = extname(info.filename || "").toLowerCase();
    if (key !== "file" || !asrAllowedExtension.test(ext)) {
      file.on("error", () => {});
      return reject(new BodyError("仅支持 MP4、MOV、WebM、MP3、WAV、M4A、AAC、FLAC 或 SRT 文件", 400));
    }
    extension = ext;
    isSrt = asrSrtExtension.test(ext);
    const maxBytes = isSrt ? jsonLimit : videoLimit;
    // Never incorporate user filename into disk path — fixed server-generated basename.
    filePath = join(destDir, isSrt ? "upload.srt" : "upload" + ext);
    file.on("limit", () => {
      invalid = new BodyError(isSrt ? "字幕文件不能超过 1 MiB" : "音视频文件不能超过 256 MiB", 413);
    });
    write = pipeline(
      file,
      async function* (chunks) {
        let bytes = 0;
        for await (const chunk of chunks) {
          bytes += chunk.length;
          if (bytes > maxBytes) {
            throw new BodyError(isSrt ? "字幕文件不能超过 1 MiB" : "音视频文件不能超过 256 MiB", 413);
          }
          yield chunk;
        }
      },
      createWriteStream(filePath, { flags: "wx" }),
    ).catch((error) => {
      invalid ??= error;
      parser.destroy(error);
    });
  });

  try {
    await pipeline(bodyChunks(request, multipartLimit), parser);
  } catch (error) {
    throw invalid ?? error;
  } finally {
    await write;
  }

  if (invalid) throw invalid;
  if (!write || !filePath) throw new BodyError("请选择要听写的音视频或 .srt 字幕文件", 400);
  return { filePath, extension, isSrt, domain, allowCloud };
}

function stopAsrWorker(child: ChildProcess) {
  const pid = child.pid;
  const fallback = () => {
    try {
      child.kill("SIGKILL");
    } catch {
      /* Already exited. */
    }
  };
  if (!pid || pid < 1) return fallback();
  try {
    if (process.platform === "win32") {
      execFile("taskkill.exe", ["/PID", String(pid), "/T", "/F"], { windowsHide: true, timeout: 5000 }, (err) => {
        if (err) fallback();
      });
    } else {
      process.kill(-pid, "SIGKILL");
    }
  } catch {
    fallback();
  }
}

export interface AsrWorkerOutput {
  ok: boolean;
  availability?: Availability[];
  result?: AsrTranscriptResult;
  srt?: string;
  error?: string;
}

const repoRoot = basename(process.cwd()) === "web" ? resolve("../..") : process.cwd();

export function runAsrWorker(
  payload: { action: "detect" | "transcribe"; mediaPath?: string; domain?: Domain; allowCloud?: boolean },
  timeoutMs = 120_000,
): Promise<AsrWorkerOutput> {
  return new Promise((resolvePromise, rejectPromise) => {
    const workerScript = join(repoRoot, "apps", "web", "scripts", "asr-worker.ts");
    const child = spawn(process.execPath, ["--import", "tsx", workerScript, JSON.stringify(payload)], {
      cwd: repoRoot,
      shell: false,
      detached: process.platform !== "win32",
      windowsHide: true,
      stdio: ["ignore", "pipe", "pipe"],
    });

    const stdoutChunks: Buffer[] = [];
    let settled = false;
    let totalStdout = 0;
    const maxOutput = 16 * 1024 * 1024;

    const finish = (fn: () => void, terminate = false) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (terminate) {
        stopAsrWorker(child);
        child.stdout.destroy();
        child.stderr.destroy();
        child.unref();
      }
      fn();
    };

    const timer = setTimeout(() => {
      finish(
        () => rejectPromise(new BodyError("语音听写超时，任务已安全终止，请缩短片段或导入 .srt 字幕", 504)),
        true,
      );
    }, timeoutMs);

    child.stdout.on("data", (chunk: Buffer) => {
      totalStdout += chunk.length;
      if (totalStdout > maxOutput) {
        finish(() => rejectPromise(new BodyError("听写结果体积超出限制", 500)), true);
        return;
      }
      stdoutChunks.push(chunk);
    });

    child.once("error", () => {
      finish(() => rejectPromise(new BodyError("无法启动本机语音听写服务，请稍后重试", 500)));
    });

    child.once("close", (code) => {
      finish(() => {
        const raw = Buffer.concat(stdoutChunks).toString("utf8").trim();
        const jsonLine = raw.split(/\r?\n/).reverse().find((line) => line.trim().startsWith("{"));
        if (!jsonLine) {
          return rejectPromise(new BodyError("本机语音听写未能返回结果，请检查视频音轨或直接导入 .srt 字幕", 500));
        }
        try {
          const parsed = JSON.parse(jsonLine) as AsrWorkerOutput;
          if (!parsed.ok || (code !== 0 && !parsed.result)) {
            return rejectPromise(new BodyError("语音听写执行失败，请确认视频包含有效人声轨道", 500));
          }
          resolvePromise(parsed);
        } catch {
          rejectPromise(new BodyError("语音听写结果解析失败，请稍后重试", 500));
        }
      });
    });
  });
}
