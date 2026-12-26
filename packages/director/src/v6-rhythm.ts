import { z } from "zod";
import { assertTimeline } from "./asr";
import { onsetMs } from "./beat-timing";
import type { DirectorStoryboard } from "./types";
import { balanceV6Layouts, type V6Layout } from "./v6-layout-gate";
import { verifyNumbers, v6Calm, v6NumericFacts } from "./v6-param-contract";

export const V6_HANDOFFS = ["pullback", "flyby", "sling", "slice", "slam", "yank", "implode", "dial"] as const;
export const V6_CURSORS = ["drag-in", "point-bounce", "highlight-sweep", "canvas-grab"] as const;
const ms = z.number().int().safe().nonnegative();
const cueSchema = z.object({
  shotId: z.string().min(1).refine(id => id === id.trim()), text: z.string().min(1),
  startMs: ms, endMs: ms, onsetMs: ms.optional(), beatAnchorText: z.string().min(1).optional(),
  isRiskOrNegative: z.boolean().optional(),
  preferredCard: z.enum(["diagram", "excerpt", "metric", "comparison", "keyword", "none"]).optional(),
  handoff: z.enum(V6_HANDOFFS).optional(), cursor: z.enum(V6_CURSORS).optional(),
}).strict();
export type V6Cue = z.infer<typeof cueSchema>;

const sound = {
  "drag-in": "card-lift", "point-bounce": "pointer-click", "highlight-sweep": "soft-glide",
  "canvas-grab": "silk-shift", pullback: "soft-glide", flyby: "silk-shift", sling: "card-lift",
  slice: "silk-shift", slam: "card-drop", yank: "card-lift", implode: "card-drop", dial: "pointer-click",
} as const;
const sfx = {
  "card-lift": "page-flip", "pointer-click": "typewriter-tick", "soft-glide": "whoosh",
  "silk-shift": "swoosh-transition", "card-drop": "pop",
} as const;

// atMs always denotes the desired audible peak. Apply the advance only once
// at the bus. Keep the missing lead-in separate from the nonnegative delay.
const aac = { fps: 30, sampleRate: 48000, primingSamples: 2048, advanceFrames: 1.28, advanceMs: 42.67 } as const;
function event(kind: keyof typeof sound, atMs: number) {
  const foley = sound[kind];
  const offset = atMs * (aac.sampleRate / 1000) - aac.primingSamples;
  return { kind, atMs, foley: { kind: foley, sfx: sfx[foley], atMs,
    mixSample: Math.max(0, offset), preRollSamples: Math.max(0, -offset) } };
}

function relationship(prev: V6Cue, cue: V6Cue, card: V6Layout["cardType"]): typeof V6_HANDOFFS[number] {
  if (cue.handoff) return cue.handoff;
  if (cue.beatAnchorText && prev.text.includes(cue.beatAnchorText)) return "yank";
  if (/因此|所以|于是|導致|导致/.test(cue.text)) return "sling";
  if (/总结|總結|汇总|整体/.test(cue.text)) return "pullback";
  if (/聚焦|细看/.test(cue.text)) return "implode";
  if (/关键|重點|重点/.test(cue.text)) return "slam";
  return card === "comparison" ? "slice" : card === "metric" ? "dial" : "flyby";
}

export function compileV6RhythmScore(input: readonly V6Cue[], durationMs: number) {
  const cues = z.array(cueSchema).nonempty().parse(input);
  assertTimeline(cues);
  if (new Set(cues.map(c => c.shotId)).size !== cues.length) throw Error("Duplicate V6 shot");
  const layout = balanceV6Layouts(cues, durationMs);
  if (layout.blocking.length) throw Error("V6 layout blocking: " + JSON.stringify(layout.blocking));
  const shots = cues.map((cue, i) => {
    const row = layout.shots[i]!;
    const { startMs, endMs, demoteAtMs } = row;
    const peak = cue.onsetMs ?? startMs;
    if (peak < startMs || peak >= endMs) throw Error("Outside V6 cue");
    verifyNumbers(cue.text, cue.text);
    const calm = !!cue.isRiskOrNegative || v6Calm(cue.text);
    const anchor = calm ? cue.text : cue.beatAnchorText ?? cue.text;
    verifyNumbers(cue.text, anchor, "beatAnchorText");
    const active = !calm && demoteAtMs - peak >= 1000;
    // Never insert a fictitious beat before the spoken onset. When there is
    // no lead-in the cursor carries the cut, with a single Foley hit.
    const prev = cues[i - 1];
    const handoff = prev && active ? relationship(prev, cue, row.cardType) : null;
    const cursor = active ? cue.cursor ?? V6_CURSORS[i % V6_CURSORS.length]! : null;
    const events = [];
    const separateCut = handoff && peak - startMs >= 160;
    if (handoff && separateCut) events.push(event(handoff, startMs));
    if (cursor) events.push({ ...event(cursor, peak), ...(!separateCut && handoff ? { handoff } : {}) });
    return { ...row, shotId: cue.shotId, text: cue.text, beatAnchorText: anchor,
      onsetMs: peak, isRiskOrNegative: calm, handoff, cursor,
      rhythmScore: active ? (events.length > 1 ? "~!--" : "!--") : "_",
      events, foleyCues: events.map(e => e.foley) };
  });
  return { version: "6.0.0" as const, durationMs, aac: { ...aac }, cues, shots,
    cleanTalkingHeadRatio: layout.cleanTalkingHeadRatio };
}
export type V6RhythmScore = ReturnType<typeof compileV6RhythmScore>;

export function buildV6RhythmScore(board: DirectorStoryboard): V6RhythmScore {
  const { durationMs, source, sentences } = board.transcript;
  const cues = board.shots.filter(s => s.startMs < durationMs).map((s): V6Cue => {
    if (source.slice(s.sourceSpan.start, s.sourceSpan.end) !== s.text) throw Error("Invalid V6 source span");
    const sentence = sentences.find(v => v.sourceSpan.start === s.sourceSpan.start);
    const endMs = Math.min(durationMs, s.endMs);
    let anchor = s.timingProfile?.beatAnchorText || s.text;
    // Legacy anchors can be just the digits of a quantity. Restore the unit.
    const index = s.text.indexOf(anchor);
    if (index < 0) throw Error("Missing V6 anchor");
    const fact = v6NumericFacts(s.text).find(f => f.index <= index && f.index + f.text.length >= index + anchor.length);
    if (fact) anchor = fact.text;
    const peak = onsetMs(sentence ?? s, sentence, fact?.index ?? index);
    return { shotId: "beat-" + s.beatId, text: s.text, startMs: s.startMs, endMs,
      onsetMs: Math.min(endMs - 1, Math.max(s.startMs, peak)), beatAnchorText: anchor,
      isRiskOrNegative: board.v5Plan?.shotDirectives["beat-" + s.beatId]?.isRiskOrNegative,
      preferredCard: s.effectId === "passthrough" ? "none" : s.intent === "compare" ? "comparison"
        : s.intent === "evidence" ? "excerpt" : fact ? "metric" : "diagram" };
  });
  return compileV6RhythmScore(cues, durationMs);
}
