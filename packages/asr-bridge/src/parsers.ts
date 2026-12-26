import { type Segment, validateInterval } from "./types.js";

function record(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw Error("Expected ASR object");
  return value as Record<string, unknown>;
}
function rows(value: unknown) {
  if (value === undefined) return [];
  if (!Array.isArray(value)) throw Error("Expected ASR list");
  return value.map(record);
}
function cue(text: unknown, start: unknown, end: unknown, scale = 1): Segment {
  if (typeof text !== "string" || !text.trim() || typeof start !== "number" || typeof end !== "number")
    throw Error("Missing ASR text or timestamps");
  const segment = { text: text.trim(), startMs: Math.round(start * scale), endMs: Math.round(end * scale) };
  validateInterval(segment);
  return segment;
}
function parsed(segments: Segment[], words: Segment[]) {
  for (const items of [segments, words]) {
    if (items.some((s, i) => i && items[i - 1]!.startMs > s.startMs)) throw Error("Unordered ASR timestamps");
  }
  return { segments, words };
}

export function parseWhisperJson(json: unknown) {
  const data = record(json);
  if (data.transcription !== undefined) {
    const segments = rows(data.transcription).map(t => {
      const offsets = record(t.offsets);
      return cue(t.text, offsets.from, offsets.to);
    });
    return parsed(segments, []);
  }
  const parts = rows(data.segments);
  const top = rows(data.words);
  const tokens = top.length ? top : parts.flatMap(t => rows(t.words));
  // Whisper sometimes emits zero-duration punctuation. Keep it in the cue only.
  const words = tokens.filter(({ start, end }) => !(typeof start === "number" && typeof end === "number"
    && start >= 0 && end >= start && Number.isFinite(end) && Math.round(start * 1000) === Math.round(end * 1000)))
    .map(w => cue(w.word ?? w.text, w.start, w.end, 1000));
  const segments = parts.map(s => cue(s.text, s.start, s.end, 1000));
  if (!segments.length && words.length) {
    segments.push(cue(data.text ?? tokens.map(w => w.word ?? w.text).join(""),
      words[0]!.startMs, words.at(-1)!.endMs));
  }
  if (!segments.length && (!Array.isArray(data.segments) || String(data.text ?? "").trim()))
    throw Error("Missing Whisper timestamps");
  return parsed(segments, words);
}

// FunASR timestamps are milliseconds. Punctuation and spaces may be unaligned.
function funWords(text: unknown, timestamps: unknown): Segment[] {
  if (typeof text !== "string" || !Array.isArray(timestamps)) throw Error("Missing FunASR timestamps");
  const chars = Array.from(text).filter(c => c.trim());
  const units = [chars, chars.filter(c => !/[。！？!?，、；;：:“”‘’「」.,]/u.test(c)),
    text.match(/[A-Za-z]+|[^\s。！？!?，、；;：:“”‘’「」.,]/gu) ?? []]
    .find(list => list.length === timestamps.length);
  if (!units) throw Error("FunASR timestamp count mismatch");
  return timestamps.map((pair, i) => {
    if (!Array.isArray(pair) || pair.length !== 2) throw Error("Invalid FunASR timestamp");
    return cue(units[i], pair[0], pair[1]);
  });
}

export function parseFunAsrJson(json: unknown) {
  if (Array.isArray(json) && json.length !== 1) throw Error("Expected one FunASR recording");
  const data = record(Array.isArray(json) ? json[0] : json);
  const sentences = rows(data.sentence_info);
  const segments = sentences.map(s => cue(s.text, s.start, s.end));
  let words: Segment[] = [];
  if (segments.length) {
    // ITN can collapse many spoken tokens into a single number. Prefer exact
    // sentence timing over guessing token alignment for normalized text.
    try {
      words = data.timestamp ? funWords(data.text, data.timestamp)
        : sentences.flatMap(s => s.timestamp ? funWords(s.text, s.timestamp) : []);
    } catch { words = []; }
  } else {
    words = funWords(data.text, data.timestamp);
    if (words.length) {
      let first = 0;
      let offset = 0;
      let cursor = 0;
      const text = data.text as string;
      for (const [i, word] of words.entries()) {
        const next = words[i + 1];
        const end = text.indexOf(word.text, cursor) + word.text.length;
        cursor = end;
        const boundary = next ? text.indexOf(next.text, end) : text.length;
        if (!next || /[。！？!?；;]/u.test(text.slice(end - word.text.length, boundary)) || next.startMs - word.endMs >= 550) {
          segments.push(cue(text.slice(offset, boundary), words[first]!.startMs, word.endMs));
          offset = boundary;
          first = i + 1;
        }
      }
    }
  }
  return parsed(segments, words);
}
