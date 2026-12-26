import React from "react";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { EffectRegistryEntrySchema, PaletteSpecSchema, resolvePhaseProgress, type AspectRatio } from "@milkfish/schema";
import { getViewport, type EffectModule } from "../../core";
import neutral from "../../palettes/wireframe-neutral.json";
import terminal from "../../palettes/finance-terminal.json";

import snowball from "../data-viz/fx7-compound-snowball";
import cashflow from "../data-viz/fx7-cashflow-in-out";
import allocation from "../data-viz/fx7-asset-allocation-bar";
import inflation from "../data-viz/fx7-inflation-erosion";
import dividend from "../data-viz/fx7-dividend-guarantee-split";
import ladder from "../data-viz/fx7-irr-milestone-ladder";
import riskReward from "../data-viz/fx7-risk-reward-meter";
import policyMatrix from "../data-viz/fx7-policy-term-matrix";
import taxSteps from "../data-viz/fx7-tax-bracket-steps";
import cycleWave from "../data-viz/fx7-market-cycle-wave";
import feeDrag from "../data-viz/fx7-fee-drag-compare";
import breakeven from "../data-viz/fx7-breakeven-horizon";

import chapterDots from "../overlays/fx7-chapter-progress-dots";
import lowerThird from "../overlays/fx7-speaker-lower-third";
import citation from "../overlays/fx7-source-citation-bar";
import mythFact from "../overlays/fx7-myth-vs-fact-card";
import takeaway from "../overlays/fx7-three-takeaway-stack";
import countdown from "../overlays/fx7-countdown-reveal-box";
import quoteStrip from "../overlays/fx7-quote-portrait-strip";
import checklist from "../overlays/fx7-checklist-progress-card";
import metricCounter from "../overlays/fx7-social-metric-counter";
import glossary from "../overlays/fx7-definition-glossary-card";
import dateStamp from "../overlays/fx7-key-date-stamp-card";
import verdict from "../overlays/fx7-summary-verdict-banner";

const palettes = [PaletteSpecSchema.parse(neutral), PaletteSpecSchema.parse(terminal)];
const ratios = ["16:9", "9:16", "1:1"] as const;
const FORBIDDEN_PROMISES = ["保本保息", "稳赚不赔", "保证收益"];

function render<P extends Record<string, unknown>>(effect: EffectModule<P>, timeMs: number,
  aspectRatio: AspectRatio = "16:9", durationMs = effect.spec.timing.defaultDurationMs,
  params: NoInfer<P> = effect.defaultParams, palette = palettes[0]!) {
  const { Preview, spec } = effect;
  return renderToStaticMarkup(<Preview {...{ timeMs, durationMs, aspectRatio, params, palette }} timing={spec.timing} />);
}

function verify<P extends Record<string, unknown>>(effect: EffectModule<P>) {
  const { spec, adapters, defaultParams, paramsSchema } = effect;
  describe(spec.id, () => {
    it("avoids literal paint and independent clocks in the preview source", () => {
      const path = new URL(`../${spec.category}/${spec.id}/Preview.tsx`, import.meta.url);
      const source = readFileSync(path, "utf8");
      expect(source).toContain("resolvePhaseProgress");
      expect(source).not.toMatch(/#[\da-f]{3,8}\b|\b(?:rgba?|hsla?)\s*\(/i);
      expect(source).not.toMatch(/(?:fill|stroke)=["'](?!(?:none|transparent|currentColor)["'])[a-z]+["']/i);
      expect(source).not.toMatch(/Math\.random|Date\.now|requestAnimationFrame|@keyframes|setInterval/);
    });

    it("matches the registry contract and inspector defaults", () => {
      EffectRegistryEntrySchema.parse({ spec, adapters, sourcePath: spec.id });
      expect(paramsSchema.parse(spec.defaultParams)).toEqual(defaultParams);
      expect(paramsSchema.safeParse({ ...defaultParams, unexpected: true }).success).toBe(false);
      expect(Object.keys(adapters).sort()).toEqual(["after-effects", "chatcut", "jianying", "remotion"]);
      expect(Object.fromEntries(spec.paramFields.map(f => [f.key, f.defaultValue]))).toEqual(defaultParams);
    });

    it("resolves each stretched phase at its expected boundary", () => {
      const t = spec.timing;
      expect(t.enterMs + t.holdMs + t.exitMs).toBe(t.defaultDurationMs);
      for (const duration of [t.minDurationMs, t.defaultDurationMs, t.maxDurationMs]) {
        const factor = t.stretchMode === "scale" ? duration / t.defaultDurationMs : 1;
        const at = (ms: number) => resolvePhaseProgress(ms, duration, t);
        const { effectiveEnterMs: start, effectiveHoldMs: hold, effectiveExitMs: exit } = at(0);
        expect(start).toBeCloseTo(t.enterMs * factor);
        expect(exit).toBeCloseTo(t.exitMs * factor);
        expect(start + hold + exit).toBeCloseTo(duration);
        expect(at(start).enterProgress).toBe(1);
        expect(at(start + hold / 2).phase).toBe("hold");
        if (exit) expect(at(start + hold).phase).toBe("exit");
        expect(at(duration).exitProgress).toBe(1);
      }
    });

    for (const ratio of ratios) {
      it(`renders reproducible palette-only SVG at ${ratio}`, () => {
        for (const palette of palettes) {
          for (const duration of [spec.timing.minDurationMs, spec.timing.defaultDurationMs, spec.timing.maxDurationMs]) {
            const { effectiveEnterMs: start, effectiveHoldMs: hold, effectiveExitMs: exit } =
              resolvePhaseProgress(0, duration, spec.timing);
            const times = [0, 0.05 * duration, 0.3 * duration, 0.5 * duration, 0.7 * duration, 0.95 * duration,
              duration, start, start + hold, start / 2, start + hold / 4, start + hold * 0.75, duration - exit / 2]
              .sort((a, b) => a - b);
            const frame = (time: number) => render(effect, time, ratio, duration, defaultParams, palette);
            const forward = times.map(frame);
            expect(new Set(forward).size).toBeGreaterThan(2);
            for (const [i, time] of [...times.entries()].reverse()) {
              const svg = forward[i]!;
              expect(svg).toMatch(/^<svg .*<\/svg>$/s);
              expect(svg).toContain(`viewBox="${getViewport(ratio).viewBox}"`);
              expect(svg).toEqual(frame(time));
              expect(svg).not.toMatch(/NaN|Infinity|undefined/);
              for (const [, color] of svg.matchAll(/(?:fill|stroke)="([^"]+)"/g)) {
                expect(["none", ...Object.values(palette.tokens)]).toContain(color);
              }
            }
          }
        }
      });
    }

    it("moves during entrance and respects duration stretching", () => {
      const t = spec.timing;
      const at = t.enterMs / 2;
      const initial = render(effect, at / t.defaultDurationMs * t.defaultDurationMs, "1:1");
      expect(initial).not.toBe(render(effect, 0, "1:1"));
      const duration = t.maxDurationMs;
      const fraction = (t.enterMs / 2) / (t.stretchMode === "hold" ? duration : t.defaultDurationMs);
      expect(render(effect, fraction * duration, "1:1", duration)).toBe(initial);
    });

    it("never prints a forbidden return promise", () => {
      const svg = render(effect, spec.timing.defaultDurationMs * 0.6, "16:9");
      for (const phrase of FORBIDDEN_PROMISES) expect(svg).not.toContain(phrase);
    });
  });
}

verify(snowball);
verify(cashflow);
verify(allocation);
verify(inflation);
verify(dividend);
verify(ladder);
verify(riskReward);
verify(policyMatrix);
verify(taxSteps);
verify(cycleWave);
verify(feeDrag);
verify(breakeven);

verify(chapterDots);
verify(lowerThird);
verify(citation);
verify(mythFact);
verify(takeaway);
verify(countdown);
verify(quoteStrip);
verify(checklist);
verify(metricCounter);
verify(glossary);
verify(dateStamp);
verify(verdict);

describe("fx7 dividend guarantee split", () => {
  it("separates the guaranteed portion from the non-guaranteed demonstration", () => {
    const svg = render(dividend, dividend.spec.timing.defaultDurationMs * 0.8, "16:9");
    expect(svg).toContain("保证部分");
    expect(svg).toContain("非保证演示");
  });
});
