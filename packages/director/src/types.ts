import { StoryboardSpecSchema, type StoryboardSpec } from "@milkfish/schema";
import { z } from "zod";
import type { SourceSpan, TimedTranscript } from "./asr";
import { effectWindow } from "./domains";

export const LayoutSchema = z.enum(["overlay", "pip-br", "pip-bl", "split", "full-card"]);
export const SfxSchema = z.enum(["impact-boom", "pop", "whoosh", "ding"]);
export type Layout = z.infer<typeof LayoutSchema>;
export type Sfx = z.infer<typeof SfxSchema>;
export type Intent = "impact" | "overview" | "analogy" | "explain" | "evidence" | "summary" |
  "quote" | "list" | "focus" | "compare" | "none";

export interface Entity {
  kind: string;
  raw: string;
  sourceSpan: SourceSpan;
}
export interface Beat {
  beatId: string;
  startMs: number;
  endMs: number;
  text: string;
  sourceSpan: SourceSpan;
  entities: Entity[];
}
export interface Direction {
  effectId: string;
  intent: Intent;
  params: Record<string, unknown>;
  layoutMode: Layout;
  sfxHint: Sfx | null;
  iconIds?: string[];
  iconId?: string;
}
export interface TimingProfile {
  enterMs: number;
  holdMs: number;
  exitMs: number;
  beatAnchorText: string;
  /** Milliseconds after the original sentence start, including visual anticipation. */
  triggerOffsetMs: number;
}
export interface DirectorShot extends Beat, Direction {
  mediaSlot?: { query: string; mood?: string; preferredDurationMs?: number };
  timingProfile?: TimingProfile;
  locked: boolean;
  manual?: boolean;
}
export interface FactAudit {
  beatId: string;
  op: "update_params" | "replace_effect";
  before: Record<string, unknown>;
  after: Record<string, unknown>;
  sourceFacts: Entity[];
  reason?: string;
}
export type * from "./v5-plan";
export interface DirectorStoryboard {
  v5Plan?: import("./v5-plan").V5CommercialPlan;
  domainPack: string;
  paletteId: string;
  minSpacingMs: number;
  transcript: TimedTranscript;
  shots: DirectorShot[];
  audit: FactAudit[];
  mode: "rules" | "llm" | "fallback";
}
export interface DomainPack {
  id: string;
  nameZh: string;
  paletteId: string;
  defaultSfx: Sfx | null;
  minSpacingMs: number;
  extract(text: string, offset: number): Entity[];
  /** Candidate order determines offline preference. */
  select(beat: Beat): Direction[];
  validate(beat: Beat, candidate: Direction): boolean;
}

interface Binding {
  effectId: string;
  params: Record<string, unknown>;
  layoutMode: Layout;
  sfxHint?: Sfx;
}
/** Structural subset accepted by the planner. Passthrough preserves the original footage. */
export interface ScriptBeat {
  id: string;
  text: string;
  startMs: number;
  endMs: number;
  intent: Intent;
  binding?: Binding;
}
function visualEnd(effect: string, startMs: number, endMs: number) {
  const [min, max] = effectWindow(effect);
  if (endMs - startMs < min) throw Error("Shot too short for " + effect);
  return Math.min(endMs, startMs + max);
}
export function toScriptBeats(board: DirectorStoryboard): ScriptBeat[] {
  return board.shots.map(({ beatId: id, text, startMs, endMs, intent, effectId, params, layoutMode, sfxHint }) => ({
    id, text, startMs, endMs: visualEnd(effectId, startMs, endMs), intent,
    ...(effectId !== "passthrough" && { binding: { effectId, params, layoutMode, ...(sfxHint && { sfxHint }) } }),
  }));
}

type Settings = Omit<StoryboardSpec, "shots" | "paletteId"> & { paletteId?: string };
/** Emit V2 direction fields when the installed schema accepts them. */
export function toStoryboardSpec(board: DirectorStoryboard, settings: Settings): StoryboardSpec {
  const shots = board.shots.filter(s => s.effectId !== "passthrough").map(s => {
    const { beatId, startMs, endMs, effectId, params, text: notes, layoutMode, sfxHint } = s;
    return { shotId: "beat-" + beatId, beatId, startMs, endMs: visualEnd(effectId, startMs, endMs), effectId, params, notes,
      layoutMode, ...(sfxHint && { sfxHint }) };
  });
  const base = { ...settings, paletteId: settings.paletteId ?? board.paletteId };
  const directed = StoryboardSpecSchema.safeParse({ ...base, shots });
  if (directed.success) return directed.data;
  // V1 is strict and only carries direction metadata in notes.
  return StoryboardSpecSchema.parse({ ...base, shots: shots.map(({ beatId, layoutMode, sfxHint, ...shot }) =>
    ({ ...shot, notes: JSON.stringify({ beatId, layoutMode, sfxHint, text: shot.notes }) })) });
}
