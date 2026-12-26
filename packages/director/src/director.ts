import { withV5Plan } from "./v5-plan";
import { createPlanMemory, enrich, scene, type Plans } from "./rhythm";
import { beatTiming } from "./beat-timing";
import { displayFields, normalize } from "./information-gain";
import { z } from "zod";
import { assertTimeline, estimateTranscript, type TimedTranscript } from "./asr";
import { aiCreator, effectWindow, generalKnowledge, passthrough } from "./domains";
import { financeInsurance } from "./finance-playbook";
import { LayoutSchema, SfxSchema, type Beat, type Direction, type DirectorShot, type DirectorStoryboard,
  type DomainPack } from "./types";

export { aiCreator, generalKnowledge, financeInsurance };
export const domainPacks = { "finance-insurance": financeInsurance, "ai-creator": aiCreator,
  "general-knowledge": generalKnowledge } as const;

const DecisionSchema = z.object({
  beatId: z.string().min(1), effectId: z.string().min(1),
  layoutMode: LayoutSchema.optional(), sfxHint: SfxSchema.nullable().optional(),
}).strict();
export const DirectorDecisionsSchema = z.object({ decisions: z.array(DecisionSchema) }).strict();
export interface LlmDirectorClient {
  decide(request: { domainPack: string; beats: Array<Beat & { choices: Direction[] }>; attempt: number },
    signal: AbortSignal): Promise<unknown>;
}
export interface DirectorOptions {
  domainPack?: keyof typeof domainPacks | DomainPack;
  minSpacingMs?: number;
  client?: LlmDirectorClient;
  retries?: number;
  timeoutMs?: number;
}

function stableId(text: string) {
  // No timestamps, array indices or source offsets in the identity.
  let a = 2166136261, b = 5381;
  for (let i = 0; i < text.length; i++) {
    a = Math.imul(a ^ text.charCodeAt(i), 16777619);
    b = Math.imul(b, 33) ^ text.charCodeAt(i);
  }
  return "b-" + (a >>> 0).toString(36) + "-" + (b >>> 0).toString(36);
}
function extractBeats(transcript: TimedTranscript, pack: DomainPack): Beat[] {
  const seen = new Map<string, number>();
  assertTimeline(transcript.sentences);
  let cursor = 0;
  const beats = transcript.sentences.map(({ text, sourceSpan, startMs, endMs }) => {
    if (!text.trim() || sourceSpan.start < cursor || transcript.source.slice(cursor, sourceSpan.start).trim() ||
      transcript.source.slice(sourceSpan.start, sourceSpan.end) !== text)
      throw Error("Invalid transcript source span");
    cursor = sourceSpan.end;
    const id = stableId(text);
    const count = (seen.get(id) ?? 0) + 1;
    seen.set(id, count);
    const entities = pack.extract(text, sourceSpan.start);
    for (const e of entities) {
      if (!e.raw || e.sourceSpan.start < sourceSpan.start || e.sourceSpan.end > sourceSpan.end ||
        transcript.source.slice(e.sourceSpan.start, e.sourceSpan.end) !== e.raw) throw Error("Untraceable entity");
    }
    return { beatId: count === 1 ? id : id + "-" + count, text, startMs, endMs, sourceSpan, entities };
  });
  if (!beats.length || transcript.source.slice(cursor).trim() || transcript.durationMs < beats.at(-1)!.endMs)
    throw Error("Incomplete transcript");
  return beats;
}

/** Clean footage that must separate two cards using the same effect. */
export const MIN_VARIETY_GAP_MS = 2200;

type Candidate = Beat & { choices: Direction[] };
function builtIn(pack: DomainPack) {
  return Object.values(domainPacks).some(p => p === pack);
}
async function decide(beats: Candidate[], pack: DomainPack, options: DirectorOptions) {
  const { client, retries = 1, timeoutMs = 15000 } = options;
  if (!client || !beats.length) return;
  z.number().int().min(0).max(3).parse(retries);
  z.number().int().positive().max(120000).parse(timeoutMs);
  const index = new Map(beats.map(b => [b.beatId, b]));
  for (let attempt = 0; attempt <= retries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const timedOut = new Promise<never>((_, reject) =>
        controller.signal.addEventListener("abort", () => reject(Error("Director timed out")), { once: true }));
      const result = await Promise.race([timedOut, client.decide({
        domainPack: pack.id, beats: structuredClone(beats), attempt,
      }, controller.signal)]);
      const { decisions } = DirectorDecisionsSchema.parse(typeof result === "string" ? JSON.parse(result) : result);
      const plan = new Map<string, Direction>();
      for (const { beatId, effectId, ...controls } of decisions) {
        const beat = index.get(beatId);
        const choice = beat?.choices.find(c => c.effectId === effectId);
        if (!beat || !choice || plan.has(beatId)) throw Error("Invalid director choice");
        const direction = { ...choice, ...controls };
        if (effectId === "passthrough" ? Object.keys(controls).length > 0 : !pack.validate(beat, direction))
          throw Error("Invalid director controls");
        plan.set(beatId, direction);
      }
      if (plan.size !== beats.length) throw Error("Missing director choices");
      return plan;
    } catch {
      // Discard the whole response. Never splice a partially validated plan into the timeline.
    } finally {
      clearTimeout(timer);
    }
  }
}

async function plan(transcript: TimedTranscript, beats: Beat[], pack: DomainPack, options: DirectorOptions,
  previous?: DirectorStoryboard): Promise<DirectorStoryboard> {
  const spacing = z.number().int().nonnegative().safe().parse(options.minSpacingMs ?? previous?.minSpacingMs ?? pack.minSpacingMs);
  const fixed = new Map(previous?.shots.filter(s => s.locked || s.manual).map(s => [s.beatId, s]));
  const built = builtIn(pack);
  const plans: Plans = createPlanMemory();
  const scores = new Map<Direction, number>();
  const available = beats.map((beat, i) => {
    const ranked = built ? enrich(beat, pack, plans, beats[i - 1]) : pack.select(beat)
      .filter(d => beat.endMs - beat.startMs >= effectWindow(d.effectId)[0] && pack.validate(beat, d))
      .map(direction => ({ direction, score: 1 }));
    const choices: Direction[] = [];
    for (const { direction, score } of ranked) {
      if (choices.some(d => d.effectId === direction.effectId)) continue;
      scores.set(direction, score);
      choices.push(direction);
    }
    return { ...beat, choices: [...choices, passthrough()] };
  });
  const decisions = await decide(available.filter(b => !fixed.has(b.beatId)), pack, options);
  const sentences = new Map(transcript.sentences.map(s => [s.sourceSpan.start, s]));
  const placed = beats.map(b => fixed.get(b.beatId));
  const queue = beats.flatMap((beat, i) => {
    if (placed[i]) return [];
    const options = available[i]!.choices;
    const selected = decisions?.get(beat.beatId);
    return (selected ? [selected] : options).filter(d => d.intent !== "none").map(direction => {
      const shot: DirectorShot = { ...beat, ...direction, ...scene(beat), locked: false };
      if (built) {
        // Subtitle and estimated word spans are synthetic. Only use measured
        // word timestamps in preference to the mixed-language speech model.
        const measured = transcript.origin !== "subtitle" && transcript.origin !== "estimated";
        const timing = beatTiming(beat, direction, measured ? sentences.get(beat.sourceSpan.start) : undefined);
        shot.timingProfile = timing;
        shot.startMs = beat.startMs + timing.triggerOffsetMs;
        shot.endMs = shot.startMs + timing.enterMs + timing.holdMs + timing.exitMs;
      }
      const source = options.find(d => d.effectId === direction.effectId)!;
      return { i, shot, score: scores.get(source)! };
    });
  });

  // Reserve the highest-information shots first. A collision drops the
  // lower priority choice instead of moving its trigger away from the word.
  queue.sort((a, b) => b.score - a.score || a.i - b.i);
  const sounds = ["ding", "pop", "whoosh"] as const;
  const signature = (s: DirectorShot) => displayFields(s.params).map(normalize).join("|");
  const selected = placed.flatMap((shot, i) => shot ? [{ shot, i }] : []);
  // Reserve anticipation as well as the entire visible card. Keep locked
  // cuts intact and allocate remaining airtime by information gain.
  const cost = (s: DirectorShot) => s.intent === "none" ? 0 :
    Math.max(0, Math.min(transcript.durationMs, s.endMs) - Math.max(0, s.startMs - 90));
  let remaining = Math.floor(transcript.durationMs * 0.7) - selected.reduce((n,x) => n + cost(x.shot), 0);
  for (const { i, shot } of queue) {
    if (placed[i]) continue;
    // Reserve a positive interval for every intervening passthrough, even
    // when the previous visual extends beyond one or more short subtitles.
    if (selected.some(({ i: j, shot: other }) => j < i
      ? other.endMs + (i - j - 1) > shot.startMs
      : shot.endMs + (j - i - 1) > other.startMs)) continue;
    if (!decisions) {
      const visible = selected.filter(x => x.shot.intent !== "none");
      const near = (s: DirectorShot) => Math.abs(s.startMs - shot.startMs);
      if (visible.some(x => near(x.shot) < spacing)) continue;
      if (built) {
        const key = signature(shot);
        if (visible.some(x => near(x.shot) < 90000 && signature(x.shot) === key)) continue;
        const prev = visible.filter(x => x.i < i).sort((a,b) => b.i - a.i)[0]?.shot;
        const next = visible.filter(x => x.i > i).sort((a,b) => a.i - b.i)[0]?.shot;
        if (prev?.effectId === shot.effectId && shot.startMs - prev.endMs < MIN_VARIETY_GAP_MS) continue;
        if (next?.effectId === shot.effectId && next.startMs - shot.endMs < MIN_VARIETY_GAP_MS) continue;
        if (shot.sfxHint && [prev?.sfxHint, next?.sfxHint].includes(shot.sfxHint))
          shot.sfxHint = sounds.find(s => s !== prev?.sfxHint && s !== next?.sfxHint)!;
      }
    }
    if (built && cost(shot) > remaining) {
      const availableMs = remaining - Math.min(shot.startMs, 90);
      if (availableMs >= effectWindow(shot.effectId)[0] && shot.timingProfile &&
          availableMs >= shot.timingProfile.enterMs + shot.timingProfile.exitMs + 1) {
        shot.endMs = shot.startMs + availableMs;
        shot.timingProfile.holdMs = availableMs - shot.timingProfile.enterMs - shot.timingProfile.exitMs;
      } else if (beats.length === 1 && shot.timingProfile && remaining > 90) {
        // A very short one-line cut may end before the minimum window.
        // Keep the catalog duration intact and let the clip crop the tail.
        const delay = cost(shot) - remaining + Math.max(0, 90 - shot.startMs);
        shot.startMs += delay;
        shot.endMs += delay;
        shot.timingProfile.triggerOffsetMs += delay;
      } else continue;
    }
    remaining -= cost(shot);
    placed[i] = shot;
    selected.push({ shot, i });
  }

  // Preserve one stable source beat per cue. Bound blanks on both sides
  // so manual cuts and locked passthroughs stay byte-for-byte unchanged.
  let limit = Infinity;
  const ends = beats.map(() => Infinity);
  for (let i = beats.length - 1; i >= 0; i--) {
    ends[i] = limit;
    limit = placed[i]?.startMs ?? limit - 1;
  }
  let cursor = 0;
  const shots = beats.map((beat, i): DirectorShot => {
    const shot = placed[i];
    if (shot) { cursor = shot.endMs; return shot; }
    const startMs = Math.max(cursor, Math.min(beat.startMs, ends[i]! - 1));
    const endMs = Math.min(ends[i]!, Math.max(startMs + 1, beat.endMs));
    cursor = endMs;
    return { ...beat, startMs, endMs, ...passthrough(), ...scene(beat), locked: false };
  });
  assertTimeline(shots);
  return withV5Plan({ domainPack: pack.id, paletteId: previous?.paletteId ?? pack.paletteId,
    transcript, shots, minSpacingMs: spacing, audit: previous?.audit ?? [],
    mode: decisions ? "llm" : options.client && available.length ? "fallback" : "rules" });
}

function resolvePack(value: DirectorOptions["domainPack"] = "finance-insurance") {
  if (typeof value !== "string") return value;
  if (!Object.hasOwn(domainPacks, value)) throw Error("Supply the custom DomainPack object");
  return domainPacks[value];
}
export async function directStoryboard(input: string | TimedTranscript, options: DirectorOptions = {}) {
  const transcript = typeof input === "string" ? estimateTranscript(input) : input;
  const pack = resolvePack(options.domainPack);
  return plan(transcript, extractBeats(transcript, pack), pack, options);
}

/** Redirect this cut, retaining its manual edits, deletions, insertions and locked intervals. */
export async function recalculateStoryboard(board: DirectorStoryboard, options: DirectorOptions = {}) {
  assertTimeline(board.shots);
  const pack = resolvePack(options.domainPack ?? board.domainPack as keyof typeof domainPacks);
  if (pack.id !== board.domainPack) throw Error("Recalculation must use the original domain");
  const original = new Map(board.transcript.sentences.map(s => [s.sourceSpan.start, s]));
  const beats = board.shots.map(({ beatId, text, startMs, endMs, sourceSpan, entities, manual, locked }) => {
    const source = manual || locked ? undefined : original.get(sourceSpan.start);
    return { beatId, text, startMs: source?.startMs ?? startMs, endMs: source?.endMs ?? endMs, sourceSpan, entities };
  });
  return plan(board.transcript, beats, pack, options, board);
}
