import React from "react";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  EffectRegistryEntrySchema,
  PaletteSpecSchema,
  resolvePhaseProgress,
  type AspectRatio,
} from "@milkfish/schema";
import { getViewport } from "../../core";
import neutral from "../../palettes/wireframe-neutral.json";
import dark from "../../palettes/tech-obsidian.json";
import { REGISTRY, getEffectModule } from "../../index";

const V8_IDS = [
  "alert-stamp-slam", "badge-count-bump", "browser-address-load", "chat-bubble-burst",
  "cursor-drag-click", "danmaku-dash", "ios-banner-alert", "macos-frosted-popover",
  "metro-line-progress", "page-flip-chapter", "phone-notification-card", "question-mark-bounce",
  "search-box-typing", "segment-chapter-nav", "sticky-note-peel", "thermal-receipt-print",
  "toggle-switch-flip", "verified-stamp", "viewpoint-label-duel", "blur-whip-transition",
  "pip-zoom-transition", "shutter-blade-cut", "stack-push-transition", "vinyl-chapter-cut",
] as const;

const palettes = [PaletteSpecSchema.parse(neutral), PaletteSpecSchema.parse(dark)];
const CJK = /[\u3400-\u9fff]/;
const LATIN = /[A-Za-z]/;
const RATIOS = ["16:9", "9:16", "1:1"] as const;
const TOOLS = ["after-effects", "chatcut", "jianying", "remotion"];

function entry(id: string) {
  const found = REGISTRY.effects.find(item => item.spec.id === id);
  if (!found) throw new Error("Missing V8 effect " + id);
  return found;
}
function moduleFor(id: string) {
  const mod = getEffectModule(id);
  if (!mod) throw new Error("Missing V8 module " + id);
  return mod;
}
function frame(id: string, timeMs: number, ratio: AspectRatio = "16:9", durationMs?: number,
  patch: Record<string, unknown> = {}, paletteIndex = 0) {
  const { spec } = entry(id);
  const mod = moduleFor(id);
  const Preview = mod.Preview;
  const duration = durationMs ?? spec.timing.defaultDurationMs;
  return renderToStaticMarkup(<Preview timeMs={timeMs} durationMs={duration} timing={spec.timing}
    aspectRatio={ratio} palette={palettes[paletteIndex]!}
    params={{ ...mod.defaultParams, ...patch }} />);
}
const zhOnly = (value: string) => { expect(value).toMatch(CJK); expect(value).not.toMatch(LATIN); };
const enOnly = (value: string) => { expect(value).not.toMatch(CJK); expect(value).toMatch(LATIN); };

describe("V8 UI interaction, sticker and chapter transition pack", () => {
  it("registers 24 unique new presets across overlays and transitions", () => {
    expect(new Set(V8_IDS).size).toBe(24);
    for (const id of V8_IDS) {
      const { spec, sourcePath } = entry(id);
      expect(sourcePath).toBe(`packages/catalog/src/effects/${spec.category}/${id}`);
      expect(["overlays", "transitions"]).toContain(spec.category);
    }
    const overlays = V8_IDS.filter(id => entry(id).spec.category === "overlays");
    const transitions = V8_IDS.filter(id => entry(id).spec.category === "transitions");
    expect(overlays.length).toBeGreaterThanOrEqual(16);
    expect(transitions.length).toBeGreaterThanOrEqual(5);
  });

  for (const id of V8_IDS) {
    describe(id, () => {
      const { spec, adapters, sourcePath } = entry(id);
      const mod = moduleFor(id);

      it("keeps bilingual metadata pure and free of financial promises", () => {
        zhOnly(spec.nameZh);
        zhOnly(spec.summaryZh);
        enOnly(spec.name);
        enOnly(spec.summary);
        for (const useCase of spec.useCases) zhOnly(useCase);
        for (const beat of spec.motionBeats) zhOnly(beat.description);
        for (const field of spec.paramFields) {
          enOnly(field.label);
          zhOnly(field.labelZh);
          enOnly(field.description);
          for (const option of field.options ?? []) {
            enOnly(option.label);
            if (option.labelZh) zhOnly(option.labelZh);
          }
        }
        for (const tag of spec.tags) {
          expect(tag.trim().length).toBeGreaterThan(0);
          expect(CJK.test(tag) && LATIN.test(tag)).toBe(false);
        }
        const copy = JSON.stringify({ spec, adapters });
        expect(copy).not.toMatch(/\u4fdd\u8bc1\u6536\u76ca|\u7a33\u8d5a|\u4fdd\u672c|\u65e0\u98ce\u9669|guaranteed returns?|risk-free/i);
      });

      it("matches the schema, timing math, defaults and adapter contract", () => {
        EffectRegistryEntrySchema.parse({ spec, adapters, sourcePath });
        expect(mod.spec).toEqual(spec);
        expect(mod.adapters).toEqual(adapters);
        const t = spec.timing;
        expect(t.enterMs + t.holdMs + t.exitMs).toBe(t.defaultDurationMs);
        expect(t.minDurationMs).toBeLessThanOrEqual(t.defaultDurationMs);
        expect(t.maxDurationMs).toBeGreaterThanOrEqual(t.defaultDurationMs);
        expect(["hold", "scale"]).toContain(t.stretchMode);
        expect(spec.motionBeats.map(beat => beat.phase)).toEqual(["enter", "hold", "exit"]);
        const expectedAt = [0, +(t.enterMs / t.defaultDurationMs * 100).toFixed(2),
          +((t.enterMs + t.holdMs) / t.defaultDurationMs * 100).toFixed(2)];
        spec.motionBeats.forEach((beat, i) => expect(beat.atPercent).toBeCloseTo(expectedAt[i]!, 1));
        expect(spec.supportedAspectRatios).toEqual([...RATIOS]);
        expect(spec.supportedAspectRatios).toContain(spec.defaultAspectRatio);

        expect(Object.keys(adapters).sort()).toEqual(TOOLS);
        for (const tool of TOOLS) {
          const recipe = adapters[tool as keyof typeof adapters];
          expect(recipe.tool).toBe(tool);
          expect(recipe.summary).toBe(spec.summary);
          expect(recipe.steps.length).toBeGreaterThanOrEqual(2);
          expect(recipe.keyParameters).toMatchObject({
            fps: t.fps, enterMs: t.enterMs, holdMs: t.holdMs, exitMs: t.exitMs,
          });
        }

        expect(mod.paramsSchema.parse(spec.defaultParams)).toEqual(mod.defaultParams);
        expect(Object.fromEntries(spec.paramFields.map(field => [field.key, field.defaultValue])))
          .toEqual(mod.defaultParams);
        expect(mod.paramsSchema.safeParse({ ...mod.defaultParams, unexpected: true }).success).toBe(false);
        for (const key of Object.keys(mod.defaultParams)) {
          expect(mod.paramsSchema.safeParse({ ...mod.defaultParams, [key]: undefined }).success).toBe(false);
        }
        for (const duration of [t.minDurationMs, t.defaultDurationMs, t.maxDurationMs]) {
          const factor = t.stretchMode === "scale" ? duration / t.defaultDurationMs : 1;
          const at = (ms: number) => resolvePhaseProgress(ms, duration, t);
          const { effectiveEnterMs: start, effectiveHoldMs: hold, effectiveExitMs: exit } = at(0);
          expect(start).toBeCloseTo(t.enterMs * factor);
          expect(exit).toBeCloseTo(t.exitMs * factor);
          expect(start + hold + exit).toBeCloseTo(duration);
          expect(at(start).enterProgress).toBe(1);
          expect(at(start + hold / 2).phase).toBe("hold");
          expect(at(duration).exitProgress).toBe(1);
        }
      });

      it("keeps preview source palette-driven, deterministic and lock-free", () => {
        const path = new URL(`../${spec.category}/${spec.id}/Preview.tsx`, import.meta.url);
        const source = readFileSync(path, "utf8");
        expect(source).not.toMatch(/#[\da-f]{3,8}\b|\b(?:rgba?|hsla?)\s*\(/i);
        expect(source).not.toMatch(/Math\.random|Date\.now|requestAnimationFrame|@keyframes|setInterval|setTimeout/);
        expect(source).toContain("resolvePhaseProgress");
        // Every preset must be safe to mount several times in one document.
        expect(source).not.toMatch(/<clipPath|<mask|\bid=/);
      });

      it.each(RATIOS)("renders reproducible palette-only SVG at %s across the full duration range", ratio => {
        const t = spec.timing;
        for (const paletteIndex of [0, 1]) {
          const palette = palettes[paletteIndex]!;
          for (const duration of [t.minDurationMs, t.defaultDurationMs, t.maxDurationMs]) {
            const { effectiveEnterMs: enter, effectiveHoldMs: hold, effectiveExitMs: exit } =
              resolvePhaseProgress(0, duration, t);
            const times = [...new Set([0, enter * 0.5, enter, enter + hold * 0.35,
              enter + hold * 0.65, enter + hold, enter + hold + exit * 0.5, duration]
              .map(value => Math.min(duration, Math.max(0, Math.round(value * 100) / 100))))]
              .sort((a, b) => a - b);
            const forward = times.map(time => frame(id, time, ratio, duration, {}, paletteIndex));
            expect(new Set(forward).size).toBeGreaterThan(2);
            for (const [i, time] of [...times.entries()].reverse()) {
              const svg = forward[i]!;
              expect(svg).toMatch(/^<svg [\s\S]*<\/svg>$/);
              expect(svg).toContain(`viewBox="${getViewport(ratio).viewBox}"`);
              expect(svg).not.toMatch(/NaN|Infinity|undefined|\u53c2\u6570\u65e0\u6548/);
              expect(frame(id, time, ratio, duration, {}, paletteIndex)).toBe(svg);
              for (const [, paint] of svg.matchAll(/(?:fill|stroke)="([^"]+)"/g)) {
                expect(["none", ...Object.values(palette.tokens)]).toContain(paint);
              }
            }
          }
        }
      });
    });
  }
});

describe("V8 preset behavior regressions", () => {
  it("chat bubbles alternate sides inside the frame and reject bad counts", () => {
    const width = frame("chat-bubble-burst", 1900, "16:9");
    // 16:9 stage: scaled short edge 1000, full width 1777.78, gap 8% capped at 220, bubble width 560.
    expect(width).toContain("translate(142.22222222222223 ");
    expect(width).toContain("translate(1635.5555555555557 ");
    expect(width).toContain("translate(-560 0)");
    expect(width).toContain('translate(0 0)');
    expect(width).toContain("l-16 0 l8 22");
    expect(width).toContain("l16 0 l-8 22");
    for (const message of [
      "\u8fd9\u4e2a\u52a8\u6548\u600e\u4e48\u505a\u7684\uff1f",
      "\u7528\u9884\u8bbe\u4e00\u952e\u5957\u7528\u5c31\u884c",
      "\u592a\u65b9\u4fbf\u4e86\u5427\uff01",
    ]) expect(width).toContain(message);
    const messages = ["\u4e00", "\u4e8c", "\u4e09", "\u56db"];
    const portrait = frame("chat-bubble-burst", 2900, "9:16", undefined, { messages });
    expect(portrait).toContain("translate(-560 0)");
    for (const message of messages) expect(portrait).toContain(message);
    const schema = moduleFor("chat-bubble-burst").paramsSchema;
    expect(schema.safeParse({ messages: ["\u4e00"] }).success).toBe(false);
    expect(schema.safeParse({ messages: Array(5).fill("\u4e00") }).success).toBe(false);
    expect(schema.safeParse({ messages: ["\u4e00", "\u4e8c".repeat(25)] }).success).toBe(false);
  });

  it("iOS banner retracts upward on exit and wraps long messages", () => {
    const { spec } = entry("ios-banner-alert");
    const t = spec.timing;
    const yOf = (time: number, patch: Record<string, unknown> = {}) => {
      const svg = frame("ios-banner-alert", time, "9:16", t.defaultDurationMs, patch);
      const match = svg.match(/<g transform="translate\(([-\d.]+) ([-\d.]+)\)" opacity="([\d.e-]+)">/);
      expect(match).not.toBeNull();
      return { x: Number(match![1]), y: Number(match![2]), opacity: Number(match![3]) };
    };
    const shown = yOf(t.enterMs + t.holdMs * 0.5);
    expect(shown.y).toBeCloseTo(16, 1);
    const leaving = yOf(t.defaultDurationMs - 120);
    const ending = yOf(t.defaultDurationMs - 1);
    expect(leaving.y).toBeLessThan(shown.y);
    expect(ending.y).toBeLessThan(0);
    expect(ending.opacity).toBeLessThan(0.15);
    const longMessage = "\u4f60\u6709\u4e00\u6761\u65b0\u7684\u6d88\u606f\u63d0\u9192\uff0c\u8bf7\u70b9\u51fb\u67e5\u770b\u5b8c\u6574\u5185\u5bb9\u5e76\u53ca\u65f6\u5904\u7406\u76f8\u5173\u4e8b\u9879\u3002";
    const wrapped = frame("ios-banner-alert", t.enterMs + 900, "9:16", undefined, { app: "\u7cfb\u7edf\u6d88\u606f\u901a\u77e5\u4e2d\u5fc3", message: longMessage });
    expect(wrapped.match(/<tspan /g)?.length).toBeGreaterThanOrEqual(2);
    const schema = moduleFor("ios-banner-alert").paramsSchema;
    expect(schema.safeParse({ app: "A", message: "\u4e00".repeat(36) }).success).toBe(true);
    expect(schema.safeParse({ app: "A", message: "\u4e00".repeat(37) }).success).toBe(false);
    expect(schema.safeParse({ app: "\u4e00".repeat(17), message: "\u4e00" }).success).toBe(false);
  });

  it("macOS popover springs up, wraps its body and retracts on exit", () => {
    const { spec } = entry("macos-frosted-popover");
    const t = spec.timing;
    const scaleOf = (time: number, patch: Record<string, unknown> = {}) => {
      const svg = frame("macos-frosted-popover", time, "9:16", t.defaultDurationMs, patch);
      const match = svg.match(/translate\(([\d.]+) ([-\d.]+)\) scale\(([\d.]+)\)/);
      expect(match).not.toBeNull();
      return Number(match![3]);
    };
    expect(scaleOf(0)).toBeCloseTo(0.6, 2);
    expect(scaleOf(t.enterMs + 10)).toBeCloseTo(1, 2);
    expect(scaleOf(t.defaultDurationMs - 1)).toBeLessThan(0.78);
    const body = "\u65b0\u7248\u672c\u5df2\u7ecf\u4e0b\u8f7d\u5b8c\u6210\uff0c\u91cd\u542f\u5e94\u7528\u540e\u5373\u53ef\u4f53\u9a8c\u5168\u65b0\u7684\u52a8\u6548\u9884\u8bbe\u80fd\u529b\u4e0e\u66f4\u6d41\u7545\u7684\u65f6\u95f4\u8f74\u9884\u89c8\u3002";
    const wrapped = frame("macos-frosted-popover", t.enterMs + 900, "9:16", undefined,
      { title: "\u53d1\u73b0\u65b0\u7684\u7248\u672c\u53ef\u4ee5\u7acb\u5373\u66f4\u65b0", body });
    expect(wrapped.match(/<tspan /g)?.length).toBeGreaterThanOrEqual(2);
    const schema = moduleFor("macos-frosted-popover").paramsSchema;
    expect(schema.safeParse({ title: "\u4e00".repeat(16), body: "\u4e8c".repeat(48) }).success).toBe(true);
    expect(schema.safeParse({ title: "\u4e00".repeat(17), body: "\u4e8c" }).success).toBe(false);
    expect(schema.safeParse({ title: "\u4e00", body: "\u4e8c".repeat(49) }).success).toBe(false);
  });

  it("PiP transition starts and ends full-frame and holds a rounded card at the cut", () => {
    const t = entry("pip-zoom-transition").spec.timing;
    const transformOf = (svg: string) => {
      const match = svg.match(/<g transform="translate\(([-\d.]+) ([-\d.]+)\) scale\(([\d.]+)\) translate/);
      expect(match).not.toBeNull();
      return { x: Number(match![1]), y: Number(match![2]), scale: Number(match![3]) };
    };
    const start = transformOf(frame("pip-zoom-transition", 0, "16:9"));
    expect(start.x).toBeCloseTo(888.89, 1);
    expect(start.y).toBeCloseTo(500, 1);
    expect(start.scale).toBeCloseTo(1, 3);
    const cut = transformOf(frame("pip-zoom-transition", 430, "16:9"));
    expect(cut.x).toBeCloseTo(1285.33, 1);
    expect(cut.y).toBeCloseTo(702, 1);
    expect(cut.scale).toBeCloseTo(0.5, 3);
    const cutMarkup = frame("pip-zoom-transition", 430, "16:9");
    expect(cutMarkup).toContain('rx="64"');
    expect(cutMarkup).toContain("M0 0 H64 A64 64 0 0 0 0 64 Z");
    expect((cutMarkup.match(/M0 0 H64 A64 64 0 0 0 0 64 Z/g) ?? []).length).toBe(4);
    const end = transformOf(frame("pip-zoom-transition", t.defaultDurationMs, "16:9"));
    expect(end.x).toBeCloseTo(888.89, 1);
    expect(end.y).toBeCloseTo(500, 1);
    expect(end.scale).toBeCloseTo(1, 3);
    const topLeft = transformOf(frame("pip-zoom-transition", 430, "16:9", undefined, { corner: "top-left" }));
    expect(topLeft.x).toBeCloseTo(492.44, 1);
    expect(topLeft.y).toBeCloseTo(298, 1);
  });

  it("verified stamp draws its check below the label only during hold", () => {
    const { spec } = entry("verified-stamp");
    const t = spec.timing;
    const early = frame("verified-stamp", t.enterMs + t.holdMs * 0.1, "16:9");
    expect(early).not.toContain('stroke-dasharray="240"');
    const settled = frame("verified-stamp", t.enterMs + t.holdMs * 0.85, "16:9");
    const label = settled.match(/<text y="([-\d.]+)"[^>]*letter-spacing="4">/);
    const check = settled.match(/<g transform="translate\(([-\d.]+) ([-\d.]+)\)" fill="none" stroke="#[0-9A-Fa-f]+" stroke-width="[\d.]+" stroke-linecap="round" stroke-linejoin="round"><path d="M0 0 l/);
    expect(label).not.toBeNull();
    expect(check).not.toBeNull();
    const baseline = Number(label![1]);
    const checkTop = Number(check![2]);
    expect(checkTop).toBeGreaterThan(baseline + 40);
    const dash = settled.match(/stroke-dasharray="240" stroke-dashoffset="([\d.e-]+)"/);
    expect(dash).not.toBeNull();
    expect(Number(dash![1])).toBeLessThan(1);
  });

  it("thermal receipt prints progressively with a moving serrated edge and no SVG ids", () => {
    const { spec } = entry("thermal-receipt-print");
    const t = spec.timing;
    const early = frame("thermal-receipt-print", t.enterMs + t.holdMs * 0.25, "9:16");
    const late = frame("thermal-receipt-print", t.enterMs + t.holdMs * 0.9, "9:16");
    expect(early).not.toMatch(/clipPath|<mask|\bid=/);
    expect(late).not.toMatch(/clipPath|<mask|\bid=/);
    const edgeOf = (svg: string) => Number(svg.match(/<path d="M[\d.]+ [\d.]+ H[\d.]+ V([\d.]+) l/)?.[1]);
    expect(edgeOf(late)).toBeGreaterThan(edgeOf(early) + 100);
    expect((late.match(/l-[\d.]+ 20 l-[\d.]+ -20/g) ?? []).length).toBe(11);
    const six = ["\u5546\u54c1\u5408\u8ba1", "\u4f1a\u5458\u6298\u6263", "\u914d\u9001\u8d39\u7528", "\u4f18\u60e0\u62b5\u6263", "\u5b9e\u4ed8\u91d1\u989d", "\u627e\u96f6"];
    const full = frame("thermal-receipt-print", t.enterMs + t.holdMs * 0.95, "9:16", undefined, { lines: six });
    for (const line of six) expect(full).toContain(line);
    expect(full.match(/<rect x="[\d.]+" y="[\d.]+" width="[2345]" height="34"/g)?.length).toBeGreaterThanOrEqual(20);
    const schema = moduleFor("thermal-receipt-print").paramsSchema;
    expect(schema.safeParse({ lines: six.slice(0, 2) }).success).toBe(false);
    expect(schema.safeParse({ lines: [...six, "\u591a"] }).success).toBe(false);
  });

  it("search box cursor tracks typed width and fits the longest query", () => {
    const { spec } = entry("search-box-typing");
    const t = spec.timing;
    const caretX = (svg: string) => {
      const match = svg.match(/<line x1="([\d.]+)" y1="32" x2="[\d.]+" y2="72"/);
      expect(match).not.toBeNull();
      return Number(match![1]);
    };
    const query = "\u5982\u4f55\u5feb\u901f\u5236\u4f5c\u53e3\u64ad\u52a8\u6548\u6559\u7a0b\u5b9e\u6218\u5206\u4eab";
    expect(Array.from(query)).toHaveLength(16);
    const at = (portion: number) => frame("search-box-typing", t.enterMs + t.holdMs * portion, "9:16", undefined, { query });
    const first = at(0.2), middle = at(0.5), lastTyping = at(0.97);
    expect(caretX(middle)).toBeGreaterThan(caretX(first));
    expect(caretX(lastTyping)).toBeGreaterThan(caretX(middle));
    // Box spans x 170..830 in scaled stage units; the caret and full text must clear the enter chip.
    expect(caretX(lastTyping)).toBeLessThan(660 - 72);
    const done = frame("search-box-typing", t.defaultDurationMs - 20, "9:16", undefined, { query });
    expect(done).not.toMatch(/<line x1="[\d.]+" y1="32"/);
    expect(done).toContain("\u21b5");
    const schema = moduleFor("search-box-typing").paramsSchema;
    expect(schema.safeParse({ query: "\u5b57".repeat(16) }).success).toBe(true);
    expect(schema.safeParse({ query: "\u5b57".repeat(17) }).success).toBe(false);
  });

  it("address bar aligns its caret with the typed URL and accepts 32 characters", () => {
    const { spec } = entry("browser-address-load");
    const t = spec.timing;
    const url = "presets.milkfish.example/effects";
    const svg = frame("browser-address-load", t.enterMs + t.holdMs * 0.5, "9:16", undefined, { url });
    const caret = svg.match(/<line x1="([\d.]+)" y1="30" x2="[\d.]+" y2="68"/);
    expect(caret).not.toBeNull();
    const x = Number(caret![1]);
    expect(x).toBeGreaterThan(92 + 150);
    expect(x).toBeLessThan((1000 - 720) / 2 + 720 - 80);
    const done = frame("browser-address-load", t.defaultDurationMs - 40, "9:16", undefined, { url });
    expect(done).toContain("l8 8 l15 -17");
    expect(done).not.toMatch(/y1="30"/);
    const schema = moduleFor("browser-address-load").paramsSchema;
    expect(schema.safeParse({ url: "a".repeat(32) }).success).toBe(true);
    expect(schema.safeParse({ url: "a".repeat(33) }).success).toBe(false);
  });

  it("phone notifications fit long copy, stay inside the bezel and reject oversized fields", () => {
    const { spec } = entry("phone-notification-card");
    const t = spec.timing;
    const app = "\u65e5\u7a0b\u63d0\u9192\u4e0e\u534f\u4f5c";
    const title = "\u4e0b\u5348\u4e09\u70b9\u4e0e\u8bbe\u8ba1\u56e2\u961f\u8bc4\u5ba1\u52a8\u6548\u65b9\u6848";
    const message = "\u8bb0\u5f97\u63d0\u524d\u5341\u5206\u949f\u8fdb\u5165\u4f1a\u8bae\u5ba4\u5e76\u51c6\u5907\u597d\u6f14\u793a\u94fe\u63a5\uff0c\u786e\u8ba4\u7f51\u7edc\u4e0e\u9ea6\u514b\u98ce\u6b63\u5e38\u540e\u518d\u5f00\u59cb\u3002";
    expect(Array.from(message)).toHaveLength(36);
    const svg = frame("phone-notification-card", t.enterMs + t.holdMs * 0.85, "9:16", undefined, { app, title, message });
    expect(svg).toContain(app);
    expect(svg).toContain(title);
    expect(svg).toContain("tspan");
    expect(svg).not.toContain("\u53c2\u6570\u65e0\u6548");
    expect(svg).not.toMatch(/NaN|Infinity/);
    const schema = moduleFor("phone-notification-card").paramsSchema;
    expect(schema.safeParse({ app: "\u4e00".repeat(16), title: "\u4e8c".repeat(20), message: "\u4e09".repeat(36) }).success).toBe(true);
    expect(schema.safeParse({ app: "\u4e00".repeat(17), title: "\u4e8c", message: "\u4e09" }).success).toBe(false);
    expect(schema.safeParse({ app: "\u4e00", title: "\u4e8c".repeat(21), message: "\u4e09" }).success).toBe(false);
    expect(schema.safeParse({ app: "\u4e00", title: "\u4e8c", message: "\u4e09".repeat(37) }).success).toBe(false);
  });

  it("viewpoint pills stay inside portrait bounds and clear the centre badge", () => {
    const svg = frame("viewpoint-label-duel", 1500, "9:16", undefined,
      { againstLabel: "\u53cd\u5bf9\u8fd9\u4e2a\u65b9\u6848", forLabel: "\u652f\u6301\u8fd9\u4e2a\u65b9\u6848" });
    const pills = [...svg.matchAll(/transform="translate\(([\d.]+) 888\.8888888888889\)" opacity="[\d.]+"><rect x="([-\d.]+)" y="[-\d.]+" width="([\d.]+)"/g)]
      .map(match => ({ center: Number(match[1]), left: Number(match[1]) + Number(match[2]),
        right: Number(match[1]) + Number(match[2]) + Number(match[3]) }));
    expect(pills).toHaveLength(2);
    const [left, right] = pills as [typeof pills[0], typeof pills[0]];
    expect(left.left).toBeGreaterThanOrEqual(0);
    expect(right.right).toBeLessThanOrEqual(1000);
    expect(left.right).toBeLessThan(500 - 54);
    expect(right.left).toBeGreaterThan(500 + 54);
    expect(svg).toContain(">VS<");
    const schema = moduleFor("viewpoint-label-duel").paramsSchema;
    expect(schema.safeParse({ againstLabel: "\u5b57".repeat(8), forLabel: "\u5b57".repeat(8) }).success).toBe(true);
    expect(schema.safeParse({ againstLabel: "\u5b57".repeat(9), forLabel: "\u5b57" }).success).toBe(false);
  });

  it("segment nav rejects an active index that points outside the supplied segments", () => {
    const schema = moduleFor("segment-chapter-nav").paramsSchema;
    expect(schema.safeParse({ segments: ["A", "B", "C"], activeIndex: 2 }).success).toBe(true);
    expect(schema.safeParse({ segments: ["A", "B", "C"], activeIndex: 3 }).success).toBe(false);
    expect(schema.safeParse({ segments: ["A", "B"], activeIndex: 0 }).success).toBe(false);
    expect(schema.safeParse({ segments: Array(6).fill("A"), activeIndex: 0 }).success).toBe(false);
    const svg = frame("segment-chapter-nav", 2200, "9:16", undefined,
      { segments: ["\u5f00\u573a\u5f15\u5165", "\u6838\u5fc3\u62c6\u89e3", "\u6848\u4f8b\u6f14\u793a", "\u5bf9\u6bd4\u5206\u6790", "\u603b\u7ed3\u6536\u5c3e"], activeIndex: 3 });
    for (const label of ["\u5f00\u573a\u5f15\u5165", "\u6838\u5fc3\u62c6\u89e3", "\u6848\u4f8b\u6f14\u793a", "\u5bf9\u6bd4\u5206\u6790", "\u603b\u7ed3\u6536\u5c3e"]) expect(svg).toContain(label);
    expect(svg).not.toMatch(/NaN|Infinity/);
  });

  it("blur whip scales intensity without revealing the outgoing scene at the cut", () => {
    const { spec } = entry("blur-whip-transition");
    const t = spec.timing;
    const offsetOf = (time: number, intensity: number) => {
      const svg = frame("blur-whip-transition", time, "16:9", t.defaultDurationMs, { intensity });
      const match = svg.match(/<g transform="translate\(([-\d.]+) 0\)">/);
      expect(match).not.toBeNull();
      return Number(match![1]);
    };
    const low = offsetOf(t.enterMs, 0.5);
    const high = offsetOf(t.enterMs, 2);
    expect(Math.abs(low)).toBeCloseTo(1777.78, 0);
    expect(Math.abs(high)).toBeGreaterThan(Math.abs(low));
    const schema = moduleFor("blur-whip-transition").paramsSchema;
    expect(schema.safeParse({ ...moduleFor("blur-whip-transition").defaultParams, intensity: 0.49 }).success).toBe(false);
    expect(schema.safeParse({ ...moduleFor("blur-whip-transition").defaultParams, intensity: 2.01 }).success).toBe(false);
  });
});
