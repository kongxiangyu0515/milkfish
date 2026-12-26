import { afterEach, describe, expect, it, vi } from "vitest";
import { canRedo, canUndo, historyShortcut, push, redo, reset, undo } from "./history";

describe("storyboard history", () => {
  it("starts with both actions disabled and preserves identity at boundaries", () => {
    const state = reset(0);
    expect(canUndo(state)).toBe(false);
    expect(canRedo(state)).toBe(false);
    expect(undo(state)).toBe(state);
    expect(redo(state)).toBe(state);
  });

  it("round trips edits and clear without mutating earlier snapshots", () => {
    const initial = reset({ shots: [{ notes: "a", params: { x: 1 } }] });
    const edit = push(initial, { shots: [{ notes: "b", params: { x: 2 } }] });
    Object.freeze(edit.past);
    Object.freeze(edit.future);
    const cleared = push(edit, { shots: [] });
    const back = undo(cleared);
    expect(back.present).toBe(edit.present);
    expect(undo(back).present).toBe(initial.present);
    expect(redo(redo(undo(back)))).toEqual(cleared);
    expect(edit.future).toEqual([]);
    expect(initial.present.shots[0]?.params.x).toBe(1);
  });

  it("deduplicates nested records regardless of key order without losing redo", () => {
    const board = { shots: [{ x: 1, y: 2 }], notes: undefined };
    const state = undo(push(reset(board), { ...board, shots: [] }));
    expect(push(state, board)).toBe(state);
    expect(push<typeof board | Omit<typeof board, "notes">>(state, { shots: [{ y: 2, x: 1 }] })).toBe(state);
    expect(canRedo(state)).toBe(true);
  });

  it("records order changes and discards the abandoned branch", () => {
    const state = undo(push(reset([1, 2]), [3]));
    const branch = push(state, [2, 1]);
    expect(canUndo(branch)).toBe(true);
    expect(canRedo(branch)).toBe(false);
    expect(redo(branch)).toBe(branch);
    expect(undo(branch).present).toEqual([1, 2]);
    expect(redo(state).present).toEqual([3]);
  });

  it("keeps only the latest 30 undo snapshots through undo and redo", () => {
    let state = reset(0);
    for (let i = 1; i <= 75; i++) state = push(state, i);
    expect(state.past).toHaveLength(30);
    for (let i = 0; i < 30; i++) state = undo(state);
    expect(state.present).toBe(45);
    expect(canUndo(state)).toBe(false);
    expect(state.future).toHaveLength(30);
    for (let i = 0; i < 30; i++) state = redo(state);
    expect(state.present).toBe(75);
    expect(canRedo(state)).toBe(false);
  });

  it("resets both branches for a new starting board", () => {
    const state = undo(push(push(reset(1), 2), 3));
    expect(reset(state.present)).toEqual({ past: [], present: 2, future: [] });
  });
});

describe("history keyboard scope", () => {
  class Target {
    constructor(readonly tag: string, readonly isContentEditable = false) {}
    closest(selector: string) { return selector.split(", ").includes(this.tag); }
  }
  afterEach(() => vi.unstubAllGlobals());
  function shortcut(overrides = {}) {
    vi.stubGlobal("Element", Target);
    vi.stubGlobal("HTMLElement", Target);
    return historyShortcut({ key: "z", ctrlKey: true, metaKey: false, ...overrides } as KeyboardEvent);
  }
  it.each([true, false])("supports undo and shift redo with ctrl=%s", ctrlKey => {
    const keys = { ctrlKey, metaKey: !ctrlKey };
    expect(shortcut(keys)).toBe("undo");
    expect(shortcut({ ...keys, shiftKey: true, key: "Z" })).toBe("redo");
  });
  it("recognizes Ctrl+Y only", () => {
    expect(shortcut({ key: "Y" })).toBe("redo");
    expect(shortcut({ key: "y", metaKey: true, ctrlKey: false })).toBeUndefined();
    expect(shortcut({ key: "y", shiftKey: true })).toBeUndefined();
  });
  it.each(["input", "textarea", "select", "[contenteditable]", "dialog", "[role=slider]"])(
    "leaves %s alone", tag => {
      expect(shortcut({ target: new Target(tag) })).toBeUndefined();
    });
  it("ignores inherited editing, composition, unrelated and handled key events", () => {
    for (const event of [{ target: new Target("span", true) }, { isComposing: true },
      { defaultPrevented: true }, { key: "k" }, { altKey: true }, { ctrlKey: false }, { metaKey: true }])
      expect(shortcut(event)).toBeUndefined();
  });
});
