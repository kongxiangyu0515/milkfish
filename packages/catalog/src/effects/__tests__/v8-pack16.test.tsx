import React from "react";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { AspectRatio } from "@milkfish/schema";
import { REGISTRY, getEffectModule } from "../../index";

// Pack 16 is the macro-economy / business-history / geography / biography wave.
// Every preset lives in the fx11- namespace so it merges beside freight like fx9/fx10.
const PACK16 = [
  "fx11-macro-cycle-wave",
  "fx11-rate-scissors-spread",
  "fx11-fx-band-envelope",
  "fx11-global-capital-flow",
  "fx11-supply-chain-breakdown",
  "fx11-allocation-ring-matrix",
  "fx11-purchasing-power-bars",
  "fx11-history-river-timeline",
  "fx11-business-flywheel",
  "fx11-supply-demand-cross",
  "fx11-profile-name-card",
  "fx11-book-excerpt-page",
  "fx11-front-page-zoom",
  "fx11-earnings-line-scan",
  "fx11-debate-versus-card",
  "fx11-blackboard-proof",
  "fx11-classified-dossier",
  "fx11-authority-citation-bar",
  "fx11-geo-ripple-pin",
  "fx11-milestone-flag-card",
  "fx11-film-burn-cut",
  "fx11-news-page-turn",
  "fx11-grid-zoom-focus",
  "fx11-ink-wash-dissolve",
].sort();

const effects = REGISTRY.effects.filter(e => e.spec.id.startsWith("fx11-"));
const palette = REGISTRY.palettes[0]!;
const paints = new Set(["none", "transparent", ...Object.values(palette.tokens)]);
const CJK = /[\u3400-\u9fff]/;
const LATIN = /[A-Za-z]/;
const SRC = fileURLToPath(new URL("../../", import.meta.url));

const PROMISE_WORDS = [
  /保本保息/, /稳赚不赔/, /(?<!非)保证收益/, /保本/, /无风险/, /刚性兑付/,
  /(?<!non-)\bguaranteed\s+returns?\b/i, /(?:^|[^-\w])guaranteed-return/i, /\brisk-free\b/i,
];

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

function sourceOf(id: string) {
  const { spec } = getEffectModule(id)!;
  return readFileSync(join(SRC, "effects", spec.category, id, "Preview.tsx"), "utf8");
}

describe("pack 16 macro economy, history and biography effects", () => {
  it("registers the exact 24 fx11 presets and nothing else", () => {
    expect(effects.map(e => e.spec.id).sort()).toEqual(PACK16);
    expect(new Set(effects.map(e => e.spec.id)).size).toBe(24);
    expect(effects.filter(e => e.spec.category === "data-viz")).toHaveLength(10);
    expect(effects.filter(e => e.spec.category === "overlays")).toHaveLength(10);
    expect(effects.filter(e => e.spec.category === "transitions")).toHaveLength(4);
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
        expect(svg).not.toMatch(/NaN|Infinity|<script|<foreignObject|<image/);
        const declared = new Set([...svg.matchAll(/\sid="([^"]+)"/g)].map(match => match[1]!));
        for (const paint of paintsIn(svg)) {
          if (paint.startsWith("url(#")) {
            const ref = paint.slice(5, -1);
            expect(declared, spec.id + " " + paint).toContain(ref);
          } else {
            expect(paints, spec.id + " " + paint).toContain(paint);
          }
        }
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

  it("isolates every SVG id with useId instead of static ids", () => {
    for (const { spec } of effects) {
      const code = sourceOf(spec.id);
      expect(code, spec.id).toMatch(/resolvePhaseProgress\s*\(/);
      if (/\sid=\{/.test(code)) {
        expect(code, spec.id).toMatch(/useId\(\)/);
      }
    }
    // Two instances of the same preset must never share a gradient or clip id.
    for (const { spec } of effects) {
      const html = renderToStaticMarkup(<>
        {[0, .4].map(progress => {
          const { Preview } = getEffectModule(spec.id)!;
          return <Preview key={progress} palette={palette} aspectRatio="16:9" timeMs={progress * spec.timing.defaultDurationMs}
            durationMs={spec.timing.defaultDurationMs} timing={spec.timing} params={spec.defaultParams} />;
        })}
      </>);
      const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map(match => match[1]!);
      expect(ids.filter((id, index) => ids.indexOf(id) !== index), spec.id).toEqual([]);
    }
  });

  it("keeps Chinese copy Chinese and English copy English", () => {
    for (const { spec } of effects) {
      for (const english of [spec.name, spec.summary, spec.aiDescription]) {
        expect(english, spec.id).not.toMatch(CJK);
        expect(english.trim().length).toBeGreaterThan(0);
      }
      for (const chinese of [spec.nameZh, spec.summaryZh]) {
        expect(chinese, spec.id).toMatch(CJK);
        expect(chinese, spec.id).not.toMatch(LATIN);
      }
      for (const useCase of spec.useCases) {
        expect(useCase, spec.id).toMatch(CJK);
        expect(useCase, spec.id).not.toMatch(LATIN);
      }
      for (const tag of spec.tags) {
        expect(CJK.test(tag) && LATIN.test(tag), spec.id + " tag " + tag).toBe(false);
        expect(tag).toMatch(CJK.test(tag) ? /^\S+$/ : /^[a-z0-9-]+$/);
      }
      for (const field of spec.paramFields) {
        expect(field.label, spec.id).not.toMatch(CJK);
        expect(field.labelZh, spec.id).toMatch(CJK);
        expect(field.labelZh, spec.id).not.toMatch(LATIN);
        expect(field.description, spec.id).toMatch(CJK);
        expect(field.description, spec.id).not.toMatch(LATIN);
        for (const option of field.options ?? []) {
          expect(option.label, spec.id).not.toMatch(CJK);
          expect(option.labelZh ?? "", spec.id).not.toMatch(LATIN);
        }
      }
      for (const beat of spec.motionBeats) {
        expect(beat.description, spec.id).toMatch(CJK);
        expect(beat.description, spec.id).not.toMatch(LATIN);
      }
    }
  });

  it("keeps financial promise wording out of every fx11 file", () => {
    for (const { spec } of effects) {
      const files = [sourceOf(spec.id)];
      const dir = join(SRC, "effects", spec.category, spec.id);
      files.push(readFileSync(join(dir, "spec.json"), "utf8"), readFileSync(join(dir, "adapters.json"), "utf8"));
      for (const code of files) {
        for (const pattern of PROMISE_WORDS) expect(code, spec.id + " " + pattern).not.toMatch(pattern);
      }
      const json = JSON.stringify(spec.defaultParams);
      for (const pattern of PROMISE_WORDS) expect(json, spec.id).not.toMatch(pattern);
    }
  });

  it("draws the signature geometry of every preset family", () => {
    expect(frame("fx11-macro-cycle-wave", .5)).toContain("stroke-dashoffset");
    expect(frame("fx11-rate-scissors-spread", .5)).toContain("同一起点分叉");
    expect(frame("fx11-allocation-ring-matrix", .5)).toContain("stroke-dasharray");
    expect(frame("fx11-business-flywheel", .5).match(/<circle/g)!.length).toBeGreaterThan(8);
    expect(frame("fx11-history-river-timeline", .5)).toContain("<path");
    expect(frame("fx11-book-excerpt-page", .5)).toContain("clip-path=\"url(#");
    expect(frame("fx11-front-page-zoom", .5)).toContain("clip-path=\"url(#");
    expect(frame("fx11-blackboard-proof", .5).match(/<clipPath /g)!.length).toBe(4);
    expect(frame("fx11-geo-ripple-pin", .5)).toContain("clip-path=\"url(#");
    expect(frame("fx11-film-burn-cut", .5)).toContain("<radialGradient");
    expect(frame("fx11-news-page-turn", .5)).toContain("skewY");
    expect(frame("fx11-grid-zoom-focus", .5)).toContain("clip-path=\"url(#");
    expect(frame("fx11-ink-wash-dissolve", .5)).toContain("<radialGradient");
  });
});