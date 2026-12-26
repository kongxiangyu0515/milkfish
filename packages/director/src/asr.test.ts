import { expect, it } from "vitest";
import { asrProvider, directStoryboard, estimateTranscript, parseFunAsrJson, parseSubtitles, parseWhisperJson } from "./index";

it("preserves the original source, approximates 4.2 characters/s and weights pauses", () => {
  expect(estimateTranscript("一二三四五六七八九十").durationMs).toBe(2381);
  const source = "  一二，三四。\n 📊预期-6.49%！";
  const result = estimateTranscript(source);
  expect(result.durationMs).toBeGreaterThan(estimateTranscript(source.replace(/[，。！]/g,"")).durationMs);
  expect(result.sentences.map(s => s.text)).toEqual(["一二，三四。","📊预期-6.49%！"]);
  for (const w of result.sentences.flatMap(s => s.words))
    expect(source.slice(w.sourceSpan.start, w.sourceSpan.end)).toBe(w.text);
  expect(estimateTranscript("“分红保证吗？”翻开合同。").sentences.map(s => s.text))
    .toEqual(["“分红保证吗？”", "翻开合同。"]);
  expect(estimateTranscript('先问。"分红保证吗？"翻开合同。').sentences.map(s => s.text))
    .toEqual(["先问。", '"分红保证吗？"', "翻开合同。"]);
});

it("handles VTT cue IDs, settings, notes, inline tags, CRLF and punctuation", () => {
  const vtt = "\uFEFFWEBVTT\r\n\r\nNOTE note\r\n\r\nid\r\n00:01.023 --> 00:04.508 line:90%\r\n" +
    "<b>收益-6.49%。</b>注意！\r\n\r\n01:00:05.060 --> 01:00:09.110\r\n非保证。";
  const result = parseSubtitles(vtt);
  expect(result.sentences.map(s => s.text)).toEqual(["收益-6.49%。","注意！","非保证。"]);
  expect(result.sentences[0]!.startMs).toBe(1023);
  expect(result.sentences[1]!.endMs).toBe(4508);
  expect(result.sentences[2]!.startMs).toBe(3605060);
});

it("uses Whisper seconds, actual word boundaries and configurable pauses", async () => {
  const words = [{ word: "演示", start: 0.002, end: 1.2 }, { word: " -6.49%", start: 1.25, end: 2.525 },
    { word: "非保证", start: 3.2, end: 5.401 }];
  const body = { text: "演示 -6.49% 非保证。", words };
  const provider = asrProvider(async (sample: string) => ({ ...body, sample }), parseWhisperJson);
  const transcript = await provider.transcribe("recording");
  expect(transcript.sentences.map(s => [s.text, s.startMs, s.endMs])).toEqual([
    ["演示 -6.49%",2,2525],["非保证。",3200,5401]]);
  expect(parseWhisperJson(body, { pauseMs: 800 }).sentences).toHaveLength(1);
  expect((await directStoryboard(transcript)).shots[0]?.entities.map(e => e.raw)).toContain("-6.49%");
  expect(parseWhisperJson({ segments: [{ start: 1, end: 3.205, text: "一句。再来。" }] }).durationMs).toBe(3205);
});

it("uses FunASR millisecond sentence_info or character timestamps without punctuation loss", () => {
  const result = parseFunAsrJson([{ text: "你好。再见！", timestamp: [[5,200],[220,410],[450,802],[820,1000]] }]);
  expect(result.sentences.map(s => [s.text, s.endMs])).toEqual([["你好。",410],["再见！",1000]]);
  expect(parseFunAsrJson({ sentence_info: [{ start: 40, end: 504, text: "原文" }] }).durationMs).toBe(504);
});

it("rejects malformed, overlapping or incomplete responses instead of inventing timings", () => {
  expect(() => estimateTranscript("  ")).toThrow();
  expect(() => estimateTranscript("你好", 0)).toThrow();
  expect(() => parseSubtitles("00:60.111 --> 00:70.000\n错")).toThrow();
  expect(() => parseSubtitles("00:00.000 --> 00:02.000\n甲\n\n00:01.123 --> 00:03.321\n乙")).toThrow();
  expect(() => parseWhisperJson({ text: "-6%", words: [{ word: "6%", start: 0, end: 2 }] })).toThrow();
  expect(() => parseFunAsrJson({ text: "你好", timestamp: [[0,100]] })).toThrow();
});
