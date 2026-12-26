export type Provider = "faster-whisper" | "whisper" | "whisper.cpp" | "funasr" | "openai" | "vad-segments";
export interface Interval { startMs: number; endMs: number }
export interface Segment extends Interval { text: string }
export interface Correction { before: string; after: string; startMs: number; rule: string }
export interface AsrTranscriptResult {
  provider: Provider;
  durationMs: number;
  segments: Segment[];
  /** Original recognizer tokens. Never synthesize timing for corrected text. */
  words: Segment[];
  silences: Interval[];
  corrections: Correction[];
}

export function validateInterval(t: Interval) {
  if (!Number.isSafeInteger(t.startMs) || !Number.isSafeInteger(t.endMs)
    || t.startMs < 0 || t.endMs <= t.startMs) throw Error("Invalid timestamp interval");
}
