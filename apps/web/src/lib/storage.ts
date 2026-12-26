import type { StoryboardSpec } from "@milkfish/schema";
import type { ExternalBoard } from "../../../../scripts/render/v7-ae-engine/gallery-contract";
import { parseBoardJson, serializeBoardJson } from "./storyboard";

export const DRAFT_STORAGE_KEY = "milkfish.storyboard.draft.v1";
type DraftStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export function loadStoredBoard(storage: DraftStorage): (StoryboardSpec & ExternalBoard) | undefined {
  try {
    const text = storage.getItem(DRAFT_STORAGE_KEY);
    if (!text) return;
    const board = parseBoardJson(text);
    return board.shots.length || board.externalAep?.length ? board : undefined;
  } catch {
    return undefined;
  }
}

export function clearStoredBoard(storage: DraftStorage): boolean {
  try {
    storage.removeItem(DRAFT_STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}

export function saveStoredBoard(storage: DraftStorage, board: StoryboardSpec & ExternalBoard): boolean {
  try {
    if (!Array.isArray(board.shots)) return false;
    if (!board.shots.length && !board.externalAep?.length) return clearStoredBoard(storage);
    // The JSON backup validator compiles the board before replacing a good draft.
    storage.setItem(DRAFT_STORAGE_KEY, serializeBoardJson(board));
    return true;
  } catch {
    return false;
  }
}
