import { REGISTRY } from "@milkfish/catalog/registry";
import type { StoryboardSpec } from "@milkfish/schema";
import type { Lang } from "./i18n";
import { englishSample } from "./preview-samples";
import { applyTemplate, nextShotId } from "./storyboard";

export const starterKits = [
  { id: "macro-earnings-deepdive", zh: "财经避坑四件套", en: "Finance checks" },
  { id: "product-spec-showdown", zh: "硬核评测四件套", en: "Product review" },
  { id: "tutorial-shortcut-walkthrough", zh: "知识干货三步拆解", en: "Three-step guide" },
] as const;

export function appendKit(board: StoryboardSpec, lang: Lang, kit: typeof starterKits[number] = starterKits[0]) {
  const template = REGISTRY.templates.find(t => t.id === kit.id)!;
  const shots = template.shots.map(shot => {
    const { spec } = REGISTRY.effects.find(e => e.spec.id === shot.effectId)!;
    const notes = shot.note?.split(" / ");
    return {
      ...shot, note: lang === "en" ? notes?.[1] : notes?.[0],
      params: lang === "en" ? englishSample({ ...spec.defaultParams, ...shot.params }) : shot.params,
    };
  });
  return applyTemplate({ ...template, shots }, "append", board);
}

// Use the presenter layout with an empty evidence label so the overlay is the focus.
export function blankPresenter(board: StoryboardSpec) {
  const { spec } = REGISTRY.effects.find(({ spec }) =>
    spec.category === "talking-head" && "evidenceLabel" in spec.defaultParams)!;
  return {
    shotId: nextShotId(board.shots), effectId: spec.id, startMs: 0, endMs: spec.timing.defaultDurationMs,
    params: { ...spec.defaultParams, evidenceLabel: "" },
  };
}
