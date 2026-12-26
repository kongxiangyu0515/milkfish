export type History<T> = {
  readonly past: readonly T[];
  readonly present: T;
  readonly future: readonly T[];
};

const limit = 30;

// Storyboards contain JSON data. Ignore object key order and omitted optional fields.
function equal(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (!a || !b || typeof a !== "object" || typeof b !== "object") return false;
  if (Array.isArray(a) || Array.isArray(b))
    return Array.isArray(a) && Array.isArray(b) && a.length === b.length &&
      a.every((value, i) => equal(value, b[i]));
  const left = a as Record<string, unknown>;
  const right = b as Record<string, unknown>;
  const keys = new Set([...Object.keys(left), ...Object.keys(right)]);
  for (const key of keys) if (!equal(left[key], right[key])) return false;
  return true;
}

export function reset<T>(present: T): History<T> {
  return { past: [], present, future: [] };
}

export function push<T>(state: History<T>, present: T): History<T> {
  if (equal(state.present, present)) return state;
  return { past: [...state.past, state.present].slice(-limit), present, future: [] };
}

export const canUndo = <T>(state: History<T>) => state.past.length > 0;
export const canRedo = <T>(state: History<T>) => state.future.length > 0;

export function undo<T>(state: History<T>): History<T> {
  if (!canUndo(state)) return state;
  return {
    past: state.past.slice(0, -1),
    present: state.past[state.past.length - 1]!,
    future: [state.present, ...state.future],
  };
}

export function redo<T>(state: History<T>): History<T> {
  if (!canRedo(state)) return state;
  return {
    past: [...state.past, state.present],
    present: state.future[0]!,
    future: state.future.slice(1),
  };
}

export function historyShortcut(e: KeyboardEvent) {
  if (e.defaultPrevented || e.isComposing || e.altKey || e.ctrlKey === e.metaKey) return;
  if (e.target instanceof Element && (
    e.target.closest("input, textarea, select, [contenteditable], [role=textbox], [role=slider], dialog") ||
    (e.target instanceof HTMLElement && e.target.isContentEditable)
  )) return;
  const key = e.key.toLowerCase();
  if (key === "z") return e.shiftKey ? "redo" : "undo";
  if (key === "y" && e.ctrlKey && !e.shiftKey) return "redo";
}
