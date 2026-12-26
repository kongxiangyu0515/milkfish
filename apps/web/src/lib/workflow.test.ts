import { createElement, Fragment } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { REGISTRY } from "@milkfish/catalog/registry";
import { I18nProvider, type Lang } from "./i18n";
import { EditorGuide, MotionSpec } from "../components/EffectInspector";
import CompanionBanner from "../components/CompanionBanner";
import WorkflowRibbon from "../components/WorkflowRibbon";

function render(initialLang: Lang, ...children: React.ReactElement[]) {
  return renderToStaticMarkup(createElement(I18nProvider, {
    initialLang, children: createElement(Fragment, null, ...children),
  }));
}

describe("workbench guidance", () => {
  it("keeps server output silent for the optional companion", () => {
    expect(render("zh", createElement(CompanionBanner))).toBe("");
  });

  it("labels all four actions and leaves unbound steps as text", () => {
    const en = render("en", createElement(WorkflowRibbon, {
      onFocusSearch() {}, onOpenDeck() {}, onPreviewFirst() {}, onOpenMcp() {},
    }));
    expect(en.match(/<button/g)).toHaveLength(5);
    expect(en).not.toMatch(/\p{Script=Han}/u);
    const zh = render("zh", createElement(WorkflowRibbon));
    expect(zh.match(/<button/g)).toHaveLength(1);
    expect(zh).toContain("找效果");
    expect(zh).toContain("导剪映");
  });

  it("localizes every spec and editing guide, keeping raw specs collapsed in Chinese", () => {
    for (const entry of REGISTRY.effects) {
      const { spec } = entry;
      const motion = createElement(MotionSpec, { spec });
      const guide = createElement(EditorGuide, { entry, target: "jianying" });
      expect(render("en", motion, guide), spec.id).not.toMatch(/\p{Script=Han}/u);
      const zh = render("zh", motion, guide);
      expect(zh, spec.id).toContain("<details><summary>AI 原始英文规格（供模型读取）");
      expect(zh, spec.id).toContain("<summary>剪映 · ");
      expect(zh.split("<details>")[0], spec.id).toMatch(/入场|停留|退场/);
    }
  });
});
