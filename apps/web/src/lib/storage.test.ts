import { describe, expect, it, vi } from "vitest";
import { REGISTRY } from "@milkfish/catalog/registry";
import { expandStoryboardTemplate } from "@milkfish/schema";
import { clearStoredBoard, DRAFT_STORAGE_KEY, loadStoredBoard, saveStoredBoard } from "./storage";
import { push, redo, reset, undo } from "./history";

const board = expandStoryboardTemplate(REGISTRY.templates[0]!, REGISTRY);
const first = board.shots[0]!;
function memory(initial?: string) {
  const data = new Map<string, string>([["unrelated", "keep"]]);
  if (initial !== undefined) data.set(DRAFT_STORAGE_KEY, initial);
  return {
    data,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => { data.set(key, value); },
    removeItem: (key: string) => { data.delete(key); },
  };
}

describe("local storyboard draft", () => {
  it("round trips templates, Unicode notes and shot overrides as independent snapshots", () => {
    const storage = memory();
    for (const template of REGISTRY.templates) {
      const source = expandStoryboardTemplate(template, REGISTRY);
      const draft = { ...source, shots: source.shots.map(shot => ({
        ...shot, notes: "导演笔记 🎬", paletteOverrideId: REGISTRY.palettes.at(-1)!.id,
      })) };
      expect(saveStoredBoard(storage, draft)).toBe(true);
      const restored = loadStoredBoard(storage);
      expect(restored).toEqual(draft);
      expect(restored?.shots).not.toBe(draft.shots);
    }
  });

  it.each([undefined, "", "{", "null", "[]", "{}", JSON.stringify({ ...board, shots: [] })])(
    "ignores missing, malformed and empty drafts (case %#)", raw => {
      expect(loadStoredBoard(memory(raw))).toBeUndefined();
    },
  );

  it.each([
    { ...board, shots: JSON.parse("{}") },
    { ...board, fps: 0 },
    { ...board, title: "" },
    { ...board, paletteId: "invalid id" },
    { ...board, shots: [{ ...first, effectId: first.effectId + "-missing" }] },
    { ...board, shots: [{ ...first, params: { unexpectedParameter: true } }] },
    { ...board, shots: [first, first] },
  ])("rejects invalid data without replacing a valid snapshot (case %#)", invalid => {
    expect(loadStoredBoard(memory(JSON.stringify(invalid)))).toBeUndefined();
    const storage = memory(JSON.stringify(board));
    expect(saveStoredBoard(storage, invalid)).toBe(false);
    expect(loadStoredBoard(storage)).toEqual(board);
  });

  it("removes only the draft on clear or empty board", () => {
    const storage = memory(JSON.stringify(board));
    expect(clearStoredBoard(storage)).toBe(true);
    expect(storage.getItem(DRAFT_STORAGE_KEY)).toBeNull();
    saveStoredBoard(storage, board);
    expect(saveStoredBoard(storage, { ...board, shots: [] })).toBe(true);
    expect([...storage.data]).toEqual([["unrelated", "keep"]]);
  });

  it("persists the active snapshot across clear, undo and redo", () => {
    const storage = memory(JSON.stringify(board));
    const initial = reset(loadStoredBoard(storage)!);
    const cleared = push(initial, { ...board, shots: [] });
    for (const state of [cleared, undo(cleared), redo(undo(cleared))]) {
      saveStoredBoard(storage, state.present);
      expect(loadStoredBoard(storage)).toEqual(state.present.shots.length ? board : undefined);
    }
  });

  it.each(["SecurityError", "QuotaExceededError"])("contains %s on every storage operation", name => {
    const deny = vi.fn(() => { throw new DOMException("Unavailable", name); });
    const storage = { getItem: deny, setItem: deny, removeItem: deny };
    expect(loadStoredBoard(storage)).toBeUndefined();
    expect(saveStoredBoard(storage, board)).toBe(false);
    expect(clearStoredBoard(storage)).toBe(false);
    expect(saveStoredBoard(storage, { ...board, shots: [] })).toBe(false);
    expect(deny).toHaveBeenCalledTimes(4);
  });
});
