import { expect, it } from "vitest";
import { REGISTRY } from "@milkfish/catalog/registry";
import { readBoard, shareUrl } from "./share-url";

it("restores Unicode notes, editor and shot overrides from URL-safe state", () => {
  const { spec } = REGISTRY.effects[0]!;
  const board = {
    title: "分镜 🐟",
    aspectRatio: spec.defaultAspectRatio,
    fps: 30,
    paletteId: REGISTRY.palettes[0]!.id,
    targetTool: "remotion" as const,
    shots: [
      {
        shotId: "shot-1",
        effectId: spec.id,
        startMs: 0,
        endMs: spec.timing.defaultDurationMs,
        notes: "节奏 + 1 / 2",
        paletteOverrideId: REGISTRY.palettes.at(-1)!.id,
        params: spec.defaultParams,
      },
    ],
  };
  const url = new URL(shareUrl(board, "https://example.org/?lang=zh"));
  const state = url.searchParams.get("sb")!;
  expect(state).toMatch(/^[\w-]+$/);
  expect(url.searchParams.get("lang")).toBe("zh");
  expect(readBoard(state)).toEqual(board);
  expect(() => readBoard("e30")).toThrow();
});
