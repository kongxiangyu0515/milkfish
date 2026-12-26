import React from "react";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { AspectRatio } from "@milkfish/schema";
import { resolvePhaseProgress } from "@milkfish/schema";
import { REGISTRY, getEffectModule } from "../../index";
import { ASSET_EN } from "../../../../../apps/web/src/lib/catalog-assets-en";

// Pack 23 keeps a strict fx13- namespace for the cinematic title / kinetic typography / whip transition wave.
const PACK23 = {
  "fx13-minimal-ring-progress": "data-viz",
  "fx13-goal-thermometer": "data-viz",
  "fx13-dual-metric-balance": "data-viz",
  "fx13-live-pulse-line": "data-viz",
  "fx13-cinemascope-title-bar": "overlays",
  "fx13-elastic-tracking-headline": "overlays",
  "fx13-offset-dual-line-title": "overlays",
  "fx13-glitch-split-title": "overlays",
  "fx13-neon-tube-flicker-title": "overlays",
  "fx13-seal-slam-subtitle": "overlays",
  "fx13-highlighter-streak": "overlays",
  "fx13-keyword-carousel-flip": "overlays",
  "fx13-chapter-numeral-poster": "overlays",
  "fx13-countdown-pulse-opener": "overlays",
  "fx13-bottom-ticker-marquee": "overlays",
  "fx13-corner-watermark-plate": "overlays",
  "fx13-breathing-quote-frame": "overlays",
  "fx13-subscribe-cta-card": "overlays",
  "fx13-direction-blur-whip": "transitions",
  "fx13-filmstrip-vertical-roll": "transitions",
  "fx13-diamond-radial-mask": "transitions",
  "fx13-curtain-double-open": "transitions",
  "fx13-pixel-grid-dissolve": "transitions",
  "fx13-spotlight-iris-close": "transitions",
} as const;

const PACK_IDS = Object.keys(PACK23).sort();
const effects = REGISTRY.effects.filter(e => e.spec.id.startsWith("fx13-"));
const palette = REGISTRY.palettes[0]!;
const allowedPaints = new Set<string>(["none", "transparent", "currentColor", ...Object.values(palette.tokens)]);
const CJK = /[\u3400-\u9fff]/;
const LATIN = /[A-Za-z]/;
const FULLWIDTH = /[\u3000-\u303f\uff00-\uffef]/;
const SRC = fileURLToPath(new URL("../../", import.meta.url));

// Copy-paste compliance red lines from AGENTS.md, locked locally for this pack too.
const BANNED = [
  /保本保息/, /稳赚不赔/, /(?<!非)保证收益/, /保本/, /无风险/, /刚性兑付/,
  /(?<!non-)\bguaranteed\s+returns?\b/i, /(?:^|[^-\w])guaranteed-return/i, /\brisk-free\b/i,
];

function frame(id: string, progress: number, aspectRatio: AspectRatio = "16:9", durationMs?: number) {
  const module = getEffectModule(id);
  if (!module) throw new Error("Missing effect " + id);
  const spec = module.spec;
  const total = durationMs ?? spec.timing.defaultDurationMs;
  return renderToStaticMarkup(<module.Preview palette={palette} aspectRatio={aspectRatio}
    timeMs={progress * total} durationMs={total} timing={spec.timing} params={module.defaultParams} />);
}

function paintsIn(svg: string) {
  return [...svg.matchAll(/(?:fill|stroke|stop-color)="([^"]+)"/g)].map(match => match[1]!);
}

describe("pack 23 cinematic kinetic titles and whip transitions (fx13-*)", () => {
  it("registers the exact 24 fx13 presets across the three requested categories", () => {
    expect(effects.map(e => e.spec.id).sort()).toEqual(PACK_IDS);
    expect(REGISTRY.effects.filter(e => e.spec.id.startsWith("fx13-")).length).toBe(24);
    for (const { spec } of effects) expect(spec.category).toBe(PACK23[spec.id as keyof typeof PACK23]);
    const count = (category: string) => effects.filter(e => e.spec.category === category).length;
    expect(count("overlays")).toBe(14);
    expect(count("data-viz")).toBe(4);
    expect(count("transitions")).toBe(6);
  });

  it.each(PACK_IDS)("%s ships the full five-file kit", id => {
    const dir = join(SRC, "effects", PACK23[id as keyof typeof PACK23], id);
    for (const file of ["spec.json", "schema.ts", "Preview.tsx", "adapters.json", "index.ts"]) {
      expect(existsSync(join(dir, file)), `${id}/${file}`).toBe(true);
    }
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
        for (const paint of paintsIn(svg)) {
          // Gradient, filter, clip and mask references must point at an instance-scoped id.
          if (paint.startsWith("url(#")) expect(paint).toMatch(/^url\(#[A-Za-z][\w-]*\)$/);
          else expect(allowedPaints, spec.id + " paint " + paint).toContain(paint);
        }
      }
    }
  });

  it.each(PACK_IDS)("%s replays identical frames on reverse scrubs and clamps negative time", id => {
    const times = [0, .08, .32, .5, .68, .92, 1];
    const forward = times.map(t => frame(id, t));
    expect(times.slice().reverse().map(t => frame(id, t))).toEqual(forward.slice().reverse());
    expect(new Set(forward).size).toBeGreaterThan(2);
    expect(frame(id, -3)).toBe(frame(id, 0));
  });

  it.each(PACK_IDS)("%s keeps a three-stage timing model in sync", id => {
    const { timing } = getEffectModule(id)!.spec;
    expect(timing.enterMs + timing.holdMs + timing.exitMs).toBe(timing.defaultDurationMs);
    expect(timing.minDurationMs).toBeLessThanOrEqual(timing.defaultDurationMs);
    expect(timing.defaultDurationMs).toBeLessThanOrEqual(timing.maxDurationMs);
    expect(["hold", "scale", "loop"]).toContain(timing.stretchMode);
    expect(timing.fps).toBeGreaterThan(0);
  });

  it.each(PACK_IDS)("%s honours its stretch mode when the clip is extended", id => {
    const { timing } = getEffectModule(id)!.spec;
    const t = timing.enterMs / 2;
    const initial = frame(id, t / timing.defaultDurationMs, "1:1");
    const duration = timing.maxDurationMs;
    if (timing.stretchMode === "scale") {
      // Proportional stretching rescales the entrance; the phase ratio must stay identical.
      const short = resolvePhaseProgress(t, timing.defaultDurationMs, timing);
      const long = resolvePhaseProgress(t * duration / timing.defaultDurationMs, duration, timing);
      expect(long.enterProgress).toBeCloseTo(short.enterProgress, 6);
      expect(long.effectiveEnterMs / duration).toBeCloseTo(short.effectiveEnterMs / timing.defaultDurationMs, 6);
    } else {
      // hold and loop keep the fixed entrance, so half the entrance renders the same frame.
      expect(frame(id, t / duration, "1:1", duration)).toBe(initial);
    }
  });

  it("keeps Chinese copy Chinese and English copy English", () => {
    for (const { spec } of effects) {
      for (const english of [spec.name, spec.summary]) {
        expect(english, spec.id).not.toMatch(CJK);
        expect(english.trim().length, spec.id).toBeGreaterThan(0);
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
        expect(tag).toMatch(CJK.test(tag) ? /\S/ : /^[a-z0-9-]+$/);
      }
      // Exactly one scene-* taxonomy grouping per effect so the registry group check stays green.
      expect(spec.tags.filter(t => t.startsWith("scene-")).length, spec.id).toBe(1);
      for (const field of spec.paramFields) {
        expect(field.label, spec.id).not.toMatch(CJK);
        expect(field.labelZh, spec.id).toMatch(CJK);
        expect(field.labelZh, spec.id).not.toMatch(LATIN);
        expect(field.description, spec.id).toMatch(CJK);
        expect(field.description, spec.id).not.toMatch(LATIN);
        if (field.type === "string") {
          expect(typeof field.defaultValue).toBe("string");
          expect(field.defaultValue as string, spec.id + "." + field.key).not.toMatch(LATIN);
        }
        if (field.type === "string-list") {
          for (const line of field.defaultValue as string[]) expect(line, spec.id + "." + field.key).not.toMatch(LATIN);
        }
        if (field.type === "enum") {
          for (const option of field.options ?? []) {
            expect(option.label).not.toMatch(CJK);
            if (option.labelZh) {
              expect(option.labelZh).toMatch(CJK);
              expect(option.labelZh).not.toMatch(LATIN);
            }
          }
        }
      }
      for (const beat of spec.motionBeats) {
        expect(beat.description, spec.id).toMatch(CJK);
        expect(beat.description, spec.id).not.toMatch(LATIN);
      }
      expect(spec.aiDescription, spec.id).not.toMatch(CJK);
    }
  });

  it("mirrors all 24 presets as pure English catalog-assets-en entries", () => {
    for (const id of PACK_IDS) {
      const module = getEffectModule(id)!;
      const key = "effects:" + id;
      const entry = ASSET_EN[key];
      expect(entry, key).toBeTruthy();
      expect(entry!.name, key).toBe(module.spec.name);
      expect(entry!.description, key).toBe(module.spec.summary);
      expect(entry!.name.trim().length, key).toBeGreaterThan(0);
      expect(entry!.description.trim().length, key).toBeGreaterThan(8);
      expect(entry!.name, key).not.toMatch(CJK);
      expect(entry!.description, key).not.toMatch(CJK);
      expect(entry!.name, key).not.toMatch(FULLWIDTH);
      expect(entry!.description, key).not.toMatch(FULLWIDTH);
    }
  });

  it("keeps all fx13 copy free of financial promise wording", () => {
    const files = effects.flatMap(({ spec }) => {
      const dir = join(SRC, "effects", spec.category, spec.id);
      return [join(dir, "spec.json"), join(dir, "adapters.json")];
    });
    files.push(fileURLToPath(new URL("../../../../../apps/web/src/lib/catalog-assets-en.ts", import.meta.url)));
    for (const file of files) {
      const code = readFileSync(file, "utf8");
      for (const pattern of BANNED) expect(pattern.test(code), file + " -> " + pattern).toBe(false);
    }
  });

  it("isolates every SVG def id per instance across a four-frame contact sheet", () => {
    const frames = [0, .3, .7, 1];
    const html = renderToStaticMarkup(
      <>
        {effects.flatMap(({ spec }) => {
          const { Preview } = getEffectModule(spec.id)!;
          return frames.map((progress, index) => (
            <Preview key={spec.id + "-" + index} timeMs={progress * spec.timing.defaultDurationMs}
              durationMs={spec.timing.defaultDurationMs} aspectRatio="16:9" params={spec.defaultParams}
              timing={spec.timing} palette={palette} />
          ));
        })}
      </>,
    );
    const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map(match => match[1]!);
    expect(ids.length).toBeGreaterThan(0);
    expect(ids.filter((id, index) => ids.indexOf(id) !== index)).toEqual([]);
    // Every id must carry the cleaned useId suffix; no static literal ids survive.
    for (const id of ids) expect(id).toMatch(/^[a-z0-9-]+$/i);
    // Sources that declare defs must call useId and must not hardcode an id literal.
    const defTag = /<(?:clipPath|mask|linearGradient|radialGradient|filter|pattern)\b/;
    const defEffects = PACK_IDS.filter(id => {
      const module = getEffectModule(id)!;
      return defTag.test(readFileSync(join(SRC, "effects", module.spec.category, id, "Preview.tsx"), "utf8"));
    });
    expect(defEffects.length).toBeGreaterThanOrEqual(10);
    for (const id of PACK_IDS) {
      const module = getEffectModule(id)!;
      const code = readFileSync(join(SRC, "effects", module.spec.category, id, "Preview.tsx"), "utf8");
      if (defTag.test(code)) expect(code, id).toMatch(/useId\s*\(/);
      expect(code, id).not.toMatch(/\bid\s*=\s*["'`](?!\$)/);
      expect(code, id).toMatch(/resolvePhaseProgress\s*\(/);
      expect(code, id).not.toMatch(/#[\da-f]{3,8}\b|\b(?:rgba?|hsla?)\s*\(/i);
      expect(code, id).not.toMatch(/Math\.random|Date\.now|requestAnimationFrame|setInterval|setTimeout|@keyframes/);
    }
  });

  it("draws the signature geometry of every fx13 preset", () => {
    // Overlays
    expect(frame("fx13-cinemascope-title-bar", .5)).toContain("cinema-glow-");
    expect(frame("fx13-cinemascope-title-bar", .08)).not.toBe(frame("fx13-cinemascope-title-bar", .5));
    expect(frame("fx13-glitch-split-title", .5).match(/glitch-clip-/g)!.length).toBeGreaterThan(10);
    expect(frame("fx13-neon-tube-flicker-title", .5)).toContain("feGaussianBlur");
    expect(frame("fx13-neon-tube-flicker-title", .5)).toContain("filter=\"url(#neon-glow-");
    expect(frame("fx13-chapter-numeral-poster", .5)).toContain(">03<");
    expect(frame("fx13-chapter-numeral-poster", .5)).toContain("chapter-fill-");
    expect(frame("fx13-keyword-carousel-flip", .5)).toContain("kw-window-");
    expect(frame("fx13-bottom-ticker-marquee", .5)).toContain("ticker-window-");
    expect(frame("fx13-bottom-ticker-marquee", .5)).not.toBe(frame("fx13-bottom-ticker-marquee", .55));
    expect(frame("fx13-seal-slam-subtitle", .5)).toContain("已核实");
    expect(frame("fx13-countdown-pulse-opener", .5)).toMatch(/[1-5]<\/text>/);
    expect(frame("fx13-offset-dual-line-title", .5)).toContain("先说结论");
    expect(frame("fx13-elastic-tracking-headline", .5).match(/<text/g)!.length).toBeGreaterThanOrEqual(7);
    expect(frame("fx13-highlighter-streak", .5)).toContain("skewX(-7)");
    expect(frame("fx13-corner-watermark-plate", .7)).toContain("林间电台");
    expect(frame("fx13-breathing-quote-frame", .5)).not.toBe(frame("fx13-breathing-quote-frame", .62));
    expect(frame("fx13-subscribe-cta-card", .7)).toContain("点击关注");
    // Data-viz
    expect(frame("fx13-minimal-ring-progress", .5)).toContain("pathLength=\"1000\"");
    expect(frame("fx13-minimal-ring-progress", .5)).toContain("stroke-dasharray");
    expect(frame("fx13-goal-thermometer", .6)).toContain("目标");
    expect(frame("fx13-dual-metric-balance", .6)).toMatch(/rotate\(-?[\d.]+ /);
    expect(frame("fx13-dual-metric-balance", .6)).toContain("本地部署");
    expect(frame("fx13-live-pulse-line", .5)).toContain("pulse-reveal-");
    expect(frame("fx13-live-pulse-line", .5).match(/<path d="M/g)!.length).toBeGreaterThanOrEqual(2);
    // Transitions
    expect(frame("fx13-direction-blur-whip", .2)).toContain("whip-blur-");
    expect(frame("fx13-curtain-double-open", .2)).not.toContain("后一镜");
    expect(frame("fx13-curtain-double-open", .95)).toContain("后一镜");
    expect(frame("fx13-filmstrip-vertical-roll", .5)).toContain("film-frame-a-");
    expect(frame("fx13-filmstrip-vertical-roll", .5)).toContain("film-frame-b-");
    const diamonds = frame("fx13-diamond-radial-mask", .5);
    expect(diamonds).toContain("diamond-mask-");
    expect((diamonds.slice(diamonds.indexOf("<clipPath"), diamonds.indexOf("</clipPath>")).match(/<path/g) ?? []).length)
      .toBeGreaterThanOrEqual(15);
    expect(frame("fx13-pixel-grid-dissolve", .5)).toContain("pixel-mask-");
    expect(frame("fx13-pixel-grid-dissolve", .95)).toContain("后一镜");
    expect(frame("fx13-spotlight-iris-close", .3)).toContain("clip-path=\"circle(");
    expect(frame("fx13-spotlight-iris-close", .3)).toContain("iris-vignette-");
    expect(frame("fx13-spotlight-iris-close", .95)).toContain("后一镜");
  });
});