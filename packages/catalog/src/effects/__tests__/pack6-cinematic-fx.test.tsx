import React from "react";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { EffectRegistryEntrySchema, PaletteSpecSchema, type AspectRatio } from "@milkfish/schema";
import { getViewport, type EffectModule } from "../../core";
import neutral from "../../palettes/wireframe-neutral.json";
import dark from "../../palettes/tech-obsidian.json";
import splitDual from "../overlays/fx6-split-dual-frame";
import pipSpeaker from "../overlays/fx6-pip-speaker-circle";
import pipEditorial from "../overlays/fx6-pip-editorial-card";
import threeColumn from "../overlays/fx6-three-column-grid";
import warmPaper from "../overlays/fx6-warm-paper-grid";
import terminalScan from "../overlays/fx6-terminal-scan-grid";
import depthFocus from "../overlays/fx6-depth-focus-frame";
import newspaper from "../overlays/fx6-newspaper-backdrop";
import loupeTrack from "../overlays/fx6-loupe-track-zoom";
import laserRow from "../overlays/fx6-laser-row-scan";
import handCircle from "../overlays/fx6-hand-circle-sweep";
import markerSwipe from "../overlays/fx6-marker-double-swipe";
import spotlight from "../overlays/fx6-spotlight-vignette";
import pointerArc from "../overlays/fx6-dynamic-pointer-arc";
import beforeAfter from "../overlays/fx6-before-after-slider";
import freezeFrame from "../overlays/fx6-freeze-frame-badge";
import paperTear from "../transitions/fx6-paper-tear-wipe";
import filmBurn from "../transitions/fx6-film-burn-flash";
import blindsFlip from "../transitions/fx6-blinds-flip-wipe";
import magazineTurn from "../transitions/fx6-magazine-page-turn";
import colorSlice from "../transitions/fx6-color-block-slice";
import zoomPunch from "../transitions/fx6-zoom-punch-cut";
import signalGlitch from "../transitions/fx6-signal-glitch-cut";
import clockSweep from "../transitions/fx6-clock-sweep-wipe";

const palettes = [PaletteSpecSchema.parse(neutral), PaletteSpecSchema.parse(dark)];
const ratios: AspectRatio[] = ["16:9", "9:16", "1:1"];
const expected: Array<[string, string, EffectModule<any>]> = [
  ["fx6-split-dual-frame", "overlays", splitDual],
  ["fx6-pip-speaker-circle", "overlays", pipSpeaker],
  ["fx6-pip-editorial-card", "overlays", pipEditorial],
  ["fx6-three-column-grid", "overlays", threeColumn],
  ["fx6-warm-paper-grid", "overlays", warmPaper],
  ["fx6-terminal-scan-grid", "overlays", terminalScan],
  ["fx6-depth-focus-frame", "overlays", depthFocus],
  ["fx6-newspaper-backdrop", "overlays", newspaper],
  ["fx6-loupe-track-zoom", "overlays", loupeTrack],
  ["fx6-laser-row-scan", "overlays", laserRow],
  ["fx6-hand-circle-sweep", "overlays", handCircle],
  ["fx6-marker-double-swipe", "overlays", markerSwipe],
  ["fx6-spotlight-vignette", "overlays", spotlight],
  ["fx6-dynamic-pointer-arc", "overlays", pointerArc],
  ["fx6-before-after-slider", "overlays", beforeAfter],
  ["fx6-freeze-frame-badge", "overlays", freezeFrame],
  ["fx6-paper-tear-wipe", "transitions", paperTear],
  ["fx6-film-burn-flash", "transitions", filmBurn],
  ["fx6-blinds-flip-wipe", "transitions", blindsFlip],
  ["fx6-magazine-page-turn", "transitions", magazineTurn],
  ["fx6-color-block-slice", "transitions", colorSlice],
  ["fx6-zoom-punch-cut", "transitions", zoomPunch],
  ["fx6-signal-glitch-cut", "transitions", signalGlitch],
  ["fx6-clock-sweep-wipe", "transitions", clockSweep],
];

function frame<P>(effect: EffectModule<P>, fraction: number, ratio: AspectRatio = "16:9",
  durationMs = effect.spec.timing.defaultDurationMs, params: P = effect.defaultParams, palette = palettes[0]!) {
  return renderToStaticMarkup(React.createElement(effect.Preview, {
    timeMs: fraction * durationMs, durationMs, timing: effect.spec.timing, aspectRatio: ratio, palette, params,
  }));
}
const hasCjk = /[\u3400-\u9fff]/;
const hasLatin = /[A-Za-z]/;
const stripPaints = (svg: string) => svg.replace(/(?:fill|stroke|stop-color)="[^"]*"/g, "");

it("registers exactly the 24 new fx6 presets in the generated registry without touching existing ids", () => {
  const registry = JSON.parse(readFileSync(new URL("../../generated/registry.json", import.meta.url), "utf8")) as {
    effects: Array<{ spec: { id: string; category: string } }>;
  };
  const fx6 = registry.effects.filter(e => e.spec.id.startsWith("fx6-"));
  expect(fx6).toHaveLength(24);
  expect(new Set(fx6.map(e => e.spec.id))).toEqual(new Set(expected.map(([id]) => id)));
  for (const [id, category] of expected) {
    expect(registry.effects.find(e => e.spec.id === id)?.spec.category).toBe(category);
  }
  expect(fx6.filter(e => e.spec.category === "overlays")).toHaveLength(16);
  expect(fx6.filter(e => e.spec.category === "transitions")).toHaveLength(8);
});

for (const [id, category, effect] of expected) {
  const { spec, adapters, Preview, defaultParams, paramsSchema } = effect;
  describe(id, () => {
    it("uses phase timing and palette paints throughout the preview source", () => {
      expect(spec.id).toBe(id);
      expect(spec.category).toBe(category);
      const code = readFileSync(new URL(`../${category}/${id}/Preview.tsx`, import.meta.url), "utf8");
      expect(code).toMatch(/resolvePhaseProgress\s*\(/);
      expect(code).not.toMatch(/#[\da-f]{3,8}\b|\b(?:rgba?|hsla?)\s*\(/i);
      expect(code).not.toMatch(/\b(?:fill|stroke|stopColor|color)\s*[:=]\s*\{?\s*["'`](?!(?:none|transparent|currentColor)["'`])[a-z]+["'`]/i);
      expect(code).not.toMatch(/Math\.random|Date\.now|requestAnimationFrame|setInterval|@keyframes/);
      if (/\bid="/.test(code) || /url\(#/.test(code)) expect(code).toContain("useId");
    });

    it("matches the registry contract, inspector defaults and strict params", () => {
      EffectRegistryEntrySchema.parse({ spec, adapters, sourcePath: id });
      expect(paramsSchema.parse(spec.defaultParams)).toEqual(defaultParams);
      expect(Object.fromEntries(spec.paramFields.map(f => [f.key, f.defaultValue]))).toEqual(defaultParams);
      expect(Object.keys(defaultParams).sort()).toEqual(spec.paramFields.map(f => f.key).sort());
      expect(Object.keys(adapters).sort()).toEqual(["after-effects", "chatcut", "jianying", "remotion"]);
      expect(paramsSchema.safeParse({ ...defaultParams, unexpected: true }).success).toBe(false);
      const t = spec.timing;
      expect(t.enterMs + t.holdMs + t.exitMs).toBe(t.defaultDurationMs);
      expect(t.minDurationMs).toBeLessThanOrEqual(t.defaultDurationMs);
      expect(t.defaultDurationMs).toBeLessThanOrEqual(t.maxDurationMs);
      for (const field of spec.paramFields) {
        expect(paramsSchema.safeParse({ ...defaultParams, [field.key]: undefined }).success).toBe(false);
        const invalid: unknown[] = field.type === "string" ? ["", " ", "A".repeat(80), 7]
          : field.type === "number" ? [field.min! - 1, field.max! + 1, NaN, String(defaultParams[field.key])]
            : field.type === "boolean" ? ["true", 1, null]
              : ["__invalid__", 1, null];
        for (const value of invalid) {
          expect(paramsSchema.safeParse({ ...defaultParams, [field.key]: value }).success).toBe(false);
        }
        if (field.type === "number") {
          expect(paramsSchema.safeParse({ ...defaultParams, [field.key]: field.min }).success).toBe(true);
          expect(paramsSchema.safeParse({ ...defaultParams, [field.key]: field.max }).success).toBe(true);
        }
        if (field.type === "enum") {
          for (const option of field.options ?? []) {
            expect(paramsSchema.safeParse({ ...defaultParams, [field.key]: option.value }).success).toBe(true);
          }
        }
      }
      for (const recipe of Object.values(adapters)) {
        expect(recipe.tool).toBeTruthy();
        expect(recipe.steps.length).toBeGreaterThanOrEqual(4);
        expect(recipe.keyParameters.css_gsap).toBeTypeOf("string");
      }
    });

    it("keeps Chinese name, summary, labels and human tags pure, and English fields free of Chinese", () => {
      expect(spec.name).toMatch(hasLatin);
      expect(spec.name).not.toMatch(hasCjk);
      expect(spec.summary).not.toMatch(hasCjk);
      expect(spec.aiDescription).not.toMatch(hasCjk);
      for (const useCase of spec.useCases) expect(useCase).not.toMatch(hasCjk);
      for (const beat of spec.motionBeats) expect(beat.description).not.toMatch(hasCjk);
      expect(spec.nameZh).toMatch(hasCjk);
      expect(spec.nameZh).not.toMatch(/[A-Za-z0-9]/);
      expect(spec.summaryZh).toMatch(hasCjk);
      expect(spec.summaryZh).not.toMatch(/[A-Za-z0-9]/);
      const machine = spec.tags.filter(t => /^(?:scene|role|slot)-/.test(t));
      expect(machine.filter(t => t.startsWith("scene-"))).toHaveLength(1);
      expect(machine.filter(t => t.startsWith("role-")).length).toBeGreaterThanOrEqual(1);
      const humanTags = spec.tags.filter(t => !/^(?:scene|role|slot)-/.test(t));
      expect(humanTags.length).toBeGreaterThan(0);
      for (const tag of humanTags) {
        expect(tag).toMatch(hasCjk);
        expect(tag).not.toMatch(/[A-Za-z0-9]/);
      }
      for (const field of spec.paramFields) {
        expect(field.labelZh).toMatch(hasCjk);
        expect(field.labelZh).not.toMatch(/[A-Za-z0-9]/);
        expect(field.label).not.toMatch(hasCjk);
        expect(field.description).not.toMatch(hasCjk);
        for (const option of field.options ?? []) {
          expect(option.labelZh ?? "").not.toMatch(/[A-Za-z0-9]/);
          expect(option.label).not.toMatch(hasCjk);
        }
      }
      for (const recipe of Object.values(adapters)) {
        expect(recipe.summary).not.toMatch(hasCjk);
        for (const step of recipe.steps) expect(step).not.toMatch(hasCjk);
      }
    });

    it("renders deterministic palette-only SVG with no stray values across ratios and durations", () => {
      const { timing } = spec;
      for (const duration of [timing.minDurationMs, timing.defaultDurationMs, timing.maxDurationMs]) {
        const scale = timing.stretchMode === "scale" ? duration / timing.defaultDurationMs : 1;
        const enterEdge = timing.enterMs * scale;
        const exitStart = duration - timing.exitMs * scale;
        const times = [0, 0.25 * duration, 0.5 * duration, 0.75 * duration, duration,
          enterEdge / 2, exitStart + (duration - exitStart) / 2];
        for (const ratio of ratios) {
          const viewBox = getViewport(ratio).viewBox;
          for (const palette of palettes) {
            const allowed = new Set([...Object.values(palette.tokens), "none", "transparent", "currentColor"]);
            for (const timeMs of times) {
              const svg = renderToStaticMarkup(React.createElement(Preview, {
                timeMs, durationMs: duration, timing, aspectRatio: ratio, palette, params: defaultParams,
              }));
              expect(svg).toMatch(/^<svg\b/);
              expect(svg).toContain(`viewBox="${viewBox}"`);
              expect(svg).not.toMatch(/NaN|Infinity|undefined/);
              expect(svg).toEqual(renderToStaticMarkup(React.createElement(Preview, {
                timeMs, durationMs: duration, timing, aspectRatio: ratio, palette, params: defaultParams,
              })));
              for (const [, paint] of svg.matchAll(/(?:fill|stroke|stop-color)="([^"]+)"/g)) {
                expect(allowed.has(paint!) || /^url\(#fx6[a-zA-Z0-9_-]+\)$/.test(paint!)).toBe(true);
              }
            }
          }
        }
      }
    });

    it("recolors every painted element without changing geometry", () => {
      const paints = /(?:fill|stroke|stop-color)="([^"]*)"/g;
      for (const ratio of ratios) {
        for (const fraction of [0, 0.3, 0.5, 0.7, 1]) {
          const first = frame(effect, fraction, ratio, undefined, defaultParams, palettes[0]!);
          const second = frame(effect, fraction, ratio, undefined, defaultParams, palettes[1]!);
          expect(stripPaints(second)).toEqual(stripPaints(first));
          for (const [, paint] of second.matchAll(paints)) {
            expect([...Object.values(palettes[1]!.tokens), "none", "transparent", "currentColor"].includes(paint!) ||
              /^url\(#fx6[a-zA-Z0-9_-]+\)$/.test(paint!)).toBe(true);
          }
        }
      }
    });

    it("moves during entrance, respects duration stretching and produces several distinct frames", () => {
      const { timing } = spec;
      const half = timing.enterMs / 2;
      const initial = frame(effect, half / timing.defaultDurationMs, "1:1");
      expect(initial).not.toBe(frame(effect, 0, "1:1"));
      const duration = timing.maxDurationMs;
      const fraction = half / (timing.stretchMode === "hold" ? duration : timing.defaultDurationMs);
      expect(frame(effect, fraction, "1:1", duration)).toBe(initial);
      const distinct = new Set([0, 0.25, 0.5, 0.75, 1].map(f => frame(effect, f, "1:1")));
      expect(distinct.size).toBeGreaterThan(2);
    });

    it("isolates SVG ids and url references across two instances in one tree", () => {
      const timing = spec.timing;
      const props = {
        timeMs: timing.defaultDurationMs * 0.5, durationMs: timing.defaultDurationMs, timing,
        aspectRatio: "16:9" as AspectRatio, palette: palettes[0]!, params: defaultParams,
      };
      const tree = renderToStaticMarkup(React.createElement(React.Fragment, null,
        React.createElement(Preview, { ...props, key: "a" }),
        React.createElement(Preview, { ...props, key: "b" }),
      ));
      const ids = Array.from(tree.matchAll(/\sid="([^"]+)"/g), m => m[1]!);
      const refs = Array.from(tree.matchAll(/(?:url\(#|href="#)([^")]+)/g), m => m[1]!);
      if (ids.length === 0) return;
      expect(ids.length % 2).toBe(0);
      expect(new Set(ids).size).toBe(ids.length);
      for (const svgId of ids) expect(svgId.startsWith("fx6")).toBe(true);
      for (const ref of refs) expect(ids).toContain(ref);
    });

    if (category === "transitions") {
      it("opens on scene A and closes on scene B", () => {
        for (const ratio of ratios) {
          const start = frame(effect, 0, ratio);
          const end = frame(effect, 1, ratio);
          expect(start).toContain("SCENE A");
          expect(start).not.toContain("SCENE B");
          expect(end).toContain("SCENE B");
          expect(end).not.toContain("SCENE A");
        }
      });
    }
  });
}

describe("fx6 targeted motion contracts", () => {
  it("falls back to default params when inspector params fail validation", () => {
    for (const [, , effect] of expected) {
      expect(frame(effect, 0.5, "16:9", undefined, { invalid: true } as never)).toBe(frame(effect, 0.5));
    }
  });

  it("opens the spotlight mask to the configured radius after entrance", () => {
    const duration = spotlight.spec.timing.defaultDurationMs;
    const at = frame(spotlight, spotlight.spec.timing.enterMs / duration, "16:9", duration, {
      ...spotlight.defaultParams, radius: 30,
    });
    expect(at).toContain("SPOTLIGHT");
    expect(at).toContain(`r="300"`);
    const wider = frame(spotlight, spotlight.spec.timing.enterMs / duration, "16:9", duration, {
      ...spotlight.defaultParams, radius: 12,
    });
    expect(wider).toContain(`r="120"`);
  });

  it("scales the loupe document by the zoom parameter and shows the zoom badge", () => {
    const loupeMid = frame(loupeTrack, 0.5, "16:9", undefined, { ...loupeTrack.defaultParams, zoom: 3.2 });
    expect(loupeMid).toContain("3.2×");
    expect(loupeMid).toContain("scale(3.2)");
    expect(frame(loupeTrack, 0.5)).toContain("2.4×");
  });

  it("moves the before/after divider monotonically with the position parameter", () => {
    const duration = beforeAfter.spec.timing.defaultDurationMs;
    const at = beforeAfter.spec.timing.enterMs / duration;
    const left = frame(beforeAfter, at, "16:9", duration, { ...beforeAfter.defaultParams, position: 25 });
    const right = frame(beforeAfter, at, "16:9", duration, { ...beforeAfter.defaultParams, position: 75 });
    const dividerX = (svg: string) => parseFloat(/clipPath id="[^"]+-after"><rect x="([\d.]+)"/.exec(svg)![1]!);
    expect(dividerX(left)).toBeLessThan(dividerX(right));
    expect(left).toContain("BEFORE");
    expect(left).toContain("AFTER");
  });

  it("derives the scan table row and column counts from params", () => {
    const table = frame(laserRow, 0.5, "16:9", undefined, {
      ...laserRow.defaultParams, rows: 5, columns: 5,
    });
    expect(table).toContain(">05</text>");
    expect(table).not.toContain(">07</text>");
    expect(table).toContain("FIELD 4");
    expect(table).not.toContain("FIELD 5");
  });

  it("sweeps the clock wedge through half a rotation during hold and a full reveal at exit", () => {
    const { enterMs, holdMs, defaultDurationMs } = clockSweep.spec.timing;
    const start = frame(clockSweep, 0, "16:9");
    expect(start).toContain("SCENE A");
    expect(start).not.toContain("SCENE B");
    expect(start).not.toContain("wedge)");
    const holdMid = frame(clockSweep, (enterMs + holdMs / 2) / defaultDurationMs, "16:9");
    expect(holdMid).toContain("SCENE A");
    expect(holdMid).toContain("SCENE B");
    expect(holdMid).toContain("wedge)");
    expect(holdMid).toContain(">12</text>");
    expect(holdMid).toContain(">3</text>");
    expect(holdMid).toContain(">6</text>");
    expect(holdMid).toContain(">9</text>");
    const end = frame(clockSweep, 1, "16:9");
    expect(end).toContain("SCENE B");
    expect(end).not.toContain("SCENE A");
  });

  it("keeps burn and flash overlays off at both transition ends", () => {
    const start = frame(filmBurn, 0, "16:9");
    const mid = frame(filmBurn, 0.5, "16:9");
    const end = frame(filmBurn, 1, "16:9");
    expect(start).not.toContain("-burn)");
    expect(end).not.toContain("-burn)");
    expect(mid).toContain("-burn)");
    expect(mid).toContain("SCENE B");
  });
});
