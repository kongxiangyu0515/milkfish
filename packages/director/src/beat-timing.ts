import type { TimedSentence } from "./asr";
import { displayFields, evidenceTokens } from "./information-gain";
import { numericView } from "./numeric-text";
import type { Beat, Direction, TimingProfile } from "./types";

/**
 * V2.4 beat-level keyword timing.
 *
 * A card no longer starts at the head of the subtitle cue. The director locates
 * the spoken character position of the card's core number / keyword, estimates
 * when that syllable is voiced (weighting punctuation pauses and Latin letters),
 * then fires the entrance 80–120 ms early so the eye lands on the same beat as
 * the ear. The phase budget also guarantees a readable hold and a soft exit.
 */

/** Visual anticipation ahead of the spoken keyword, inside the 80–120 ms window. */
export const ANTICIPATION_MS = 100;

/** Simple metric / 花字: quick entrance, long enough reading hold, soft exit. */
export const SIMPLE_TIMING = { enterMs: 360, holdMs: 2200, exitMs: 600 } as const;
/** Complex table / comparison / payback timeline: slower in, much longer hold. */
export const COMPLEX_TIMING = { enterMs: 420, holdMs: 3200, exitMs: 700 } as const;

const COMPLEX_EFFECTS = new Set([
  "insurance-metrics", "withdrawal-summary-table", "payback-milestones", "guaranteed-split-bar",
  "model-benchmark-card", "bar-compare-chart", "analogy-columns", "step-flow-cards",
  "workflow-pipeline-card", "talking-points-rail", "three-point-takeaway",
]);

/** Spoken-duration weight of one character: pauses cost time, letters are fast. */
function speechWeight(text: string): number {
  let total = 0;
  for (const char of text) {
    if (/\s/.test(char)) continue;
    if (/[。！？!?；;]/.test(char)) total += 2.2;
    else if (/[，,、：:]/.test(char)) total += 1.3;
    else if (/[%％]/.test(char)) total += 1.6;
    else if (/[A-Za-z]/.test(char)) total += 0.4;
    else total += 1;
  }
  return total;
}

export interface Anchor {
  text: string;
  index: number;
}

const CUE = /总结|汇总|几种|收藏|对比|记住|结论|最后|首先|其[次实]/;

/**
 * The anchor is the earliest *salient* written fact on the card:
 * a number from the headline/keyword, then any displayed number, then the
 * headline text, then a pack entity, then a spoken summary cue.
 */
export function locateAnchor(beat: Beat, direction: Direction): Anchor {
  const text = beat.text;
  const view = numericView(text);
  const params = direction.params ?? {};
  const at = (candidate: string) => {
    if (!candidate) return;
    const number = /^[+−负-]?\s*\d/.test(numericView(candidate));
    for (let index = text.indexOf(candidate); index >= 0; index = text.indexOf(candidate, index + 1)) {
      if (number && (/[\d.]/.test(view[index - 1] ?? "") || /^\.?\d/.test(view.slice(index + candidate.length)))) continue;
      return { text: candidate, index };
    }
  };
  const fields = displayFields(params);
  const model = beat.entities.find(e => e.kind === "model" && fields.some(field => field.includes(e.raw)));
  if (model) return { text: model.raw, index: model.sourceSpan.start - beat.sourceSpan.start };
  for (const key of ["keyword", "headline"]) {
    const value = params[key];
    if (typeof value !== "string") continue;
    const numeric = evidenceTokens(value).map(token => at(token)).filter(Boolean);
    const found = numeric[0] ?? at(value);
    if (found) return found;
  }
  for (const field of fields) {
    for (const token of evidenceTokens(field)) {
      const found = at(token);
      if (found) return found;
    }
  }
  for (const field of fields) {
    for (const piece of field.split(/[：:=·/｜|=]/)) {
      const found = Array.from(piece).length >= 2 ? at(piece) : undefined;
      if (found) return found;
    }
  }
  for (const entity of beat.entities) {
    if (entity.kind === "risk") continue;
    const found = at(entity.raw);
    if (found) return found;
  }
  const cue = CUE.exec(text);
  if (cue) return { text: cue[0], index: cue.index };
  const head = /^[\p{L}\p{N}]{1,4}/u.exec(text)?.[0] ?? text.slice(0, 1);
  return { text: head, index: Math.max(0, text.indexOf(head)) };
}

/** Estimated onset of a character offset, using ASR word spans when present. */
export function onsetMs(beat: Pick<Beat, "text" | "sourceSpan" | "startMs" | "endMs">, sentence: TimedSentence | undefined, anchorIndex: number): number {
  const absolute = beat.sourceSpan.start + anchorIndex;
  if (sentence?.words.length) {
    for (const word of sentence.words) {
      if (word.sourceSpan.end <= absolute) continue;
      if (word.sourceSpan.start >= absolute) return word.startMs;
      const total = speechWeight(word.text) || 1;
      const before = speechWeight(word.text.slice(0, Math.max(0, absolute - word.sourceSpan.start)));
      return word.startMs + Math.round((word.endMs - word.startMs) * (before / total));
    }
    return sentence.endMs;
  }
  const total = speechWeight(beat.text) || 1;
  const before = speechWeight(beat.text.slice(0, anchorIndex));
  return beat.startMs + Math.round((beat.endMs - beat.startMs) * (before / total));
}

function rowCount(params: Record<string, unknown>): number {
  let rows = 0;
  for (const value of Object.values(params)) {
    if (Array.isArray(value) && value.every(item => typeof item === "string")) rows = Math.max(rows, value.length);
  }
  return rows;
}

/**
 * Timing profile for one card. `triggerOffsetMs` is measured from the original
 * sentence start and already contains the visual anticipation.
 */
export function beatTiming(beat: Beat, direction: Direction, sentence?: TimedSentence): TimingProfile {
  const { text: beatAnchorText, index } = locateAnchor(beat, direction);
  const onset = onsetMs(beat, sentence, index);
  const triggerOffsetMs = Math.max(0, onset - ANTICIPATION_MS - beat.startMs);
  if (COMPLEX_EFFECTS.has(direction.effectId) || direction.intent === "compare") {
    // Dense tables earn extra reading time for every row beyond the second.
    const bonus = Math.min(600, Math.max(0, rowCount(direction.params) - 2) * 200);
    return { enterMs: COMPLEX_TIMING.enterMs, holdMs: COMPLEX_TIMING.holdMs + bonus,
      exitMs: COMPLEX_TIMING.exitMs, beatAnchorText, triggerOffsetMs };
  }
  return { ...SIMPLE_TIMING, beatAnchorText, triggerOffsetMs };
}
