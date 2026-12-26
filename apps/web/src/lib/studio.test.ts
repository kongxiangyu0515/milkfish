import { afterEach, describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { EFFECTS, PALETTES } from "@milkfish/catalog";
import { ContactSheet, Stage } from "../components/EffectInspector";
import { REGISTRY } from "@milkfish/catalog/registry";
import { compileStoryboard } from "@milkfish/schema";
import { readBoard, shareUrl } from "./share-url";
import {
  durationLimit,
  filterPalettes,
  frameShortcut,
  isSingleTrack,
  retimeShots,
  stepFrame,
} from "./studio";

describe("frame shortcuts", () => {
  class Slider extends EventTarget {
    type = "range";
    dataset: { timelineScrubber?: string } = {};
    constructor(public name: string) {
      super();
    }
  }
  afterEach(() => {
    vi.unstubAllGlobals();
  });
  it.each([["ArrowLeft", -1], ["ArrowRight", 1]] as const)(
    "%s leaves native sliders alone and steps the timeline or document",
    (key, direction) => {
      vi.stubGlobal("HTMLElement", Slider);
      vi.stubGlobal("HTMLInputElement", Slider);
      const frames = (target: EventTarget, shiftKey = false) =>
        frameShortcut({ target, key, shiftKey });
      expect(frames(new Slider("parameter"))).toBe(0);
      expect(frames(new Slider("duration"))).toBe(0);
      const timeline = new Slider("timeline");
      timeline.dataset.timelineScrubber = "true";
      expect(frames(timeline)).toBe(direction);
      expect(frames(timeline, true)).toBe(direction * 10);
      expect(frames(new EventTarget())).toBe(direction);
    },
  );
});

describe("frame stepping", () => {
  it.each([24, 25, 29.97, 30, 60])(
    "preserves fractional frames at %s fps",
    (fps) => {
      let time = 500;
      for (let i = 0; i < 10; i++) time = stepFrame(time, 1, fps, 3000);
      expect(time).toBeCloseTo(500 + 10000 / fps);
      expect(stepFrame(time, -10, fps, 3000)).toBeCloseTo(500);
    },
  );
  it("stops at both endpoints", () => {
    expect(stepFrame(5, -1, 30, 1234)).toBe(0);
    expect(stepFrame(1200, 10, 30, 1234)).toBe(1234);
  });
});

describe("shot timing", () => {
  const reproEffect = EFFECTS.find(({ spec: { timing } }) =>
    timing.defaultDurationMs === 2800 && timing.minDurationMs === 1200,
  )!;
  describe.each([true, false])("shared boards with ripple=%s", (ripple) => {
    it.each([
      { kind: "overlapping", starts: [0, 500] },
      { kind: "out-of-order", starts: [3500, 0] },
    ])("preserves $kind shots for handoff", ({ starts }) => {
      const restore = (url: string) =>
        readBoard(new URL(url).searchParams.get("sb")!);
      const url = shareUrl(
        {
          title: "Imported",
          aspectRatio: "16:9",
          fps: 30,
          paletteId: PALETTES[0]!.id,
          shots: starts.map((startMs, i) => ({
            shotId: String(i),
            effectId: reproEffect.spec.id,
            startMs,
            endMs: startMs + 2800,
          })),
        },
        "https://example.org/",
      );
      const board = restore(url);
      const original = compileStoryboard(board, REGISTRY);
      expect(isSingleTrack(board.shots)).toBe(false);
      const shots = retimeShots(board.shots, 0, starts[0]!, 1200, ripple);
      expect(shots).toEqual(original.storyboard.shots);
      expect(compileStoryboard({ ...board, shots }, REGISTRY)).toEqual(original);
      expect(restore(shareUrl({ ...board, shots }, url))).toEqual(
        original.storyboard,
      );
    });
  });
  const shots = [0, 1000, 2400, 3500].map((startMs, i) => ({
    shotId: String(i),
    effectId: EFFECTS[0]!.spec.id,
    startMs,
    endMs: startMs + 1000,
  }));
  it.each([500, 1500])(
    "ripples a %i ms duration while preserving gaps and later durations",
    (duration) => {
      const result = retimeShots(shots, 1, 1000, duration, true);
      expect(result.map((s) => [s.startMs, s.endMs])).toEqual([
        [0, 1000],
        [1000, 1000 + duration],
        [1400 + duration, 2400 + duration],
        [2500 + duration, 3500 + duration],
      ]);
      expect(shots[1]!.endMs).toBe(2000);
    },
  );
  it("keeps later shots fixed when ripple is disabled", () => {
    const limit = durationLimit(shots, 1, 3000, false);
    expect(limit).toBe(1400);
    const result = retimeShots(shots, 1, 1000, limit, false);
    expect(result[1]!.endMs).toBe(2400);
    expect(result.slice(2)).toEqual(shots.slice(2));
    expect(durationLimit(shots, 3, 3000, false)).toBe(3000);
    expect(durationLimit(shots, 1, 3000, true)).toBe(3000);
  });
  it("ripples the change in end time when moving the start", () => {
    expect(retimeShots(shots, 1, 1300, 1000, true)[2]!.startMs).toBe(2700);
  });
});

it.each(["9:16", "16:9", "1:1"] as const)(
  "keeps %s safe areas outside SVG and PNG frame hosts",
  (aspectRatio) => {
    const { spec } = EFFECTS[0]!;
    const preview = {
      aspectRatio,
      palette: PALETTES[0]!,
      params: spec.defaultParams,
      timing: spec.timing,
      durationMs: spec.timing.defaultDurationMs,
      timeMs: 0,
    };
    const stage = (guides: boolean) =>
      renderToStaticMarkup(
        createElement(Stage, { preview, id: spec.id, guides }),
      );
    const visible = stage(true);
    expect(visible.indexOf('data-guide="title"')).toBeGreaterThan(
      visible.lastIndexOf("</svg>"),
    );
    expect(visible.includes('data-guide="short-video"')).toBe(
      aspectRatio === "9:16",
    );
    expect(stage(false)).not.toContain("data-guide");
    const sheet = renderToStaticMarkup(
      createElement(ContactSheet, { preview, id: spec.id, disabled: false }),
    );
    expect(sheet.match(/data-contact-frame-host/g)).toHaveLength(4);
    expect(sheet).not.toContain("data-guide");
  },
);

describe("palette mode filter", () => {
  it("keeps the complete registry in order for All", () => {
    expect(filterPalettes(REGISTRY.palettes, "all")).toEqual(REGISTRY.palettes);
  });

  it.each(["wireframe", "light", "dark"] as const)("only includes %s palettes", (mode) => {
    const expected = REGISTRY.palettes.filter(p => p.mode === mode);
    expect(filterPalettes(REGISTRY.palettes, mode)).toEqual(expected);
    expect(filterPalettes(REGISTRY.palettes.filter(p => p.mode !== mode), mode)).toEqual([]);
  });
});
