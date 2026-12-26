import { createRequire } from "node:module";
import { stat } from "node:fs/promises";
import { delimiter, join } from "node:path";
import { run } from "./process.js";
import type { Provider } from "./types.js";

export function ffmpegPath() {
  if (process.env.FFMPEG_PATH) return process.env.FFMPEG_PATH;
  try { return createRequire(import.meta.url)("@ffmpeg-installer/ffmpeg").path as string; }
  catch { return "ffmpeg"; }
}

export function cloudConfig() {
  const { OPENAI_API_KEY, OPENAI_BASE_URL, ASR_API_KEY, ASR_BASE_URL, ASR_MODEL } = process.env;
  const key = (ASR_API_KEY || OPENAI_API_KEY)?.trim();
  if (!key) return;
  try {
    const base = new URL(ASR_BASE_URL || OPENAI_BASE_URL || "https://api.openai.com/v1");
    if (base.username || base.password || base.search || base.hash) return;
    if (base.protocol !== "https:" && !(base.protocol === "http:" &&
      ["localhost", "127.0.0.1", "[::1]"].includes(base.hostname))) return;
    base.pathname = base.pathname.replace(/\/+$/, "") + "/audio/transcriptions";
    return { url: base.href, key, model: ASR_MODEL || "whisper-1" };
  } catch { return; }
}

// Skip Windows Store execution aliases, which can open a GUI instead of Python.
async function pythonPath() {
  if (process.env.ASR_PYTHON) return process.env.ASR_PYTHON;
  if (process.platform !== "win32") return "python3";
  for (const folder of (process.env.PATH ?? "").split(delimiter)) {
    if (!folder || /WindowsApps/i.test(folder)) continue;
    const file = join(folder, "python.exe");
    if (await stat(file).then(s => s.isFile(), () => false)) return file;
  }
}

export interface Availability { provider: Provider; available: boolean; reason?: string }
// Bound filesystem probes too, e.g. a model on a disconnected network drive.
async function bounded<T>(task: Promise<T>, timeout: number, fallback: T): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  try {
    return await Promise.race([task.catch(() => fallback), new Promise<T>(resolve => {
      timer = setTimeout(() => resolve(fallback), timeout);
    })]);
  } finally { clearTimeout(timer); }
}

export async function detectAvailableAsrProviders(timeoutMs = 3500): Promise<Availability[]> {
  const timeout = Math.max(1, Math.min(10000, Math.floor(timeoutMs) || 3500));
  const probe = async (exe: string, args: string[]) =>
    run(exe, args, timeout).then(() => true, () => false);
  const modules = pythonPath().then(async exe => {
    if (!exe) return "";
    const code = "import importlib.util as u; print(' '.join(m for m in ('funasr','faster_whisper') if u.find_spec(m)))";
    return (await run(exe, ["-I", "-c", code], timeout)).stdout;
  }).catch(() => "");
  const { WHISPER_CPP_MODEL, WHISPER_CPP_BIN, WHISPER_BIN } = process.env;
  const [ffmpeg, python, whisper, cpp, model] = await Promise.all([
    probe(ffmpegPath(), ["-version"]), bounded(modules, timeout, ""), probe(WHISPER_BIN || "whisper", ["--help"]),
    probe(WHISPER_CPP_BIN || "whisper-cli", ["--help"]),
    WHISPER_CPP_MODEL && bounded(stat(WHISPER_CPP_MODEL).then(s => s.isFile()), timeout, false),
  ]);
  function status(provider: Provider, ready: boolean, missing: string): Availability {
    return ffmpeg && ready ? { provider, available: true }
      : { provider, available: false, reason: ffmpeg ? missing : "FFmpeg unavailable" };
  }
  return [
    status("faster-whisper", python.includes("faster_whisper"), "Python faster_whisper unavailable"),
    status("funasr", python.includes("funasr"), "Python funasr unavailable"),
    status("whisper", whisper, "whisper CLI unavailable"),
    status("whisper.cpp", cpp && !!model, "Requires whisper-cli and WHISPER_CPP_MODEL"),
    status("openai", !!cloudConfig(), "Missing API key or invalid base URL"),
    status("vad-segments", ffmpeg, "FFmpeg unavailable"),
  ];
}

export async function pythonExecutable() {
  const file = await pythonPath();
  if (!file) throw Error("Set ASR_PYTHON to a Python executable");
  return file;
}
