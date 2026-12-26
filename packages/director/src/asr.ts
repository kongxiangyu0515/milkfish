import { z } from "zod";

/** UTF-16 offsets into transcript.source, end exclusive. */
export interface SourceSpan { start: number; end: number }
interface Interval { startMs: number; endMs: number }
export interface TimedWord extends Interval { text: string; sourceSpan: SourceSpan }
export interface TimedSentence extends TimedWord { words: TimedWord[] }
export interface TimedTranscript {
  source: string;
  sentences: TimedSentence[];
  durationMs: number;
  origin: "estimated" | "subtitle" | "whisper" | "funasr" | "external";
}
export interface AsrProvider<Input = Blob> {
  transcribe(input: Input, signal?: AbortSignal): Promise<TimedTranscript>;
}
export function asrProvider<Input>(
  request: (input: Input, signal?: AbortSignal) => Promise<unknown>,
  parse: (json: unknown) => TimedTranscript,
): AsrProvider<Input> {
  return { async transcribe(input, signal) { return parse(await request(input, signal)); } };
}

const ms = z.number().int().safe().nonnegative();
export function assertTimeline(items: readonly Interval[]) {
  let previous = 0;
  for (const { startMs, endMs } of items) {
    ms.parse(startMs);
    ms.parse(endMs);
    if (startMs < previous || endMs <= startMs) throw Error("Invalid or overlapping timeline");
    previous = endMs;
  }
}

export interface SplitOptions { pauseMs?: number }
const terminator = /[。？！!?；;\n]|(?<![0-9０-９])\.|\.(?![0-9０-９])/u;
function assemble(source: string, words: TimedWord[], origin: TimedTranscript["origin"],
  { pauseMs = 550 }: SplitOptions, boundaries = new Set<number>()): TimedTranscript {
  if (!words.length) throw Error("Empty transcript");
  ms.parse(pauseMs);
  assertTimeline(words);
  const sentences: TimedSentence[] = [];
  let begin = 0, pendingStop = false, quoted = false;
  for (const [i, word] of words.entries()) {
    const next = words[i + 1];
    const end = word.sourceSpan.end;
    const gap = source.slice(end, next?.sourceSpan.start);
    for (const char of word.text) if (char === '"') quoted = !quoted;
    const closingQuote = quoted && next?.text === '"';
    pendingStop ||= terminator.test(word.text) && !(word.text.endsWith(".") &&
      /[0-9０-９]/.test(source[end - 2] ?? "") && /[0-9０-９]/.test(source[end] ?? ""));
    if (next && !boundaries.has(i + 1) && next.startMs - word.endMs < pauseMs &&
      !gap.includes("\n") && (!pendingStop || closingQuote || /^[。？！!?；;”’」】]+$/u.test(next.text))) continue;
    const first = words[begin]!;
    const start = first.sourceSpan.start;
    sentences.push({ startMs: first.startMs, endMs: word.endMs, sourceSpan: { start, end },
      text: source.slice(start, end), words: words.slice(begin, i + 1) });
    begin = i + 1;
    pendingStop = false;
    if (boundaries.has(begin)) quoted = false;
  }
  return { source, sentences, durationMs: words.at(-1)!.endMs, origin };
}

// A cue provides exact endpoints only. Interpolate interior tokens by speech weight.
function tokenize(text: string, offset: number, rate: number, cue?: Interval): TimedWord[] {
  const tokens = [...text.matchAll(/\S/gu)];
  const weights = tokens.map(({ 0: c, index }) => {
    if (c === "." && /[0-9０-９]/.test(text[index! - 1] ?? "") && /[0-9０-９]/.test(text[index! + 1] ?? "")) return 1000 / rate;
    return terminator.test(c) ? 380 : /[，,、：:]/.test(c) ? 180 : 1000 / rate;
  });
  const sum = weights.reduce((a, b) => a + b, 0);
  const start = cue?.startMs ?? 0;
  const duration = cue ? cue.endMs - start : Math.round(sum);
  if (!tokens.length || duration < tokens.length) throw Error("Empty or too short cue");
  let elapsed = 0, time = start;
  return tokens.map(({ 0: text, index }, i) => {
    elapsed += weights[i]!;
    const startMs = time;
    time = Math.min(start + duration - (tokens.length - i - 1),
      Math.max(time + 1, start + Math.round(duration * elapsed / sum)));
    return { text, startMs, endMs: time, sourceSpan: { start: offset + index!, end: offset + index! + text.length } };
  });
}
export function estimateTranscript(source: string, charsPerSecond = 4.2): TimedTranscript {
  z.number().finite().positive().parse(charsPerSecond);
  return assemble(source, tokenize(source, 0, charsPerSecond), "estimated", {});
}

interface Cue extends Interval { text: string }
function fromCues(cues: Cue[], origin: TimedTranscript["origin"], options: SplitOptions, source?: string) {
  assertTimeline(cues);
  const body = source ?? cues.map(c => c.text).join(origin === "subtitle" ? "\n" : "");
  const words: TimedWord[] = [];
  const boundaries = new Set<number>();
  let cursor = 0;
  for (const cue of cues) {
    const start = body.indexOf(cue.text, cursor);
    if (start < 0 || body.slice(cursor, start).trim()) throw Error("ASR cue text mismatch");
    cursor = start + cue.text.length;
    words.push(...tokenize(cue.text, start, 4.2, cue));
    boundaries.add(words.length);
  }
  if (body.slice(cursor).trim()) throw Error("Incomplete ASR cues");
  return assemble(body, words, origin, options, boundaries);
}

function timestamp(value: string) {
  const m = /^(?:(\d+):)?([0-5]\d):([0-5]\d)[.,](\d{3})$/.exec(value);
  if (!m) throw Error("Invalid timestamp " + value);
  return ((Number(m[1] ?? 0) * 60 + Number(m[2])) * 60 + Number(m[3])) * 1000 + Number(m[4]);
}
export function parseSubtitles(input: string, options: SplitOptions = {}): TimedTranscript {
  const cues: Cue[] = [];
  for (const block of input.replace(/\r\n?/g, "\n").trim().split(/\n[ \t]*\n+/)) {
    const lines = block.trim().split("\n");
    if (/^(NOTE|STYLE|REGION)(?:\s|$)/.test(lines[0]!)) continue;
    if (/^WEBVTT(?:\s|$)/.test(lines[0]!) && !block.includes("-->")) continue;
    const i = lines.findIndex(line => line.includes("-->"));
    const match = /^(\S+)\s+-->\s+(\S+)(?:\s+.*)?$/.exec(lines[i]?.trim() ?? "");
    if (!match || i > 1 || lines.slice(i + 1).some(l => l.includes("-->"))) throw Error("Invalid subtitle cue");
    const text = lines.slice(i + 1).join("").replace(/<\/?(?:b|i|u|font|v|lang|c|ruby|rt)(?:[. \t][^>]*)?>|<[\d:.]+>/gi, "")
      .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&").trim();
    cues.push({ startMs: timestamp(match[1]!), endMs: timestamp(match[2]!), text });
  }
  return fromCues(cues, "subtitle", options);
}

const seconds = z.number().nonnegative().finite().transform(n => Math.round(n * 1000));
const whisperWord = z.object({ word: z.string().min(1), start: seconds, end: seconds });
const whisper = z.object({
  text: z.string().optional(), words: whisperWord.array().optional(),
  segments: z.array(z.object({ text: z.string(), start: seconds, end: seconds,
    words: whisperWord.array().optional() })).optional(),
});

// Bind punctuation omitted by the recognizer to the preceding word. Never skip
// unmatched digits, signs or units, even when word and transcript formats differ.
function align(text: string, tokens: Cue[], origin: "whisper" | "funasr", options: SplitOptions) {
  let cursor = 0;
  const spans = tokens.map(t => {
    const raw = t.text.trim();
    const start = text.indexOf(raw, cursor);
    if (!raw || start < 0 || /[^\s。！？!?，、；;：:“”‘’「」.,]/u.test(text.slice(cursor, start)))
      throw Error("ASR word text mismatch");
    cursor = start + raw.length;
    return { start, end: cursor };
  });
  if (/[^\s。！？!?，、；;：:“”‘’「」.,]/u.test(text.slice(cursor))) throw Error("Incomplete ASR words");
  const words = tokens.map((token, i) => {
    const start = i === 0 ? text.search(/\S/) : spans[i]!.start;
    const end = start + text.slice(start, spans[i + 1]?.start ?? text.length).trimEnd().length;
    return { ...token, text: text.slice(start, end), sourceSpan: { start, end } };
  });
  return assemble(text, words, origin, options);
}
export function parseWhisperJson(json: unknown, options: SplitOptions = {}): TimedTranscript {
  const { words, text, segments = [] } = whisper.parse(json);
  const tokens = words?.length ? words : segments.every(s => s.words?.length) ? segments.flatMap(s => s.words!) : [];
  if (tokens.length) {
    return align(text ?? (segments.length ? segments.map(s => s.text).join("") : tokens.map(t => t.word).join("")),
      tokens.map(t => ({ text: t.word, startMs: t.start, endMs: t.end })), "whisper", options);
  }
  return fromCues(segments.map(s => ({ text: s.text, startMs: s.start, endMs: s.end })), "whisper", options, text);
}

const fun = z.object({
  text: z.string().optional(), timestamp: z.array(z.tuple([ms, ms])).optional(),
  sentence_info: z.array(z.object({ text: z.string(), start: ms, end: ms })).optional(),
});
export function parseFunAsrJson(json: unknown, options: SplitOptions = {}): TimedTranscript {
  const { text, timestamp, sentence_info } = (Array.isArray(json) ? z.tuple([fun]).parse(json)[0] : fun.parse(json));
  if (sentence_info?.length)
    return fromCues(sentence_info.map(s => ({ text: s.text, startMs: s.start, endMs: s.end })), "funasr", options, text);
  if (!text || !timestamp) throw Error("Missing FunASR timestamps");
  const chars = Array.from(text).filter(c => c.trim());
  const tokens = chars.length === timestamp.length ? chars : chars.filter(c => !/[。！？!?，、；;：:“”‘’「」.,]/u.test(c));
  if (tokens.length !== timestamp.length) throw Error("FunASR timestamp count mismatch");
  return align(text, timestamp.map(([startMs, endMs], i) => ({ startMs, endMs, text: tokens[i]! })), "funasr", options);
}
