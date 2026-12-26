import React from "react";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { EffectRegistryEntrySchema, PaletteSpecSchema, resolvePhaseProgress, type AspectRatio } from "@milkfish/schema";
import { getViewport, type EffectModule } from "../../core";
import neutral from "../../palettes/wireframe-neutral.json";
import dark from "../../palettes/tech-obsidian.json";
import hook from "../talking-head/hook-title-card";
import keyword from "../talking-head/keyword-callout";
import lower from "../talking-head/lower-third-badge";
import quote from "../talking-head/quote-spotlight-card";
import chapters from "../overlays/chapter-progress-bar";
import checklist from "../overlays/checklist-reveal";
import portrait from "../talking-head/portrait-type-sandwich";
import dock from "../talking-head/host-evidence-dock";
import tracker from "../overlays/phrase-tracker";
import loupe from "../overlays/proof-loupe";
import fork from "../talking-head/macro-transmission-fork";
import ruling from "../talking-head/metric-threshold-ruling";
import handset from "../overlays/handset-gesture-stage";
import browser from "../overlays/browser-focus-window";
import consoleEffect from "../overlays/prompt-output-console";
import trace from "../overlays/agent-join-trace";
import agenda from "../talking-head/chapter-agenda-rail";
import flip from "../talking-head/myth-vs-fact-flip";
import diff from "../overlays/code-diff-spotlight";
import comment from "../overlays/social-comment-pin";
import takeaway from "../talking-head/three-point-takeaway";
import shortcut from "../overlays/keyboard-shortcut-hud";
import speakerQuote from "../talking-head/speaker-split-quote";
import waveform from "../overlays/audio-waveform-bar";
import subtitles from "../talking-head/bilingual-subtitle-bar";

const palettes = [PaletteSpecSchema.parse(neutral), PaletteSpecSchema.parse(dark)];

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
      expect(source).not.toMatch(/#[\da-f]{3,8}\b|\b(?:rgba?|hsla?)\s*\(/i);
      expect(source).not.toMatch(/(?:fill|stroke)=["'](?!(?:none|transparent|currentColor)["'])[a-z]+["']/i);
      expect(source).not.toMatch(/Math\.random|Date\.now|requestAnimationFrame|@keyframes|setInterval/);
      expect(source).toContain("resolvePhaseProgress");
    });

    it("matches the registry and inspector defaults", () => {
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

    for (const ratio of ["16:9", "9:16", "1:1"] as const) {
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
  });
}

verify(hook);
verify(keyword);
verify(lower);
verify(quote);
verify(chapters);
verify(checklist);
verify(portrait);
verify(dock);
verify(tracker);
verify(loupe);
verify(fork);
verify(ruling);
verify(handset);
verify(browser);
verify(consoleEffect);
verify(trace);
verify(agenda);
verify(flip);
verify(diff);
verify(comment);
verify(takeaway);
verify(shortcut);
verify(speakerQuote);
verify(waveform);
verify(subtitles);

describe("bilingual subtitle bar", () => {
  const params = { words: ["先", "听节奏", "再切"], translation: "Listen first, then cut.", speaker: "主持人" };
  const attribute = (tag: string, name: string) => Number(tag.match(new RegExp(name + '="([^"]+)"'))?.[1]);
  const rects = (svg: string) => Array.from(svg.matchAll(/<rect x="[^"]+"[^>]*>/g), ([tag]) => {
    const x = attribute(tag, "x"), y = attribute(tag, "y");
    const width = attribute(tag, "width"), height = attribute(tag, "height");
    return { x, y, width, height, center: x + width / 2, bottom: y + height };
  });

  for (const ratio of ["16:9", "9:16", "1:1"] as const) {
    it(`sweeps between fixed word centers throughout stretched hold at ${ratio}`, () => {
      for (const duration of [1500, 3720, 10000]) {
        const frame = (p: number) => render(subtitles, 260 + (duration - 520) * p, ratio, duration, params);
        const pill = (p: number) => rects(frame(p))[2]!;
        const text = (p: number) => frame(p).match(/<text[^>]*>[^<]*<\/text>/g)!;
        const labels = text(0);
        expect(labels).toHaveLength(5);
        expect(text(0.375)).toEqual(labels);
        expect(text(1)).toEqual(labels);
        for (const [i, word] of params.words.entries()) {
          expect(labels[i + 1]).toContain(word);
          expect(pill(i / 2).center).toBeCloseTo(attribute(labels[i + 1]!, "x"));
        }
        const first = pill(0), middle = pill(0.5);
        expect(middle.width).toBeGreaterThan(first.width);
        expect(pill(0.125).center).toBeCloseTo(first.center + (middle.center - first.center) * 0.15625);
        expect(pill(0.25).width).toBeCloseTo((first.width + middle.width) / 2);
        expect(pill(0.75).center).toBeCloseTo((middle.center + pill(1).center) / 2);
        expect(rects(render(subtitles, 130, ratio, duration, params))[2]!.center).toBeCloseTo(first.center);
        expect(rects(render(subtitles, duration - 130, ratio, duration, params))[2]!.center).toBeCloseTo(pill(1).center);
      }
    });

    it(`keeps long captions and the optional badge inside the lower safe zone at ${ratio}`, () => {
      const { width, height, safePaddingX, safePaddingY } = getViewport(ratio);
      const scale = Math.min(width, height) / 1000;
      const long = { words: Array(8).fill("关键词"), translation: "W".repeat(72), speaker: "林".repeat(16) };
      for (const ms of [0, 260, 1860, 3460, 3720]) {
        const svg = render(subtitles, ms, ratio, 3720, long);
        const [badge, panel, active] = rects(svg);
        for (const box of [badge!, panel!, active!]) {
          expect(box.x * scale).toBeGreaterThanOrEqual(safePaddingX);
          expect((box.x + box.width) * scale).toBeLessThanOrEqual(width - safePaddingX);
          expect(box.y * scale).toBeGreaterThan(height / 2);
          expect(box.bottom * scale).toBeLessThanOrEqual(height - safePaddingY);
        }
        expect(badge!.bottom).toBeLessThan(panel!.y);
        expect(active!.y).toBeGreaterThan(panel!.y);
        const rows = [...svg.matchAll(/<text[^>]*>(W+)<\/text>/g)];
        expect(rows).toHaveLength(2);
        expect(rows.map(m => m[1]).join("")).toBe(long.translation);
        let bottom = active!.bottom;
        for (const [tag] of rows) {
          const y = attribute(tag, "y"), half = attribute(tag, "font-size") / 2;
          expect(y - half).toBeGreaterThan(bottom);
          bottom = y + half;
        }
        expect(bottom).toBeLessThan(panel!.bottom);
      }
      const bare = { words: params.words, translation: params.translation };
      const svg = render(subtitles, 1000, ratio, 3720, bare);
      expect(rects(svg)).toHaveLength(2);
      expect(svg).toEqual(render(subtitles, 1000, ratio, 3720, { ...bare, speaker: "" }));
    });
  }

  it("rejects empty, multiline and overlong segments", () => {
    for (const patch of [{ words: ["一"] }, { words: ["一", " "] }, { words: Array(9).fill("一") },
      { words: ["一", "字".repeat(24)] }, { translation: "" }, { translation: "a\nb" },
      { translation: "W".repeat(73) }, { speaker: "林".repeat(17) }]) {
      expect(subtitles.paramsSchema.safeParse({ ...params, ...patch }).success).toBe(false);
    }
  });
});

describe("speaker split quote", () => {
  it.each([1800, 3700, 9500])("sweeps each line in order and holds the result at %i ms", duration => {
    const params = { monogram: "林", speaker: "林舟", role: "Host", lines: ["一", "Two", "三", "Four"] };
    const frame = (p: number) => render(speakerQuote, 360 + p * (duration - 700), "9:16", duration, params);
    const widths = (p: number) => Array.from(frame(p).matchAll(/<rect y="[^"]+" width="([^"]+)" height="[^"]+" rx="14"/g),
      m => Number(m[1]));
    for (const label of [params.monogram, params.speaker, params.role, "“", "”", ...params.lines]) {
      expect(frame(0)).toContain(`>${label}</text>`);
    }
    expect(widths(0)).toEqual([0, 0, 0, 0]);
    expect(widths(0.5)).toEqual([764, 764, 382, 0]);
    expect(widths(0.8)).toEqual([764, 764, 764, 764]);
    expect(frame(0.8)).toEqual(frame(1));
  });

  it("requires a byline, short monogram and one to four nonempty lines", () => {
    const valid = (patch: object) => speakerQuote.paramsSchema.safeParse({ ...speakerQuote.defaultParams, ...patch }).success;
    expect(valid({ lines: ["A"] })).toBe(true);
    for (const patch of [{ lines: [] }, { lines: Array(5).fill("A") }, { lines: [" "] }, { monogram: "ABCD" },
      { speaker: "" }, { role: "a\nb" }]) expect(valid(patch)).toBe(false);
  });
});

describe("audio waveform loop", () => {
  const heights = (svg: string) => Array.from(svg.matchAll(/<rect x="[^"]+" y="-([^"]+)" width="[^"]+" height="([^"]+)"/g),
    m => Number(m[2]));
  const thumb = (svg: string) => Number(svg.match(/<circle cx="([^"]+)" r="14"/)?.[1]);

  it.each(["16:9", "9:16", "1:1"] as const)("repeats bars every 3200 ms with a continuous scrubber at %s", ratio => {
    expect(waveform.spec.timing.stretchMode).toBe("loop");
    const frame = (ms: number) => render(waveform, ms, ratio, 10000);
    const first = heights(frame(300));
    expect(first).toHaveLength(waveform.defaultParams.barCount);
    expect(first.every(h => h >= 16 && h <= 144)).toBe(true);
    expect(new Set(first).size).toBeGreaterThan(10);
    expect(frame(300)).toContain(waveform.defaultParams.speaker);
    expect(frame(300)).toContain(">LIVE</text>");
    expect(heights(frame(3500))).toEqual(first);
    expect(heights(frame(700))).not.toEqual(first);
    expect(heights(frame(3900))).toEqual(heights(frame(7100)));
    expect(thumb(frame(0))).toBe(0);
    expect(thumb(frame(3500))).toBeGreaterThan(thumb(frame(300)));
    expect(thumb(frame(5000))).toBeCloseTo(thumb(frame(10000)) / 2);
  });

  it.each([1600, 3800, 10000])("freezes the final cycle position during exit at %i ms", duration => {
    const frame = (ms: number) => render(waveform, ms, "1:1", duration);
    const expected = heights(frame(300 + (duration - 600) % 3200));
    expect(heights(frame(duration - 300))).toEqual(expected);
    expect(heights(frame(duration - 100))).toEqual(expected);
    const opacity = Number(frame(duration - 100).match(/<g transform="translate\([^"]+\)" opacity="([^"]+)"/)?.[1]);
    expect(opacity).toBeCloseTo(1 - (2 / 3) ** 2);
  });

  it("bounds the number of bars and rejects an empty speaker", () => {
    for (const barCount of [16, 64]) {
      expect(heights(render(waveform, 900, "9:16", 3800, { speaker: "Guest", barCount }))).toHaveLength(barCount);
    }
    for (const barCount of [15, 16.5, 65]) {
      expect(waveform.paramsSchema.safeParse({ speaker: "Guest", barCount }).success).toBe(false);
    }
    expect(waveform.paramsSchema.safeParse({ speaker: " ", barCount: 24 }).success).toBe(false);
  });
});

describe("three-point takeaway", () => {
  it.each([2000, 3930, 10000])("stages the numbered rows and moves the rail at %i ms", duration => {
    const frame = (p: number) => render(takeaway, 380 + p * (duration - 730), "9:16", duration);
    const rail = (p: number) => Number(frame(p).match(/translate\(0 ([\d.]+)\)/)?.[1]);
    const { heading, badge, items } = takeaway.defaultParams;
    expect(frame(0)).toContain(heading);
    expect(frame(0)).toContain(badge);
    expect(frame(0)).not.toContain(items[0]!);
    for (const [i, p] of [0.2, 0.5, 0.9].entries()) {
      const svg = frame(p);
      expect(svg).toContain(`>${i + 1} / 3</text>`);
      expect(rail(p)).toBe(210 + 146 * i);
      items.forEach((item, j) => {
        expect(svg.includes(item)).toBe(j <= i);
        expect(svg.includes(`>0${j + 1}</text>`)).toBe(j <= i);
      });
    }
    expect(rail(0.36)).toBeCloseTo(210 + 146 * 0.875);
    expect(rail(0.66)).toBeCloseTo(356 + 146 * 0.875);
    expect(frame(1)).toContain("3 / 3");
  });

  it("requires exactly three nonempty single-line points", () => {
    for (const items of [["A", "B"], ["A", "B", "C", "D"], ["A", " ", "C"], ["A", "B\nC", "D"]]) {
      expect(takeaway.paramsSchema.safeParse({ ...takeaway.defaultParams, items }).success).toBe(false);
    }
  });
});

describe("keyboard shortcut HUD", () => {
  it.each([1400, 2760, 7500])("stagger-presses and releases the chord during hold at %i ms", duration => {
    const frame = (p: number) => render(shortcut, 280 + p * (duration - 560), "1:1", duration);
    // Each moving face contains an inset bevel, while its fixed base stays at y=24.
    const offsets = (p: number) => Array.from(frame(p).matchAll(/translate\(0 ([\d.]+)\)"><rect x="[^"]+" width=/g),
      m => Number(m[1]));
    expect(frame(0)).toContain(shortcut.defaultParams.action);
    for (const key of ["⌘", "⇧", "P"]) expect(frame(0)).toContain(`>${key}</text>`);
    expect(offsets(0)).toEqual([0, 0, 0]);
    expect(offsets(0.26)[0]).toBeCloseTo(10.8);
    expect(offsets(0.26)[1]).toBeCloseTo(3.6);
    expect(offsets(0.26)[2]).toBe(0);
    expect(offsets(0.4)).toEqual([18, 18, 18]);
    expect(offsets(0.56)[0]).toBeCloseTo(2.25);
    expect(offsets(0.56)[2]).toBe(18);
    expect(frame(0.8)).toEqual(frame(0));
  });

  it("centers a two-key chord and validates key count and labels", () => {
    const params = { keys: ["Ctrl", "Enter"], action: "运行 / Run" };
    const svg = render(shortcut, 1250, "9:16", 2760, params);
    expect(svg).toContain("⌃");
    expect(svg).toContain("↵");
    expect(svg).toContain(params.action);
    expect(svg.match(/>\+<\/text>/g)).toHaveLength(1);
    for (const keys of [["X"], ["X", "Y", "Z", "K"], ["Ctrl", " "], ["Alt", "x".repeat(11)]]) {
      expect(shortcut.paramsSchema.safeParse({ ...params, keys }).success).toBe(false);
    }
  });
});

it("tracks the selected chapter and rejects indices outside the supplied rail", () => {
  for (const count of [3, 4, 5]) {
    const items = Array.from({ length: count }, (_, i) => `章节 / Part ${i + 1}`);
    const params = { heading: "目录 / Outline", items, activeIndex: count - 1 };
    const frame = render(agenda, 1500, "9:16", 3500, params);
    expect(frame).toContain(params.heading);
    for (const item of items) expect(frame).toContain(item);
    expect(frame.match(/✓/g)).toHaveLength(count - 1);
    expect(frame).toContain(`>${count} / ${count}</text>`);
    for (const activeIndex of [-1, 0.5, count]) {
      expect(agenda.paramsSchema.safeParse({ ...params, activeIndex }).success).toBe(false);
    }
  }
  for (const count of [2, 6]) {
    expect(agenda.paramsSchema.safeParse({ ...agenda.defaultParams, items: Array(count).fill("A") }).success).toBe(false);
  }
});

it("strikes the myth before the fold and swaps faces at 48% of stretched hold", () => {
  const at = (p: number) => render(flip, 350 + 8000 * p, "1:1", 8700);
  const end = (p: number) => Number(at(p).match(/<line .*?x2="([^"]+)"/)?.[1]);
  expect(at(0)).not.toContain("<line");
  expect(end(0.15)).toBeLessThan(end(0.25));
  expect(at(0.47)).toContain(flip.defaultParams.mythLabel);
  expect(at(0.47)).toContain(palettes[0]!.tokens.danger);
  expect(at(0.48)).toContain(flip.defaultParams.factLabel);
  expect(at(0.7)).toContain(palettes[0]!.tokens.success);
  expect(at(0.7)).not.toMatch(/<line|MYTH/);
  expect(flip.paramsSchema.safeParse({ ...flip.defaultParams, fact: " " }).success).toBe(false);
});

it("keeps diff lines fixed while sweeping the focus bar by one row", () => {
  const frame = (p: number) => render(diff, 350 + 3200 * p, "16:9", 3900,
    { ...diff.defaultParams, startLine: 91, added: "  x < y" });
  const y = (p: number) => Number(frame(p).match(/<rect x="128" y="([^"]+)"/)?.[1]);
  expect([0, 0.375, 0.8].map(y)).toEqual([250, 305, 360]);
  for (const p of [0, 1]) {
    const svg = frame(p);
    for (const line of [91, 92, 93, 94]) expect(svg).toContain(`>${line}</text>`);
    expect(svg).toContain("  x &lt; y");
    expect(svg).toContain(palettes[0]!.tokens.danger);
    expect(svg).toContain(palettes[0]!.tokens.success);
  }
  expect(diff.paramsSchema.safeParse({ ...diff.defaultParams, startLine: 0 }).success).toBe(false);
});

it("unfolds the reply pointer and supports an unverified Unicode avatar", () => {
  const frame = (ms: number, verified: boolean) => render(comment, ms, "9:16", 3200,
    { ...comment.defaultParams, avatar: "😀", verified });
  expect(frame(300, true)).toContain("l46 0 ");
  expect(frame(534, true)).toContain("l46 34 ");
  expect(frame(900, true)).toContain("l46 68 ");
  expect(frame(900, true)).toContain("M763 84");
  expect(frame(900, false)).not.toContain("M763 84");
  expect(frame(900, false)).toContain("😀");
  expect(frame(900, false)).toContain(comment.defaultParams.quote);
  expect(comment.paramsSchema.safeParse({ ...comment.defaultParams, avatar: "AB" }).success).toBe(false);
});

it("preserves frozen Wave 3 timing and requires every input", () => {
  const effects = [fork, ruling, handset, browser, consoleEffect, trace];
  expect(effects.map(({ spec: { timing: t } }) => [
    t.enterMs, t.holdMs, t.exitMs, t.defaultDurationMs, t.minDurationMs, t.maxDurationMs, t.stretchMode, t.fps,
  ])).toEqual([
    [400, 3200, 300, 3900, 2200, 9000, "hold", 30],
    [300, 2000, 300, 2600, 1400, 7000, "hold", 30],
    [400, 3000, 400, 3800, 2000, 10000, "hold", 30],
    [300, 2600, 300, 3200, 1500, 9000, "hold", 30],
    [300, 4000, 300, 4600, 2600, 12000, "scale", 30],
    [400, 3600, 400, 4400, 2400, 11000, "scale", 30],
  ]);
  for (const { defaultParams, paramsSchema } of effects) {
    for (const key of Object.keys(defaultParams)) {
      expect(paramsSchema.safeParse({ ...defaultParams, [key]: undefined }).success).toBe(false);
    }
  }
});

it("draws both branches simultaneously and retracts them before the stem", () => {
  const offsets = (ms: number) => Array.from(render(fork, ms)
    .matchAll(/stroke-dasharray="([^"]+)" stroke-dashoffset="([^"]+)"/g), m => Number(m[2]) / Number(m[1]));
  expect(offsets(880)).toEqual([0.5, 1, 1]);
  expect(offsets(1920)).toEqual([0, 0.5, 0.5]);
  expect(offsets(3600)).toEqual([0, 0, 0]);
  expect(offsets(3750)[1]).toBeGreaterThan(0);
  expect(offsets(3900)).toEqual([1, 1, 1]);
  const valid = fork.defaultParams;
  expect(fork.paramsSchema.safeParse({ ...valid, signs: ["↑", "?"] }).success).toBe(false);
  expect(fork.paramsSchema.safeParse({ ...valid, branches: ["A", " A "] }).success).toBe(false);
});

it("retains signed percentage points and treats tolerance as inclusive", () => {
  const verdict = (actual: number) => render(ruling, 1800, "1:1", 2600, { ...ruling.defaultParams, actual, better: "lower" });
  expect(render(ruling, 1800)).toContain("+2 个百分点");
  expect(verdict(29)).toContain("✓ 优于基准");
  expect(verdict(29)).toContain("−1 个百分点");
  expect(verdict(30.5)).toContain("≈ 持平");
  expect(verdict(30)).toContain("≈ 持平");
  expect(verdict(31)).toContain("× 弱于基准");
  expect(ruling.paramsSchema.safeParse({ ...ruling.defaultParams, actual: Infinity }).success).toBe(false);
});

it("compares decimal thresholds without widening zero tolerance", () => {
  const frame = (actual: number, tolerance: number) => render(ruling, 1800, "9:16", 2600,
    { ...ruling.defaultParams, actual, tolerance });
  expect(frame(30.1, 0.1)).toContain("≈ 持平");
  expect(frame(29.9, 0.1)).toContain("−0.1 个百分点");
  expect(frame(30.100000000000005, 0.1)).toContain("✓ 优于基准");
  expect(frame(29.999999999999996, 0)).toContain("× 弱于基准");
});

it("zooms only the screen around the scrolled tap point", () => {
  const frame = render(handset, 3000);
  expect(frame).toContain("translate(264 405) scale(1.6) translate(-264 -630)");
  expect(frame).toContain('fill-rule="evenodd"');
  expect(render(handset, 3800)).toContain("translate(264 405) scale(1)");
  expect(handset.paramsSchema.safeParse({ ...handset.defaultParams, scroll: 0.31 }).success).toBe(false);
});

it("keeps browser focus inside the content area and preserves the URL", () => {
  for (const patch of [{ x: 0.8 }, { y: 0.9 }, { w: 0 }]) {
    expect(browser.paramsSchema.safeParse({ ...browser.defaultParams, ...patch }).success).toBe(false);
  }
  const full = { ...browser.defaultParams, x: 0, y: 0, w: 1, h: 1 };
  const frame = render(browser, 2000, "9:16", 3200, full);
  expect(frame).toContain(full.url);
  expect(frame).toContain('fill-rule="evenodd"');
  expect(frame).toContain('opacity="0.65"');
});

it("types Unicode code points, waits, then reveals the image caption at scaled time", () => {
  const params = { ...consoleEffect.defaultParams, prompt: "😀好", kind: "image" as const };
  const frame = (ms: number) => render(consoleEffect, ms, "16:9", 9200, params);
  expect(frame(2400)).toContain(">😀</text>");
  expect(frame(5400)).toContain(">😀好</text>");
  expect(frame(5400)).not.toContain(params.output);
  expect(frame(7500)).toContain(params.output);
  expect(frame(7500)).toContain("<path");
  expect(consoleEffect.paramsSchema.safeParse({ ...params, prompt: "😀".repeat(49) }).success).toBe(false);
});

it("keeps successful workers visible but prevents blocked joins", () => {
  const params = { ...trace.defaultParams, workers: ["A", "B", "C"], slowIndex: 2 };
  const frame = (ms: number, status: "done" | "blocked") => render(trace, ms, "1:1", 4400, { ...params, status });
  expect(frame(2400, "done").match(/✓/g)).toHaveLength(2);
  expect(frame(3000, "done")).toContain("锁定");
  expect(frame(3000, "done").match(/<circle/g)).toHaveLength(3);
  expect(frame(3000, "blocked")).not.toContain("<circle");
  expect(frame(3500, "done").match(/✓/g)).toHaveLength(4);
  expect(frame(3500, "blocked")).toContain("锁定");
  expect(frame(3500, "blocked")).toContain("×");
  expect(frame(3500, "blocked").match(/✓/g)).toHaveLength(2);
  expect(trace.paramsSchema.safeParse({ ...trace.defaultParams, slowIndex: 2 }).success).toBe(false);
  expect(render(trace, 3000, "9:16", 4400, { ...params, workers: ["A", " A ", "C"] })).toContain("参数无效");
});

describe("phrase boundaries", () => {
  const chunks = ["先", "再继续", "结束"];
  for (const cues of [[-0.1, 0.2, 0.7, 1], [0, 0.2, 0.7, 1.1], [0, 0.5, 0.5, 1],
    [0, 0.7, 0.3, 1], [0, 0.5, 1], [0, NaN, 0.6, 1], [0.1, 0.3, 0.7, 1], [0, 0.3, 0.7, 0.9]]) {
    it("rejects invalid cues " + cues.join(", "), () => {
      expect(tracker.paramsSchema.safeParse({ chunks, cueFractions: cues }).success).toBe(false);
    });
  }

  it("accepts numeric lines and falls back to equal intervals for empty cues", () => {
    const cueFractions = [0, 1 / 3, 2 / 3, 1];
    expect(tracker.paramsSchema.parse({ chunks, cueFractions: cueFractions.map(String) }).cueFractions).toEqual(cueFractions);
    const frame = (cues: number[]) => render(tracker, 960, "9:16", 2800, { chunks, cueFractions: cues });
    expect(frame([])).toBe(frame(cueFractions));
    expect(render(tracker, 960, "9:16", 2800, { chunks, cueFractions: [""] })).toEqual(frame([]));
    expect(render(tracker, 500, "16:9", 2800, { chunks: [], cueFractions: [] })).toContain("暂无字幕");
  });

  it("interpolates only the pill in the final fifth of a stretched cue", () => {
    const frame = (time: number) => render(tracker, time, "1:1", 4400, { chunks, cueFractions: [0, 0.25, 0.7, 1] });
    const width = (time: number) => Number(frame(time).match(/<rect x="[^"]+" y="[^"]+" width="([^"]+)"/)?.[1]);
    expect(width(200)).toBeCloseTo(width(1000));
    expect(width(1100)).toBeCloseTo((width(200) + width(1200)) / 2);
    expect(width(1200)).toBeGreaterThan(width(200));
    expect(frame(200).match(/<text[^>]+>/g)).toEqual(frame(1200).match(/<text[^>]+>/g));
  });
});

it("puts the host above the title and keeps it after exit", () => {
  const svg = render(portrait, 400);
  expect(svg.indexOf("<text")).toBeLessThan(svg.indexOf("<circle"));
  expect(render(portrait, 140)).toContain('opacity="0"');
  expect(render(portrait, 2200)).toContain("<circle");
  expect(portrait.paramsSchema.safeParse({ title: "", faceBox: [0, 0, 0, 0] }).success).toBe(false);
});

it("stacks the evidence below the host on portrait and reverses the dock on landscape", () => {
  const left = { ...dock.defaultParams, side: "left" as const };
  expect(render(dock, 500, "9:16", 3000, left)).toEqual(render(dock, 500, "9:16"));
  expect(render(dock, 500, "16:9", 3000, left)).not.toEqual(render(dock, 500));
  expect(render(dock, 250)).not.toContain(dock.defaultParams.evidenceLabel);
  expect(render(dock, 500)).toContain(dock.defaultParams.evidenceLabel);
  expect(render(dock, 3000)).toEqual(render(dock, 0));
});

it("centers the enlarged document on the original target and retracts cleanly", () => {
  const svg = render(loupe, 400, "1:1", 2400, { target: [0.5, 0.5], zoom: 2 });
  expect(svg).toContain('cx="28" cy="50"');
  expect(svg).toContain("scale(2) translate(-28 -50)");
  expect(svg).toContain("clip-path=");
  expect(render(loupe, 2400)).toEqual(render(loupe, 0));
  expect(render(loupe, 500, "9:16", 2400, { target: [1, 0], zoom: 3 })).not.toMatch(/NaN|Infinity/);
  expect(loupe.paramsSchema.safeParse({ target: [1.1, 0], zoom: 2 }).success).toBe(false);
});

it("balances unbroken Chinese titles without inserting spaces", () => {
  const svg = render(hook, 1200, "9:16", 3100, {
    ...hook.defaultParams, headline: "剪辑节奏", align: "center", subheadline: "", showGuides: false,
  });
  expect(svg).toContain(">剪辑</text>");
  expect(svg).toContain(">节奏</text>");
  expect(svg).not.toContain("<path");
});

it("keeps lower-third wipes 120 ms apart even on a longer shot", () => {
  const widths = (time: number) => Array.from(render(lower, time, "9:16", 9000)
    .matchAll(/<svg x="[^"]+" y="[^"]+" width="([^"]+)"/g), m => Number(m[1]));
  expect(widths(200)[0]).toBeGreaterThan(0);
  expect(widths(200)[1]).toBe(0);
  expect(widths(320)[1]).toBeCloseTo(widths(200)[0]! * 0.82);
});

it("scales progress with total duration and supports a pinned last chapter", () => {
  expect(render(chapters, 2500, "1:1", 10000)).toContain("25%");
  expect(render(chapters, 2500, "1:1", 10000, {
    ...chapters.defaultParams, activeProgressOverride: 100,
  })).toContain("CH 04 / 04");
});

it("draws checks only during hold and caps the completed row count", () => {
  const completed = (time: number) => render(checklist, time, "16:9", 4000,
    { ...checklist.defaultParams, checkedCount: 2 }).match(/stroke-dashoffset="0"/g)?.length ?? 0;
  expect([500, 2000, 3500].map(completed)).toEqual([0, 1, 2]);
});
