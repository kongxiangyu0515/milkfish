import React from "react";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { EffectRegistryEntrySchema, PaletteSpecSchema, resolvePhaseProgress, type AspectRatio } from "@milkfish/schema";
import { getViewport, type EffectModule } from "../../core";
import neutral from "../../palettes/wireframe-neutral.json";
import consolePalette from "../../palettes/mint-console.json";

import grouped from "../data-viz/grouped-bar-growth";
import stacked from "../data-viz/stacked-percent-bar";
import smooth from "../data-viz/smooth-line-compound";
import area from "../data-viz/area-range-highlight";
import donut from "../data-viz/donut-composition-ring";
import gauge from "../data-viz/gauge-needle-dial";
import quad from "../data-viz/kpi-quad-grid";
import butterfly from "../data-viz/butterfly-divergence";
import waterfall from "../data-viz/waterfall-step-cascade";
import scatter from "../data-viz/quadrant-scatter-plot";
import pk from "../data-viz/pros-cons-pk";
import funnel from "../data-viz/three-step-funnel";
import timeline from "../data-viz/five-node-timeline";
import cause from "../data-viz/cause-chain-vertical";
import pyramid from "../data-viz/pyramid-tier-breakdown";
import scale from "../data-viz/scale-balance-compare";
import mindmap from "../data-viz/mindmap-branch-expand";
import headline from "../overlays/headline-clip-zoom";
import ledger from "../overlays/ledger-row-scan";
import clause from "../overlays/clause-spotlight-loupe";
import swipe from "../overlays/dual-color-swipe";
import corner from "../overlays/corner-note-flag";
import tear from "../overlays/news-tear-reveal";
import freeze from "../overlays/report-scroll-freeze";

const effects = [
  grouped, stacked, smooth, area, donut, gauge, quad, butterfly, waterfall, scatter,
  pk, funnel, timeline, cause, pyramid, scale, mindmap,
  headline, ledger, clause, swipe, corner, tear, freeze,
] as const;

const palette = PaletteSpecSchema.parse(neutral);
const alternate = PaletteSpecSchema.parse(consolePalette);
const ratios = ["16:9", "9:16", "1:1"] as const;

function verify<P extends Record<string, unknown>>(effect: EffectModule<P>) {
  const { spec, adapters, Preview, defaultParams, paramsSchema } = effect;
  const { timing } = spec;
  function frame(fraction: number, aspectRatio: AspectRatio, durationMs = timing.defaultDurationMs, params = defaultParams, colors = palette) {
    return renderToStaticMarkup(
      <Preview timeMs={fraction * durationMs} {...{ durationMs, timing, aspectRatio, palette: colors, params }} />,
    );
  }

  describe(spec.id, () => {
    it("uses phase timing and palette paints throughout the preview source", () => {
      const code = readFileSync(new URL(`../${spec.category}/${spec.id}/Preview.tsx`, import.meta.url), "utf8");
      expect(code).toMatch(/resolvePhaseProgress\s*\(/);
      expect(code).not.toMatch(/#[\da-f]{3,8}\b|\b(?:rgba?|hsla?)\s*\(/i);
      expect(code).not.toMatch(/\b(?:fill|stroke|stopColor|color)\s*[:=]\s*\{?\s*["'`](?!(?:none|transparent|currentColor)["'`])[a-z]+["'`]/i);
      expect(code).not.toMatch(/Math\.random|Date\.now|requestAnimationFrame|setInterval|@keyframes/);
    });

    it("matches the registry contract and inspector defaults", () => {
      EffectRegistryEntrySchema.parse({ spec, adapters, sourcePath: spec.id });
      expect(paramsSchema.parse(spec.defaultParams)).toEqual(defaultParams);
      expect(Object.keys(adapters).sort()).toEqual(["after-effects", "chatcut", "jianying", "remotion"]);
      expect(Object.fromEntries(spec.paramFields.map(f => [f.key, f.defaultValue]))).toEqual(defaultParams);
      expect(timing.enterMs + timing.holdMs + timing.exitMs).toBe(timing.defaultDurationMs);
    });

    for (const ratio of ratios) {
      it(`recolors every painted element on ${ratio} without changing geometry`, () => {
        const paints = /(?:fill|stroke|stop-color)="([^"]+)"/g;
        for (const t of [0, 0.3, 0.5, 0.7, 0.85, 1]) {
          const first = frame(t, ratio);
          const second = frame(t, ratio, undefined, defaultParams, alternate);
          expect(second.replace(paints, "")).toEqual(first.replace(paints, ""));
          for (const [, paint] of second.matchAll(paints)) {
            expect([...Object.values(alternate.tokens), "none", "transparent", "currentColor"]).toContain(paint);
          }
        }
      });
      describe.each([timing.minDurationMs, timing.defaultDurationMs, timing.maxDurationMs])(`${ratio} %i ms`, duration => {
        const scale = timing.stretchMode === "scale" ? duration / timing.defaultDurationMs : 1;
        const start = timing.enterMs * scale / duration;
        const end = 1 - timing.exitMs * scale / duration;
        const samples = [0, 0.3, 0.5, 0.7, 1, start, end, start / 2, start + (end - start) / 4, end - (end - start) / 4, (1 + end) / 2];
        it.each(samples)("at %s", fraction => {
          const svg = frame(fraction, ratio, duration);
          expect(svg).toMatch(/^<svg\b/);
          expect(svg).toContain(`viewBox="${getViewport(ratio).viewBox}"`);
          expect(svg).not.toMatch(/NaN|undefined|Infinity/);
          expect(frame(fraction, ratio, duration)).toBe(svg);
          for (const [, paint] of svg.matchAll(/(?:fill|stroke)="([^"]+)"/g)) {
            expect([...Object.values(palette.tokens), "none"]).toContain(paint);
          }
        });
      });
    }

    it("moves during entrance and respects duration stretching", () => {
      const t = timing.enterMs / 2;
      const initial = frame(t / timing.defaultDurationMs, "1:1");
      expect(initial).not.toBe(frame(0, "1:1"));
      const duration = timing.maxDurationMs;
      const fraction = t / (timing.stretchMode === "hold" ? duration : timing.defaultDurationMs);
      expect(frame(fraction, "1:1", duration)).toBe(initial);
    });
  });
}

verify(grouped);
verify(stacked);
verify(smooth);
verify(area);
verify(donut);
verify(gauge);
verify(quad);
verify(butterfly);
verify(waterfall);
verify(scatter);
verify(pk);
verify(funnel);
verify(timeline);
verify(cause);
verify(pyramid);
verify(scale);
verify(mindmap);
verify(headline);
verify(ledger);
verify(clause);
verify(swipe);
verify(corner);
verify(tear);
verify(freeze);

it("registers exactly the 24 new data-doc presets without duplicating ids", () => {
  const ids = effects.map(e => e.spec.id);
  expect(new Set(ids).size).toBe(24);
  const dataViz = effects.filter(e => e.spec.category === "data-viz").length;
  const overlays = effects.filter(e => e.spec.category === "overlays").length;
  expect(dataViz).toBe(17);
  expect(overlays).toBe(7);
});
