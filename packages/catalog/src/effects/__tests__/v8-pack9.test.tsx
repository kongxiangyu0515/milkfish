import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { AspectRatio } from "@milkfish/schema";
import { REGISTRY, getEffectModule } from "../../index";

// Pack 9 keeps a strict fx9- namespace so the earlier waves can merge without conflicts.
const PACK9 = [
  "fx9-spec-sheet-table",
  "fx9-benchmark-bar-race",
  "fx9-code-diff-highlight",
  "fx9-terminal-command-line",
  "fx9-architecture-layer-stack",
  "fx9-api-request-flow",
  "fx9-feature-matrix-check",
  "fx9-version-changelog-card",
  "fx9-device-callout-pin",
  "fx9-latency-speedometer",
  "fx9-pricing-tier-cards",
  "fx9-workflow-pipeline-nodes",
  "fx9-analogy-bridge-card",
  "fx9-venn-overlap-diagram",
  "fx9-iceberg-surface-deep",
  "fx9-feedback-loop-ring",
  "fx9-timeline-era-scroll",
  "fx9-ranking-podium-top3",
  "fx9-pro-con-verdict-split",
  "fx9-quote-tweet-card",
  "fx9-split-wipe-vertical",
  "fx9-iris-circle-reveal",
  "fx9-grid-tile-mosaic",
  "fx9-ribbon-banner-sweep",
].sort();

const effects = REGISTRY.effects.filter(e => e.spec.id.startsWith("fx9-"));
const palette = REGISTRY.palettes[0]!;
const paints = new Set(["none", "transparent", ...Object.values(palette.tokens)]);
const CJK = /[\u3400-\u9fff]/;
const LATIN = /[A-Za-z]/;

function frame(id: string, progress: number, aspectRatio: AspectRatio = "16:9") {
  const module = getEffectModule(id);
  if (!module) throw new Error("Missing effect " + id);
  const spec = module.spec;
  const durationMs = spec.timing.defaultDurationMs;
  return renderToStaticMarkup(<module.Preview palette={palette} aspectRatio={aspectRatio}
    timeMs={progress * durationMs} durationMs={durationMs} timing={spec.timing} params={module.defaultParams} />);
}

function paintsIn(svg: string) {
  return [...svg.matchAll(/(?:fill|stroke)="([^"]+)"/g)].map(match => match[1]!);
}

describe("pack 9 tech explainer effects", () => {
  it("registers the exact 24 fx9 presets and nothing else", () => {
    expect(effects.map(e => e.spec.id).sort()).toEqual(PACK9);
    expect(new Set(effects.map(e => e.spec.id)).size).toBe(24);
  });

  it.each(effects.map(e => e.spec))("$id renders deterministic token-only frames on every aspect", spec => {
    const module = getEffectModule(spec.id)!;
    for (const aspectRatio of spec.supportedAspectRatios) {
      const durationMs = spec.timing.defaultDurationMs;
      for (const progress of [0, .3, .5, .7, 1]) {
        const render = () => renderToStaticMarkup(<module.Preview palette={palette} aspectRatio={aspectRatio}
          timeMs={progress * durationMs} durationMs={durationMs} timing={spec.timing} params={module.defaultParams} />);
        const svg = render();
        expect(svg.startsWith("<svg")).toBe(true);
        expect(svg).toBe(render());
        expect(svg).not.toMatch(/NaN|Infinity|<script|<foreignObject|<image|url\(#/);
        for (const paint of paintsIn(svg)) expect(paints).toContain(paint);
      }
    }
  });

  it.each(effects.map(e => e.spec.id))("%s replays identical frames on reverse scrubs", id => {
    const times = [0, .08, .32, .5, .68, .92, 1];
    const forward = times.map(t => frame(id, t));
    expect(times.slice().reverse().map(t => frame(id, t))).toEqual(forward.slice().reverse());
    expect(new Set(forward).size).toBeGreaterThan(2);
    expect(frame(id, -3)).toBe(frame(id, 0));
  });

  it.each(effects.map(e => e.spec.id))("%s keeps a three-stage timing model in sync", id => {
    const { timing } = getEffectModule(id)!.spec;
    expect(timing.enterMs + timing.holdMs + timing.exitMs).toBe(timing.defaultDurationMs);
    expect(timing.minDurationMs).toBeLessThanOrEqual(timing.defaultDurationMs);
    expect(timing.defaultDurationMs).toBeLessThanOrEqual(timing.maxDurationMs);
    expect(["hold", "scale", "loop"]).toContain(timing.stretchMode);
    expect(timing.fps).toBeGreaterThan(0);
  });

  it("keeps Chinese copy Chinese and English copy English", () => {
    for (const { spec } of effects) {
      for (const english of [spec.name, spec.summary]) {
        expect(english).not.toMatch(CJK);
        expect(english.trim().length).toBeGreaterThan(0);
      }
      for (const chinese of [spec.nameZh, spec.summaryZh]) {
        expect(chinese).toMatch(CJK);
        expect(chinese).not.toMatch(LATIN);
      }
      for (const useCase of spec.useCases) {
        expect(useCase).toMatch(CJK);
        expect(useCase).not.toMatch(LATIN);
      }
      for (const tag of spec.tags) {
        expect(CJK.test(tag) && LATIN.test(tag)).toBe(false);
        expect(tag).toMatch(CJK.test(tag) ? /\S/ : /^[a-z0-9-]+$/);
      }
      for (const field of spec.paramFields) {
        expect(field.label).not.toMatch(CJK);
        expect(field.labelZh).toMatch(CJK);
        expect(field.labelZh).not.toMatch(LATIN);
      }
      for (const beat of spec.motionBeats) {
        expect(beat.description).toMatch(CJK);
        expect(beat.description).not.toMatch(LATIN);
      }
    }
  });

  it("draws the signature geometry of the wave", () => {
    expect(frame("fx9-iris-circle-reveal", .5)).toContain("clip-path=\"circle(");
    expect(frame("fx9-iris-circle-reveal", .1)).toMatch(/clip-path="circle\([1-9]\d*\.?\d*px/);
    expect(frame("fx9-latency-speedometer", .5)).toContain('pathLength="1000"');
    expect(frame("fx9-feedback-loop-ring", .5)).toContain('pathLength="1000"');
    expect(frame("fx9-venn-overlap-diagram", .5)).toContain("A");
    expect(frame("fx9-grid-tile-mosaic", .5).match(/scale\(1 /g)!.length).toBeGreaterThan(6);
    expect(frame("fx9-ribbon-banner-sweep", .5).match(/<rect/g)!.length).toBeGreaterThan(8);
  });
});