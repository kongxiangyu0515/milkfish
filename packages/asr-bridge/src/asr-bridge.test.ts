import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  applyGlossary, detectAvailableAsrProviders, extractAudio, parseFunAsrJson, parseSilences,
  parseSrt, parseWhisperJson, toSrt, transcribe, voicedSegments,
} from "./index.js";
import { ffmpegPath } from "./detect.js";
import { run } from "./process.js";
import * as processes from "./process.js";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("native timelines", () => {
  it("converts verbose_json seconds once and prefers top-level tokens", () => {
    const words = [{ word: " 永名", start: 0.1236, end: 1.23 }];
    const segments = [{ text: "永名。", start: 0, end: 1.4, words }];
    const result = parseWhisperJson({ segments, words });
    expect(result.segments).toEqual([{ text: "永名。", startMs: 0, endMs: 1400 }]);
    expect(result.words).toEqual([{ text: "永名", startMs: 124, endMs: 1230 }]);
    expect(parseWhisperJson({ segments })).toEqual(result);
    expect(parseWhisperJson({ words }).segments).toEqual(result.words);
  });
  it("reads whisper.cpp offsets in ms", () => {
    expect(parseWhisperJson({ transcription: [{ offsets: { from: 25, to: 70 }, text: "你" }] }))
      .toEqual({ segments: [{ startMs: 25, endMs: 70, text: "你" }], words: [] });
  });
  it("keeps punctuation in cues when its rounded duration is zero", () => {
    const r = parseWhisperJson({ words: [
      { word: "好", start: 0, end: 1 }, { word: "。", start: 1.0001, end: 1.0004 },
    ] });
    expect(r.words).toEqual([{ text: "好", startMs: 0, endMs: 1000 }]);
    expect(r.segments[0]!.text).toBe("好。");
  });
  it("keeps FunASR sentences and raw word timing", () => {
    const data = [{ text: "永名。", timestamp: [[12, 100], [100, 210]],
      sentence_info: [{ text: "永名。", start: 12, end: 240 }] }];
    expect(parseFunAsrJson(data)).toEqual({
      segments: [{ text: "永名。", startMs: 12, endMs: 240 }],
      words: [{ text: "永", startMs: 12, endMs: 100 }, { text: "名", startMs: 100, endMs: 210 }],
    });
  });
  it("splits repeated characters, punctuation and long pauses without dropping text", () => {
    const r = parseFunAsrJson({ text: "看看。AI 好", timestamp: [[0, 50], [50, 100], [100, 300], [925, 950]] });
    expect(r.segments.map(s => s.text)).toEqual(["看看。", "AI", "好"]);
    expect(r.words.map(s => s.text)).toEqual(["看", "看", "AI", "好"]);
  });
  it("rejects invalid or untimed speech", () => {
    expect(() => parseWhisperJson({ text: "无时间" })).toThrow();
    expect(() => parseWhisperJson({ segments: [{ text: "错", start: 2, end: 1 }] })).toThrow();
    expect(() => parseFunAsrJson({ text: "错位", timestamp: [[0, 10]] })).toThrow();
  });
  it("round trips UTF-8 multiline cues, BOM, CRLF and long hours", () => {
    const input = [{ text: "中文\n-6.49%", startMs: 4, endMs: 2000 },
      { text: "Codex", startMs: 360000001, endMs: 360001001 }];
    const body = toSrt(input);
    expect(body).toContain("100:00:00,001 --> 100:00:01,001");
    expect(parseSrt("\uFEFF" + body.replace(/\n/g, "\r\n"))).toEqual(input);
    expect(parseSrt(toSrt([]))).toEqual([]);
    expect(() => parseSrt("1\n00:60:00,000 --> 00:00:02,000\n坏")).toThrow();
  });
  it("escapes every cue arrow while preserving literal entities and ampersands", () => {
    const input = [{ startMs: 0, endMs: 1000, text: "A --> B --> C\n--&gt; &amp; & -->" }];
    const body = toSrt(input);
    expect(body.match(/-->/g)).toHaveLength(1);
    expect(body).toContain("A --&gt; B --&gt; C");
    expect(parseSrt(body)).toEqual(input);
    expect(() => parseSrt(body.replace("--&gt;", "-->"))).toThrow("Invalid SRT cue");
  });
  it("refuses overlapping cues at export and accepts adjacent cues", () => {
    const first = { text: "一", startMs: 0, endMs: 1000 };
    const second = { text: "二", startMs: 1000, endMs: 2000 };
    expect(() => toSrt([first, { ...second, startMs: 999 }])).toThrow(/overlap/i);
    expect(parseSrt(toSrt([first, second]))).toEqual([first, second]);
  });
});

describe("auditable glossary", () => {
  const input = (text: string) => [{ text, startMs: 123, endMs: 2000 }];
  const numbers = "-6.49% 3%~5% 1.89亿 +225 2 2 5 方案-5 6 7 领取2 2 5% 计划5 6 7万";
  it("only joins explicitly labeled plan digits and records every correction", () => {
    const source = input("归元红利 规原红利 永名 爱阿阿 I R R 保单现价 现价价值 方案2 2 5 计划 5 6 7；" + numbers);
    const r = applyGlossary(source, "finance-insurance");
    expect(r.segments[0]!.text).toBe("归原红利 归原红利 永明 IRR IRR 现金价值 现金价值 方案225 计划 567；" + numbers);
    expect(r.corrections).toHaveLength(9);
    expect(r.corrections[0]).toEqual({ before: "归元红利", after: "归原红利", startMs: 123, rule: "reversion" });
    expect(source[0]!.text).toContain("永名");
    expect(applyGlossary(r.segments, "finance-insurance").corrections).toEqual([]);
  });
  it("uses domain boundaries and protects numbers from custom rules", () => {
    const r = applyGlossary(input("永名 科德克斯 code x 克劳德 瑞莫申 吉米尼 M C P 蓝词 " + numbers),
      "ai-creator", [{ id: "extra", pattern: /蓝词/g, replacement: "蓝图" },
        { id: "bad", pattern: /-6.49%|亿|~|\d+/g, replacement: "0" }]);
    expect(r.segments[0]!.text).toBe("永名 Codex Codex Claude Remotion Gemini MCP 蓝图 " + numbers);
    expect(r.corrections).toHaveLength(7);
  });
  it("recognizes a named plan without touching unrelated or signed digits", () => {
    const r = applyGlossary(input("2 2 5方案，5 6 7 提取法，2 2 5，-5 6 7计划。"), "finance-insurance");
    expect(r.segments[0]!.text).toBe("225方案，567 提取法，2 2 5，-5 6 7计划。");
  });
  it("protects signed plan-like numbers, currencies, ranges and thousands separators", () => {
    const source = input("＋2 2 5方案 －5 6 7计划 ± 2 2 5方案 1,2 2 5方案 1，5 6 7计划 " +
      "提取 2 2 5 - 300 提取2 2 5−300 领取 2 2 5,000 领取 5 6 7，000 领取 2 2 5 千 " +
      "缴费 2 2 5 美元 领取 2 2 5 港币 计划5 6 7 百 领取 2 2 5 ＋ 1 计划5 6 7 ± 2 " +
      "美元 2 2 5方案 ￥5 6 7计划 计划 5 6 7 -6.49%");
    expect(applyGlossary(source, "finance-insurance")).toEqual({ segments: source, corrections: [] });
  });
  it("prevents custom rules from deleting or introducing signs", () => {
    const source = input("＋225 －567 ±3% −6.49% 3–5 3—5 正负");
    expect(applyGlossary(source, "finance-insurance", [
      { id: "remove", pattern: /[＋－±−–—]/gu, replacement: "X" },
      { id: "insert", pattern: /正负/gu, replacement: "±" },
    ])).toEqual({ segments: source, corrections: [] });
  });
});

describe("real FFmpeg and provider routing", () => {
  let dir: string, media: string;
  beforeAll(async () => {
    dir = await mkdtemp(join(tmpdir(), "ASR 测试 "));
    media = join(dir, "input & $(test).wav");
    await run(ffmpegPath(), ["-nostdin", "-f", "lavfi", "-i",
      "sine=frequency=600:duration=2:sample_rate=44100", "-af", "volume=0:enable='between(t,0.5,1.5)'",
      "-ac", "2", media]);
  });
  afterAll(async () => { if (dir) await rm(dir, { force: true, recursive: true }); });

  it("outputs 16 kHz mono PCM and measures the muted second", async () => {
    const wav = join(dir, "out.wav");
    const { durationMs, silences } = await extractAudio(media, wav);
    const buf = await readFile(wav);
    expect(buf.toString("ascii", 0, 4)).toBe("RIFF");
    expect(buf.readUInt16LE(22)).toBe(1);
    expect(buf.readUInt32LE(24)).toBe(16000);
    expect(buf.readUInt16LE(34)).toBe(16);
    expect(durationMs).toBe(2000);
    expect(silences).toHaveLength(1);
    expect(Math.abs(silences[0]!.startMs - 500)).toBeLessThan(50);
    expect(Math.abs(silences[0]!.endMs - 1500)).toBeLessThan(50);
  });
  it("closes trailing silence and handles all-silent media", () => {
    const gaps = parseSilences("[silencedetect @ 0] silence_start: -0.001", 1000);
    expect(voicedSegments(gaps, 1000)).toEqual([]);
    expect(voicedSegments([], 1000)).toEqual([{ startMs: 0, endMs: 1000, text: "[有声片段]" }]);
  });
  it("detects safely without exposing credentials or uploading audio in auto mode", async () => {
    vi.stubEnv("ASR_API_KEY", "fixture-key").stubEnv("ASR_BASE_URL", "https://example.invalid/v1");
    for (const key of ["ASR_PYTHON", "WHISPER_BIN", "WHISPER_CPP_BIN"]) vi.stubEnv(key, join(dir, "missing"));
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    const result = await detectAvailableAsrProviders();
    expect(result).toHaveLength(6);
    expect(result.filter(p => p.available).map(p => p.provider)).toEqual(["openai", "vad-segments"]);
    expect(JSON.stringify(result)).not.toContain("fixture-key");
    expect((await transcribe(media)).provider).toBe("vad-segments");
    expect(fetch).not.toHaveBeenCalled();
  }, 12000);
  it("bounds subprocess runtime and tolerates missing FFmpeg", async () => {
    await expect(run(process.execPath, ["-e", "setTimeout(()=>{},5000)"], 50)).rejects.toThrow(/timeout/);
    vi.stubEnv("FFMPEG_PATH", join(dir, "missing"));
    expect((await detectAvailableAsrProviders(50)).every(p => !p.available)).toBe(true);
  });
  it("posts normalized WAV and preserves raw words beside corrected subtitles", async () => {
    vi.stubEnv("ASR_API_KEY", "  fixture-key\r\n").stubEnv("ASR_BASE_URL", "https://example.invalid/v1/");
    vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
      expect(url).toBe("https://example.invalid/v1/audio/transcriptions");
      expect(init.headers).toEqual({ Authorization: "Bearer fixture-key" });
      const form = init.body as FormData;
      expect(form.get("response_format")).toBe("verbose_json");
      expect(form.getAll("timestamp_granularities[]")).toEqual(["word", "segment"]);
      expect((form.get("file") as Blob).type).toBe("audio/wav");
      return Response.json({ words: [{ word: "永名", start: 0, end: 0.4 }] });
    });
    const r = await transcribe(media, { provider: "openai", domain: "finance-insurance" });
    expect(r.words[0]!.text).toBe("永名");
    expect(r.segments[0]!.text).toBe("永明");
    expect(r.corrections).toHaveLength(1);
    expect(r.silences).toHaveLength(1);
  });
  it.each(["faster-whisper", "funasr", "whisper", "whisper.cpp"] as const)(
    "routes %s through a local JSON file with separate arguments", async provider => {
      vi.stubEnv("ASR_PYTHON", "python-fixture").stubEnv("WHISPER_CPP_MODEL", "model & demo.bin");
      const original = processes.run;
      const spy = vi.spyOn(processes, "run").mockImplementation(async (file, args, ...rest) => {
        if (file === ffmpegPath()) return original(file, args, ...rest);
        if (provider !== "whisper.cpp" && process.platform === "win32") {
          expect(Object.keys(rest[1]!).filter(key => /^path$/i.test(key))).toHaveLength(1);
        }
        const part = { text: "科德克斯", start: 0, end: 1 };
        let output: string;
        let data: unknown = { segments: [part] };
        if (provider === "whisper.cpp") {
          expect(args).toContain("model & demo.bin");
          output = args[args.indexOf("-of") + 1] + ".json";
          data = { transcription: [{ text: part.text, offsets: { from: 0, to: 1000 } }] };
        } else if (provider === "whisper") {
          output = join(args[args.indexOf("--output_dir") + 1]!, "audio.json");
        } else {
          expect(args[2]).toBe(provider);
          output = args[4]!;
          if (provider === "funasr") data = [{ sentence_info: [{ ...part, end: 1000 }] }];
        }
        await writeFile(output, JSON.stringify(data));
        return { stdout: "", stderr: "" };
      });
      const r = await transcribe(media, { provider, domain: "ai-creator" });
      expect(r.segments).toEqual([{ text: "Codex", startMs: 0, endMs: 1000 }]);
      expect(spy).toHaveBeenCalledTimes(2);
    });
  it("exports matching JSON and SRT via the bin entrypoint", async () => {
    const cli = fileURLToPath(new URL("../bin/asr-bridge.mjs", import.meta.url));
    const out = join(dir, "result.srt");
    await run(process.execPath, [cli, "transcribe", media, "--provider", "vad-segments",
      "--domain", "finance-insurance", "--out", out]);
    const json = JSON.parse(await readFile(join(dir, "result.json"), "utf8"));
    expect(json.segments).toHaveLength(2);
    expect(parseSrt(await readFile(out, "utf8"))).toEqual(json.segments);
    expect(json).toMatchObject({ provider: "vad-segments", words: [], corrections: [] });
  }, 12000);
});
