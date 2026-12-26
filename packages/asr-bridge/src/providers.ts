import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, dirname, delimiter } from "node:path";
import { fileURLToPath } from "node:url";
import { extractAudio, voicedSegments } from "./audio.js";
import { cloudConfig, detectAvailableAsrProviders, ffmpegPath, pythonExecutable } from "./detect.js";
import { applyGlossary, type Domain, type GlossaryRule } from "./glossary.js";
import { parseFunAsrJson, parseWhisperJson } from "./parsers.js";
import { run } from "./process.js";
import type { AsrTranscriptResult, Provider } from "./types.js";

export interface TranscribeOptions {
  provider?: Provider | "auto";
  domain?: Domain;
  rules?: readonly GlossaryRule[];
}

async function cloud(wav: string) {
  const config = cloudConfig();
  if (!config) throw Error("Missing ASR key or invalid API base URL");
  const form = new FormData();
  form.set("model", config.model);
  form.set("response_format", "verbose_json");
  for (const unit of ["word", "segment"]) form.append("timestamp_granularities[]", unit);
  form.set("file", new Blob([await readFile(wav)], { type: "audio/wav" }), "audio.wav");
  const response = await fetch(config.url, {
    method: "POST", body: form, headers: { Authorization: "Bearer " + config.key },
    redirect: "error", signal: AbortSignal.timeout(180_000),
  });
  if (!response.ok) throw Error("ASR HTTP " + response.status);
  return parseWhisperJson(await response.json());
}

async function recognize(provider: Exclude<Provider, "vad-segments">, dir: string, wav: string) {
  const prefix = join(dir, "audio");
  const output = prefix + ".json";
  const env = process.env;
  switch (provider) {
    case "openai": return cloud(wav);
    case "whisper.cpp":
      if (!env.WHISPER_CPP_MODEL) throw Error("Missing WHISPER_CPP_MODEL");
      await run(env.WHISPER_CPP_BIN || "whisper-cli", [
        "-m", env.WHISPER_CPP_MODEL, "-f", wav, "-l", "auto", "-oj", "-of", prefix,
      ]);
      break;
    case "whisper":
      await run(env.WHISPER_BIN || "whisper", [wav, "--output_dir", dir, "--output_format", "json",
        "--model", env.WHISPER_MODEL || "small", "--word_timestamps", "True"],
        undefined, withFFmpeg());
      break;
    case "funasr":
    case "faster-whisper": {
      const model = provider === "funasr" ? env.FUNASR_MODEL || "paraformer-zh" : env.FASTER_WHISPER_MODEL || "small";
      await run(await pythonExecutable(), ["-I", fileURLToPath(new URL("./local.py", import.meta.url)),
        provider, wav, output, model], undefined, withFFmpeg());
      break;
    }
    default: throw Error("Unknown provider");
  }
  const json = JSON.parse(await readFile(output, "utf8"));
  return provider === "funasr" ? parseFunAsrJson(json) : parseWhisperJson(json);
}

function withFFmpeg() {
  const folder = dirname(ffmpegPath());
  if (folder === ".") return process.env;
  const env = { ...process.env };
  if (process.platform === "win32") {
    for (const key of Object.keys(env)) if (/^path$/i.test(key)) delete env[key];
  }
  env.PATH = folder + delimiter + (process.env.PATH ?? "");
  return env;
}

export async function transcribe(media: string, options: TranscribeOptions = {}): Promise<AsrTranscriptResult> {
  let provider = options.provider ?? "auto";
  if (provider === "auto") {
    const available = await detectAvailableAsrProviders();
    // A configured key alone never authorizes uploading a recording.
    provider = available.find(p => p.available && p.provider !== "openai")?.provider ?? "vad-segments";
  }
  const dir = await mkdtemp(join(tmpdir(), "asr-"));
  try {
    const wav = join(dir, "audio.wav");
    const audio = await extractAudio(media, wav);
    const raw = provider === "vad-segments"
      ? { segments: voicedSegments(audio.silences, audio.durationMs), words: [] }
      : await recognize(provider, dir, wav);
    return {
      provider, ...audio, words: raw.words,
      ...applyGlossary(raw.segments, options.domain, options.rules),
    };
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
