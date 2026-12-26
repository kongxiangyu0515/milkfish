import React from "react";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { EffectRegistryEntrySchema, PaletteSpecSchema, type AspectRatio } from "@milkfish/schema";
import { getViewport, type EffectModule } from "../../core";
import neutral from "../../palettes/wireframe-neutral.json";
import consolePalette from "../../palettes/mint-console.json";
import { REGISTRY, getEffectModule } from "../../index";

// Pack 20 keeps a strict fx12- namespace: 8 data charts, 12 overlays and 4 transitions.
const PACK20 = [
  "fx12-agent-collaboration-graph",
  "fx12-workflow-pipeline-status",
  "fx12-benchmark-score-bars",
  "fx12-context-window-meter",
  "fx12-cost-latency-scatter",
  "fx12-skill-tree-unfold",
  "fx12-knowledge-graph-pulse",
  "fx12-input-output-compare-flow",
  "fx12-podcast-wave-caption",
  "fx12-reasoning-fold-card",
  "fx12-code-diff-compare-card",
  "fx12-command-line-output-box",
  "fx12-shortcut-keys-float",
  "fx12-book-toc-locator",
  "fx12-duo-interview-nameplate",
  "fx12-practice-steps-checklist",
  "fx12-page-focus-highlight",
  "fx12-tool-ecosystem-matrix",
  "fx12-time-saving-float",
  "fx12-classic-quote-card",
  "fx12-digital-scanline-wipe",
  "fx12-terminal-clear-flash",
  "fx12-card-shuffle-flip",
  "fx12-aperture-zoom-depth",
].sort();

// Previews that own SVG ids must isolate them per instance through React useId().
const ID_EFFECTS = ["fx12-digital-scanline-wipe", "fx12-card-shuffle-flip", "fx12-aperture-zoom-depth"];
const DDICT = new URL("../../../../../apps/web/src/lib/catalog-assets-en.ts", import.meta.url);

const effects = REGISTRY.effects.filter(entry => entry.spec.id.startsWith("fx12-"));
const palette = PaletteSpecSchema.parse(neutral);
const alternate = PaletteSpecSchema.parse(consolePalette);
const ratios = ["16:9", "9:16", "1:1"] as const;
const CJK = /[\u3400-\u9fff]/;
const LATIN = /[A-Za-z]/;
const ALNUM = /[A-Za-z0-9]/;
const FULLWIDTH = /[\u3000-\u303f\uff00-\uffef]/;
const PAINTS = /(?:fill|stroke)="([^"]+)"/g;

function moduleOf(id: string): EffectModule<Record<string, unknown>> {
  const module = getEffectModule(id);
  if (!module) throw new Error("Missing effect " + id);
  return module as EffectModule<Record<string, unknown>>;
}

function frame(id: string, progress: number, aspectRatio: AspectRatio = "16:9",
  durationMs?: number, params?: Record<string, unknown>, colors = palette) {
  const module = moduleOf(id);
  const duration = durationMs ?? module.spec.timing.defaultDurationMs;
  return renderToStaticMarkup(<module.Preview palette={colors} aspectRatio={aspectRatio}
    timeMs={progress * duration} durationMs={duration} timing={module.spec.timing}
    params={params ?? module.defaultParams} />);
}

describe("pack 20 workflow, podcast and efficiency effects", () => {
  it("registers exactly the 24 fx12 presets split across three categories", () => {
    expect(effects.map(entry => entry.spec.id).sort()).toEqual(PACK20);
    expect(new Set(effects.map(entry => entry.spec.id)).size).toBe(24);
    expect(effects.filter(entry => entry.spec.category === "data-viz")).toHaveLength(8);
    expect(effects.filter(entry => entry.spec.category === "overlays")).toHaveLength(12);
    expect(effects.filter(entry => entry.spec.category === "transitions")).toHaveLength(4);
  });

  it.each(effects.map(entry => entry.spec))("$id matches the registry contract", spec => {
    const module = moduleOf(spec.id);
    EffectRegistryEntrySchema.parse({ spec: module.spec, adapters: module.adapters, sourcePath: spec.id });
    expect(module.paramsSchema.parse(spec.defaultParams)).toEqual(module.defaultParams);
    expect(Object.keys(module.adapters).sort()).toEqual(["after-effects", "chatcut", "jianying", "remotion"]);
    expect(Object.fromEntries(spec.paramFields.map(field => [field.key, field.defaultValue]))).toEqual(module.defaultParams);
    expect(spec.timing.enterMs + spec.timing.holdMs + spec.timing.exitMs).toBe(spec.timing.defaultDurationMs);
    for (const recipe of Object.values(module.adapters)) {
      expect(recipe.steps.length).toBeGreaterThanOrEqual(4);
      expect(recipe.keyParameters.css_gsap).toBeTypeOf("string");
    }
  });

  it.each(effects.map(entry => entry.spec.id))("%s keeps previews token-only, deterministic and phase-driven", id => {
    const module = moduleOf(id);
    const code = readFileSync(new URL(`../${module.spec.category}/${id}/Preview.tsx`, import.meta.url), "utf8");
    expect(code).toMatch(/resolvePhaseProgress\s*\(/);
    expect(code).not.toMatch(/#[\da-f]{3,8}\b|\b(?:rgba?|hsla?)\s*\(/i);
    expect(code).not.toMatch(/\b(?:fill|stroke|stopColor|stopColor|color)\s*[:=]\s*\{?\s*["'`](?!(?:none|transparent|currentColor)["'`])[a-z]+["'`]/i);
    expect(code).not.toMatch(/Math\.random|Date\.now|requestAnimationFrame|setInterval|setTimeout|@keyframes/);
    if (/\bid[=:]/.test(code)) expect(code).toContain("useId");
  });

  for (const ratio of ratios) {
    it(`renders deterministic token paints on ${ratio} without geometry drift`, () => {
      for (const id of PACK20) {
        const geometry = frame(id, .5, ratio);
        expect(geometry.startsWith("<svg")).toBe(true);
        expect(geometry).toBe(frame(id, .5, ratio));
        expect(frame(id, .5, ratio, undefined, undefined, alternate).replace(PAINTS, ""))
          .toBe(frame(id, .5, ratio).replace(PAINTS, ""));
        for (const progress of [0, .3, .5, .7, 1]) {
          const svg = frame(id, progress, ratio);
          expect(svg).toContain(`viewBox="${getViewport(ratio).viewBox}"`);
          expect(svg).not.toMatch(/NaN|undefined|Infinity|<script|<foreignObject|<image/);
          for (const match of svg.matchAll(PAINTS)) {
            expect([...Object.values(palette.tokens), "none", "transparent", "currentColor"]).toContain(match[1]!);
          }
        }
      }
    });
  }

  it.each(effects.map(entry => entry.spec.id))("%s replays identical frames on reverse scrubs", id => {
    const times = [0, .08, .32, .5, .68, .92, 1];
    const forward = times.map(time => frame(id, time));
    expect(times.slice().reverse().map(time => frame(id, time))).toEqual(forward.slice().reverse());
    expect(new Set(forward).size).toBeGreaterThan(2);
    expect(frame(id, -3)).toBe(frame(id, 0));
  });

  it("isolates every SVG id across multiple instances in one document", () => {
    const html = renderToStaticMarkup(
      <>
        {ID_EFFECTS.flatMap(id => {
          const module = moduleOf(id);
          return [0, .5, 1].map((progress, index) => (
            <module.Preview key={id + "-" + index} palette={palette} aspectRatio={"16:9" as AspectRatio}
              timeMs={progress * module.spec.timing.defaultDurationMs}
              durationMs={module.spec.timing.defaultDurationMs}
              timing={module.spec.timing} params={module.defaultParams} />
          ));
        })}
      </>,
    );
    const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map(match => match[1]!);
    expect(ids.length).toBeGreaterThan(0);
    expect(ids.every(id => !id.includes(":"))).toBe(true);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("keeps Chinese copy Chinese and English copy English", () => {
    for (const { spec } of effects) {
      for (const english of [spec.name, spec.summary, spec.aiDescription, spec.timing.stretchNote]) {
        expect(english).not.toMatch(CJK);
        expect(english.trim().length).toBeGreaterThan(0);
      }
      expect(spec.name).toMatch(LATIN);
      for (const chinese of [spec.nameZh, spec.summaryZh]) {
        expect(chinese).toMatch(CJK);
        expect(chinese).not.toMatch(ALNUM);
      }
      for (const useCase of spec.useCases) {
        expect(useCase).toMatch(CJK);
        expect(useCase).not.toMatch(ALNUM);
      }
      for (const tag of spec.tags) {
        expect(CJK.test(tag) && LATIN.test(tag)).toBe(false);
        expect(tag).toMatch(CJK.test(tag) ? /^[\u3400-\u9fff]+$/ : /^[a-z0-9-]+$/);
      }
      for (const field of spec.paramFields) {
        expect(field.label).not.toMatch(CJK);
        expect(field.labelZh).toMatch(CJK);
        expect(field.labelZh).not.toMatch(ALNUM);
        expect(field.description).toMatch(CJK);
        expect(field.description).not.toMatch(LATIN);
      }
      for (const beat of spec.motionBeats) {
        expect(beat.description).toMatch(CJK);
        expect(beat.description).not.toMatch(ALNUM);
      }
    }
  });

  it("mirrors every new preset in the pure English asset dictionary", () => {
    const source = readFileSync(DDICT, "utf8");
    for (const { spec } of effects) {
      const pattern = new RegExp('"effects:' + spec.id + '": \\{\\s*name: "([^"]+)",\\s*description: "([^"]+)"');
      const match = pattern.exec(source);
      expect(match, spec.id).not.toBeNull();
      expect(match![1]).toBe(spec.name);
      expect(match![2]!.length).toBeGreaterThan(8);
      expect(match![2]).not.toMatch(CJK);
      expect(match![2]).not.toMatch(FULLWIDTH);
    }
  });

  it("draws the signature geometry of the wave", () => {
    expect(frame("fx12-agent-collaboration-graph", .5)).toContain("协作分工");
    expect(frame("fx12-workflow-pipeline-status", .5)).toContain("已完成");
    expect(frame("fx12-workflow-pipeline-status", .5)).toContain("进行中");
    expect(frame("fx12-benchmark-score-bars", .6)).toContain("92分");
    expect(frame("fx12-context-window-meter", .5)).toContain("阈值");
    expect(frame("fx12-cost-latency-scatter", .8)).toContain("最优区间");
    expect(frame("fx12-skill-tree-unfold", .8)).toContain("结构");
    expect(frame("fx12-knowledge-graph-pulse", .5)).toContain("stroke-dasharray");
    expect(frame("fx12-input-output-compare-flow", .8)).toContain("处理");
    expect(frame("fx12-podcast-wave-caption", .6)).toContain("主持人");
    expect(frame("fx12-reasoning-fold-card", .8)).toContain("结论");
    expect(frame("fx12-code-diff-compare-card", .9)).toContain("增 2");
    expect(frame("fx12-command-line-output-box", .9)).toContain("完成");
    expect(frame("fx12-shortcut-keys-float", .5)).toContain("快速保存");
    expect(frame("fx12-book-toc-locator", .6)).toContain("目录");
    expect(frame("fx12-duo-interview-nameplate", .8)).toContain("来宾");
    expect(frame("fx12-practice-steps-checklist", .8)).toContain("已完成");
    expect(frame("fx12-page-focus-highlight", .8)).toContain("重点区域");
    expect(frame("fx12-tool-ecosystem-matrix", .8)).toContain("工具生态矩阵");
    expect(frame("fx12-time-saving-float", .8)).toContain("省下");
    expect(frame("fx12-classic-quote-card", .9)).toContain("真正的效率");
    expect(frame("fx12-digital-scanline-wipe", .5).match(/clipPath/g)!.length).toBeGreaterThan(4);
    expect(frame("fx12-terminal-clear-flash", .35)).toContain("清屏");
    expect(frame("fx12-card-shuffle-flip", .5)).toContain("clipPath");
    expect(frame("fx12-aperture-zoom-depth", .75)).toContain("clipPath");
    expect(frame("fx12-aperture-zoom-depth", .5)).toContain("<path");
  });
});