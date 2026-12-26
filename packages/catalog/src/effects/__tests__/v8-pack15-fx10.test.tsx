import React from "react";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { AspectRatio } from "@milkfish/schema";
import { REGISTRY, getEffectModule } from "../../index";

// Pack 15 keeps a strict fx10- namespace so the social / e-commerce wave can merge
// alongside earlier packs without touching their ids.
const PACK15 = [
  "fx10-rednote-gallery-card",
  "fx10-moments-like-flow",
  "fx10-trending-hot-list",
  "fx10-spec-compare-card",
  "fx10-price-anchor-strike",
  "fx10-danmaku-waterfall",
  "fx10-voice-to-text-bubble",
  "fx10-map-checkin-route",
  "fx10-phone-top-notification",
  "fx10-shortvideo-pinned-comment",
  "fx10-goodlist-check-card",
  "fx10-store-rating-stars",
  "fx10-unboxing-feature-tags",
  "fx10-livestream-heat-badge",
  "fx10-radar-capability-hex",
  "fx10-rating-distribution-bars",
  "fx10-sales-growth-curve",
  "fx10-age-profile-columns",
  "fx10-value-quadrant-scatter",
  "fx10-retention-funnel-decay",
  "fx10-phone-swipe-up",
  "fx10-camera-shutter-flash",
  "fx10-magazine-curl-page",
  "fx10-blinds-louver-wipe",
].sort();

const SRC = fileURLToPath(new URL("../../", import.meta.url));
const effects = REGISTRY.effects.filter(e => e.spec.id.startsWith("fx10-"));
const palette = REGISTRY.palettes[0]!;
const paints = new Set(["none", "transparent", "currentColor", ...Object.values(palette.tokens)]);
const CJK = /[\u3400-\u9fff]/;
const LATIN = /[A-Za-z]/;
const PROMISES = [/保本保息/, /稳赚不赔/, /(?<!非)保证收益/, /保本/, /无风险/, /刚性兑付/,
  /(?<!non-)\bguaranteed\s+returns?\b/i, /(?:^|[^-\w])guaranteed-return/i, /\brisk-free\b/i];

function frame(id: string, progress: number, aspectRatio: AspectRatio = "16:9", durationMs?: number) {
  const module = getEffectModule(id);
  if (!module) throw new Error("Missing effect " + id);
  const spec = module.spec;
  const duration = durationMs ?? spec.timing.defaultDurationMs;
  return renderToStaticMarkup(<module.Preview palette={palette} aspectRatio={aspectRatio}
    timeMs={progress * duration} durationMs={duration} timing={spec.timing} params={module.defaultParams} />);
}

function paintsIn(svg: string) {
  return [...svg.matchAll(/(?:fill|stroke)="([^"]+)"/g)].map(match => match[1]!);
}

describe("pack 15 social / e-commerce / screen-recording effects", () => {
  it("registers the exact 24 fx10 presets and nothing else", () => {
    expect(effects.map(e => e.spec.id).sort()).toEqual(PACK15);
    expect(new Set(effects.map(e => e.spec.id)).size).toBe(24);
    const counts = effects.reduce<Record<string, number>>((acc, entry) => {
      acc[entry.spec.category] = (acc[entry.spec.category] ?? 0) + 1;
      return acc;
    }, {});
    expect(counts).toEqual({ overlays: 14, "data-viz": 6, transitions: 4 });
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
        expect(svg).not.toMatch(/NaN|Infinity|undefined|<script|<foreignObject|<image/);
        for (const paint of paintsIn(svg)) {
          expect(paints.has(paint) || /^url\(#fx10[a-zA-Z0-9_-]+\)$/.test(paint)).toBe(true);
        }
        // Every url(#id) reference must point at an id declared in the same markup.
        const declared = new Set([...svg.matchAll(/\sid="([^"]+)"/g)].map(match => match[1]!));
        for (const [, ref] of svg.matchAll(/url\(#([^)]+)\)/g)) expect(declared.has(ref!)).toBe(true);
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

  it.each(effects.map(e => e.spec.id))("%s wires strict params, defaults and four adapters", id => {
    const module = getEffectModule(id)!;
    const { spec, paramsSchema, defaultParams, adapters } = module;
    expect(paramsSchema.parse(spec.defaultParams)).toEqual(defaultParams);
    expect(Object.fromEntries(spec.paramFields.map(field => [field.key, field.defaultValue]))).toEqual(defaultParams);
    expect(Object.keys(defaultParams).sort()).toEqual(spec.paramFields.map(field => field.key).sort());
    expect(paramsSchema.safeParse({ ...defaultParams, unexpected: true }).success).toBe(false);
    for (const field of spec.paramFields) {
      expect(paramsSchema.safeParse({ ...defaultParams, [field.key]: undefined }).success).toBe(false);
    }
    expect(Object.keys(adapters).sort()).toEqual(["after-effects", "chatcut", "jianying", "remotion"]);
    for (const recipe of Object.values(adapters)) {
      expect(recipe.tool).toBeTruthy();
      expect(recipe.steps.length).toBeGreaterThanOrEqual(4);
      expect(recipe.keyParameters.css_gsap).toBeTypeOf("string");
    }
  });

  it("keeps Chinese copy Chinese, English copy English and copy free of promise wording", () => {
    for (const { spec, adapters } of effects) {
      for (const english of [spec.name, spec.summary, spec.aiDescription]) {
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
      expect(spec.tags.filter(tag => tag.startsWith("scene-"))).toHaveLength(1);
      expect(spec.tags.filter(tag => tag.startsWith("role-")).length).toBeGreaterThanOrEqual(1);
      for (const field of spec.paramFields) {
        expect(field.label).not.toMatch(CJK);
        expect(field.labelZh).toMatch(CJK);
        expect(field.labelZh).not.toMatch(LATIN);
        expect(field.description).toMatch(CJK);
        for (const option of field.options ?? []) {
          expect(option.label).not.toMatch(CJK);
          expect(option.labelZh ?? "").toMatch(CJK);
        }
      }
      for (const beat of spec.motionBeats) {
        expect(beat.description).toMatch(CJK);
        expect(beat.description).not.toMatch(LATIN);
      }
      const serialized = JSON.stringify([spec, adapters, spec.defaultParams]);
      for (const pattern of PROMISES) expect(serialized).not.toMatch(pattern);
    }
  });

  it("isolates every SVG id per instance and never hardcodes ids", () => {
    const html = renderToStaticMarkup(
      <>
        {effects.flatMap(({ spec }) => [0, .3, .7, 1].map(frame => (
          <PreviewFrame key={spec.id + "-" + frame} id={spec.id} progress={frame} />
        )))}
      </>,
    );
    const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map(match => match[1]!);
    expect(ids.length).toBeGreaterThan(0);
    expect(ids.filter((id, index) => ids.indexOf(id) !== index)).toEqual([]);
    for (const id of ids) expect(id).toMatch(/^fx10/);
    for (const { spec } of effects) {
      const code = readFileSync(join(SRC, "effects", spec.category, spec.id, "Preview.tsx"), "utf8");
      if (/\bid="/.test(code) || /url\(#/.test(code)) {
        expect(code).toContain("useId");
        expect(code).not.toMatch(/\bid="[^{]/);
        expect(code).not.toMatch(/url\(#[A-Za-z0-9_-]+\)/);
      }
    }
  });

  it("draws the signature geometry of the wave", () => {
    expect(frame("fx10-danmaku-waterfall", .5)).toMatch(/<rect[^>]*rx=/);
    expect(frame("fx10-radar-capability-hex", .6).match(/<polygon/g)!.length).toBeGreaterThan(2);
    expect(frame("fx10-price-anchor-strike", .6)).toContain("原价");
    expect(frame("fx10-store-rating-stars", .6).match(/<path/g)!.length).toBeGreaterThan(8);
    expect(frame("fx10-retention-funnel-decay", .6).match(/L[\d.]+ [\d.]+/g)!.length).toBeGreaterThan(8);
    const shutter = frame("fx10-camera-shutter-flash", .5);
    expect(shutter.match(/<path/g)!.length).toBeGreaterThan(4);
    expect(shutter).not.toBe(frame("fx10-camera-shutter-flash", .3));
    expect(frame("fx10-phone-swipe-up", .82)).not.toBe(frame("fx10-phone-swipe-up", .2));
    const blinds = frame("fx10-blinds-louver-wipe", .5);
    expect(blinds).toContain("SCENE B");
    expect(blinds.match(/<use /g)!.length).toBeGreaterThan(3);
  });

  it("mirrors every preset into the pure-English dictionary", () => {
    const dictionary = readFileSync(fileURLToPath(new URL("../../../../../apps/web/src/lib/catalog-assets-en.ts", import.meta.url)), "utf8");
    for (const { spec } of effects) {
      expect(dictionary).toContain(`"effects:${spec.id}": {`);
      expect(dictionary).toContain(`name: "${spec.name}"`);
    }
    expect(dictionary).not.toMatch(/[，。、；：（）【】《》]/);
  });
});

function PreviewFrame({ id, progress }: { id: string; progress: number }) {
  const module = getEffectModule(id)!;
  const { timing } = module.spec;
  return <module.Preview palette={palette} aspectRatio="16:9" timeMs={progress * timing.defaultDurationMs}
    durationMs={timing.defaultDurationMs} timing={timing} params={module.defaultParams} />;
}