import { calmRiskShots, withV5Plan } from "./v5-plan";
import { z } from "zod";
import { assertTimeline } from "./asr";
import { effectWindow } from "./domains";
import { LayoutSchema, SfxSchema, type DirectorShot, type DirectorStoryboard, type Intent, type Layout, type Sfx } from "./types";

type Params = Record<string, unknown>;
export type StoryboardPatchOp =
  | { op: "insert_shot"; shot: DirectorShot }
  | ({ beatId: string } & (
      | { op: "replace_effect"; effectId: string; params: Params; intent?: Intent; reason?: string }
      | { op: "update_params"; params: Params; reason?: string }
      | { op: "set_layout"; layoutMode: Layout }
      | { op: "set_sfx"; sfxHint: Sfx | null }
      | { op: "adjust_timing"; startMs?: number; endMs?: number }
      | { op: "lock_shot" | "unlock_shot" | "delete_shot" }
    ));

const id = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
function checkDuration(shot: DirectorShot) {
  if (shot.endMs - shot.startMs < effectWindow(shot.effectId)[0])
    throw Error("Shot too short for " + shot.effectId);
}
function validateInsert(board: DirectorStoryboard, shot: DirectorShot) {
  id.parse(shot.beatId);
  id.parse(shot.effectId);
  LayoutSchema.parse(shot.layoutMode);
  SfxSchema.nullable().parse(shot.sfxHint);
  checkDuration(shot);
  if ((shot.effectId === "passthrough") !== (shot.intent === "none")) throw Error("Invalid shot intent");
  const { sourceSpan, text, entities } = shot;
  const { source } = board.transcript;
  if (!text.trim() || sourceSpan.start < 0 || sourceSpan.end > source.length ||
    source.slice(sourceSpan.start, sourceSpan.end) !== text ||
    entities.some(e => e.sourceSpan.start < sourceSpan.start || e.sourceSpan.end > sourceSpan.end ||
      source.slice(e.sourceSpan.start, e.sourceSpan.end) !== e.raw)) throw Error("Invalid inserted source");
}

/** Apply edits to a work-in-progress board. Unverified drafts must never carry a stale render plan. */
function applyEdits(board: DirectorStoryboard, patches: readonly StoryboardPatchOp[]): DirectorStoryboard {
  const shots = [...board.shots], audit = [...board.audit];
  const used = new Set(shots.map(s => s.beatId));
  for (const patch of patches) {
    if (patch.op === "insert_shot") {
      const { shot } = patch;
      validateInsert(board, shot);
      if (used.has(shot.beatId)) throw Error("Duplicate beatId");
      used.add(shot.beatId);
      const i = shots.findIndex(s => s.startMs >= shot.startMs);
      shots.splice(i < 0 ? shots.length : i, 0, { ...structuredClone(shot), manual: true });
      assertTimeline(shots);
      continue;
    }
    const i = shots.findIndex(s => s.beatId === patch.beatId);
    const shot = shots[i];
    if (!shot) throw Error("Unknown beatId " + patch.beatId);
    if (patch.op === "unlock_shot" || patch.op === "lock_shot") {
      shots[i] = { ...shot, locked: patch.op === "lock_shot" };
      continue;
    }
    if (shot.locked) throw Error("Locked shot " + shot.beatId);
    const edited = { ...shot, manual: true };
    switch (patch.op) {
      case "delete_shot":
        shots.splice(i, 1);
        continue;
      case "set_layout":
        edited.layoutMode = LayoutSchema.parse(patch.layoutMode);
        break;
      case "set_sfx":
        edited.sfxHint = SfxSchema.nullable().parse(patch.sfxHint);
        break;
      case "adjust_timing":
        if (patch.startMs === undefined && patch.endMs === undefined) throw Error("Missing timing");
        delete edited.timingProfile;
        edited.startMs = patch.startMs ?? shot.startMs;
        edited.endMs = patch.endMs ?? shot.endMs;
        break;
      case "replace_effect":
      case "update_params": {
        delete edited.timingProfile;
        const params = structuredClone(z.record(z.unknown()).parse(patch.params));
        if (patch.op === "replace_effect") {
          edited.effectId = id.parse(patch.effectId);
          edited.intent = patch.effectId === "passthrough" ? "none" :
            patch.intent ?? (shot.intent === "none" ? "explain" : shot.intent);
          if (edited.intent === "none") throw Error("An effect needs a visible intent");
          if (patch.effectId === "passthrough") edited.sfxHint = null;
          delete edited.iconId;
          delete edited.iconIds;
          edited.params = params;
        } else {
          edited.params = { ...shot.params, ...params };
        }
        audit.push(structuredClone({ beatId: shot.beatId, op: patch.op, before: shot.params,
          after: edited.params, sourceFacts: shot.entities, reason: patch.reason }));
        break;
      }
      default: throw Error("Unknown patch operation");
    }
    shots[i] = edited;
    if (patch.op === "adjust_timing") assertTimeline(shots);
    checkDuration(edited);
  }
  const draft = { ...board, shots, audit };
  delete draft.v5Plan;
  return draft;
}

export function applyStoryboardDraftPatch(board: DirectorStoryboard, patches: readonly StoryboardPatchOp[]): DirectorStoryboard {
  const draft = applyEdits(board, patches);
  return { ...draft, shots: calmRiskShots(draft) };
}

/** Finalized patches rebuild and validate the entire commercial plan. */
export function applyStoryboardPatch(board: DirectorStoryboard, patches: readonly StoryboardPatchOp[]): DirectorStoryboard {
  return withV5Plan(applyEdits(board, patches));
}

export function diffStoryboards(before: DirectorStoryboard, after: DirectorStoryboard) {
  const old = new Map(before.shots.map(s => [s.beatId, s]));
  const current = new Map(after.shots.map(s => [s.beatId, s]));
  return {
    inserted: [...current.keys()].filter(id => !old.has(id)),
    deleted: [...old.keys()].filter(id => !current.has(id)),
    changed: [...current.keys()].filter(id => old.has(id) && JSON.stringify(old.get(id)) !== JSON.stringify(current.get(id))),
  };
}
