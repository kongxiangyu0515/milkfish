"use client";
import { isRotation, styleBoard, type Master } from "./masters";
import { englishSample, englishScript } from "./preview-samples";
import { insuranceExample, parseAnnotatedScript, planStoryboardFromScript } from "@milkfish/planner";
import { useEffect, useState } from "react";
import { REGISTRY as r } from "@milkfish/catalog/registry";
import { type AssetDomain, type EffectRegistryEntry, type StoryboardSpec } from "@milkfish/schema";
import { canUndo, canRedo, historyShortcut, push, reset, undo, redo } from "./history";
import { loadStoredBoard, saveStoredBoard } from "./storage";
import { readBoard } from "./share-url";
import { commandShortcut } from "./commands";
import { compileForPreview, errorMessage, nextShotId } from "./storyboard";
import { isSingleTrack, retimeShots } from "./studio";
import { resolveBrowserLang, useI18n } from "./i18n";

export type BasketPanel = "sequence" | "export" | "import";
export function useWorkbench() {
  const { lang } = useI18n();
  const [history, update] = useState(() => reset<{ board: StoryboardSpec; rotation: boolean }>({ rotation: false, board: {
    title: lang === "en" ? "My Storyboard" : "我的分镜",
    paletteId: r.palettes[0]!.id,
    aspectRatio: "16:9",
    fps: 30,
    shots: [],
  } }));
  const { board, rotation } = history.present;
  useEffect(() => {
    update((state) => {
      if (state.past.length || state.future.length || state.present.board.shots.length) return state;
      const defaultTitle = lang === "en" ? "My Storyboard" : "我的分镜";
      const otherDefault = lang === "en" ? "我的分镜" : "My Storyboard";
      if (state.present.board.title !== otherDefault) return state;
      return reset({ ...state.present, board: { ...state.present.board, title: defaultTitle } });
    });
  }, [lang]);
  const [customScript, changeScript] = useState<string>();
  const script = customScript ?? (lang === "en" ? englishScript : insuranceExample);
  const [status, report] = useState("");
  function applyRecipe(recipeId: string) {
    try {
      const { title, aspectRatio, fps, paletteId, targetTool } = board;
      const next = planStoryboardFromScript({ settings: { title, aspectRatio, fps, paletteId, targetTool },
        beats: parseAnnotatedScript(script), recipeId }, r);
      // The planner adds built-in headings. Translate only the untouched English example.
      if (lang === "en" && customScript === undefined) {
        next.shots = next.shots.map(shot => ({ ...shot, params: englishSample(shot.params ?? {}) }));
      }
      loadTemplate(next);
      report(
        lang === "en"
          ? `Planned ${next.shots.length} shots. Ready to preview or undo.`
          : "已编排 " + next.shots.length + " 镜，可连播或撤销",
      );
    } catch (error) {
      report(errorMessage(error, lang));
    }
  }
  const [announcementAction, setAnnouncementAction] = useState<"undo" | "redo" | "">("");
  function setBoard(
    next: StoryboardSpec | ((prev: StoryboardSpec) => StoryboardSpec),
  ) {
    update((state) => {
      const previous = state.present.board;
      const board = typeof next === "function" ? next(previous) : next;
      if (!state.present.rotation) return push(state, { board, rotation: isRotation(board) });
      if (board.paletteId !== previous.paletteId) {
        // A regular palette selection exits rotation and releases its overrides.
        const shots = board.shots === previous.shots
          ? board.shots.map(({ paletteOverrideId, ...shot }) => shot) : board.shots;
        return push(state, { board: { ...board, shots }, rotation: false });
      }
      const structural = previous.shots.length !== board.shots.length ||
        board.shots.some((s, i) => s.shotId !== previous.shots[i]?.shotId);
      if (structural) return push(state, { board: styleBoard(board, "auto"), rotation: true });
      return push(state, { board, rotation: !board.shots.length || isRotation(board) });
    });
    setAnnouncementAction("");
  }
  function selectMaster(master: Master) {
    update(state => push(state, { board: styleBoard(state.present.board, master), rotation: master === "auto" }));
    setAnnouncementAction("");
  }
  function navigate(action: "undo" | "redo") {
    update(state => action === "undo" ? undo(state) : redo(state));
    setAnnouncementAction(action);
  }
  const announcement = announcementAction
    ? lang === "en"
      ? (announcementAction === "undo" ? "Undone" : "Redone")
      : (announcementAction === "undo" ? "已撤销" : "已重做")
    : "";
  const [domain, setDomain] = useState<AssetDomain>("effects");
  const [query, search] = useState("");
  const [playing, play] = useState(false);
  const [connect, show] = useState(false);
  const [entry, inspect] = useState<EffectRegistryEntry>();
  const [error, warn] = useState("");
  const [editing, setEditing] = useState<number>();
  const [ripple, setRipple] = useState(true);
  const timingLocked = !isSingleTrack(board.shots);
  const current = editing === undefined ? undefined : board.shots[editing];
  const [commands, showCommands] = useState(false);
  useEffect(() => {
    function open(e: KeyboardEvent) {
      if (document.querySelector('dialog[open], [aria-modal="true"], [role="dialog"]:not([hidden])')) return;
      const action = historyShortcut(e);
      if (action) {
        e.preventDefault();
        if (action === "undo" ? canUndo(history) : canRedo(history)) navigate(action);
      } else if (commandShortcut(e)) {
        e.preventDefault();
        showCommands(true);
      }
    }
    document.addEventListener("keydown", open);
    return () => document.removeEventListener("keydown", open);
  }, [history]);
  function loadTemplate(next: StoryboardSpec) {
    setBoard(next);
    expand(true);
    warn("");
  }
  function close() {
    inspect(undefined);
    setEditing(undefined);
  }
  const [basketPanel, setBasketPanel] = useState<BasketPanel>();
  const [expanded, expand] = useState(false);
  useEffect(() => {
    const value = new URLSearchParams(location.search).get("sb");
    let restored: StoryboardSpec | undefined;
    if (value !== null) {
      try {
        restored = compileForPreview(readBoard(value)).storyboard;
      } catch (e) {
        const currentLang = resolveBrowserLang();
        warn(
          (currentLang === "en" ? "Invalid share link or preset changed · " : "分享链接无效或预设已变更 · ") +
            errorMessage(e, currentLang),
        );
      }
    } else {
      try {
        restored = loadStoredBoard(window.localStorage);
      } catch {
        // Accessing the storage getter itself can throw in restricted contexts.
      }
    }
    if (restored) {
      update(reset({ board: restored, rotation: isRotation(restored) }));
      expand(true);
    }
  }, []);
  useEffect(() => {
    // Both initial render and reset have empty stacks. Undo to the first
    // snapshot still has a future, so it must also update the draft.
    if (!history.past.length && !history.future.length) return;
    try {
      saveStoredBoard(window.localStorage, history.present.board);
    } catch {
      // Storage access is optional, including after a permissions change.
    }
  }, [history]);
  const palette = r.palettes.find((p) => p.id === board.paletteId)!;
  function add(
    { spec }: EffectRegistryEntry,
    duration = spec.timing.defaultDurationMs,
    params = lang === "en" ? englishSample(spec.defaultParams) : spec.defaultParams,
  ) {
    if (current && editing !== undefined) {
      const shots = retimeShots(
        board.shots,
        editing,
        current.startMs,
        duration,
        ripple,
      );
      setBoard({
        ...board,
        shots: shots.map((shot, i) =>
          i === editing ? { ...shot, params } : shot,
        ),
      });
      close();
      return;
    }
    const startMs = board.shots.reduce(
      (end, shot) => Math.max(end, shot.endMs),
      0,
    );
    setBoard({
      ...board,
      shots: [
        ...board.shots,
        {
          shotId: nextShotId(board.shots),
          effectId: spec.id,
          startMs,
          endMs: startMs + duration,
          params,
        },
      ],
    });
    close();
  }
  return { rotation, selectMaster, scriptEditor: { script, changeScript, applyRecipe, status, report }, history, board, announcement, setBoard, navigate, domain, setDomain, query, search,
    playing, play, connect, show, entry, inspect, error, warn, editing, setEditing, ripple, setRipple,
    timingLocked, current, commands, showCommands, loadTemplate, close, basketPanel, setBasketPanel,
    expanded, expand, palette, add };
}
