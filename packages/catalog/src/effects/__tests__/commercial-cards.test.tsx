import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { PaletteSpecSchema } from "@milkfish/schema";
import type { EffectModule } from "../../core";
import neutral from "../../palettes/wireframe-neutral.json";
import payback from "../data-viz/payback-milestones";
import split from "../data-viz/guaranteed-split-bar";
import table from "../data-viz/withdrawal-summary-table";
import benchmark from "../data-viz/model-benchmark-card";
import pipeline from "../data-viz/workflow-pipeline-card";
import rail from "../overlays/talking-points-rail";

const palette = PaletteSpecSchema.parse(neutral);
const props = { palette, timeMs: 2700, durationMs: 3930, transparentBg: true };

for (const aspectRatio of ["9:16", "1:1"] as const) {
  for (const contentHeight of [1, 0.56, 0.46]) {
    it(`keeps full-width Chinese values inside the payback card at ${aspectRatio} / ${contentHeight}`, () => {
      for (let length = 7; length <= 12; length++) {
        const value = "第二十年累计十八万八千元".slice(0, length);
        const metrics = payback.defaultParams.metrics.map(row => row.split("=")[0] + "=" + value);
        const svg = renderToStaticMarkup(<payback.Preview {...props} aspectRatio={aspectRatio}
          contentHeight={contentHeight} timing={payback.spec.timing} params={{ ...payback.defaultParams, metrics }}/>);
        const width = Number(svg.match(/<rect width="([\d.]+)"/)?.[1]);
        const rows = [...svg.matchAll(/<g transform="translate\(([\d.]+) [\d.]+\)"[^>]*>(.*?)<\/g>/g)];
        expect(rows).toHaveLength(4);
        // The card and rows share the outer scale. Each full-width glyph occupies one em.
        for (const [, offset, body] of rows) {
          const texts = [...body!.matchAll(/<text x="([\d.]+)"[^>]*font-size="([\d.]+)">([^<]+)<\/text>/g)];
          const [, x, size, rendered] = texts[1]!;
          expect(rendered).toBe(value);
          const right = Number(offset) + Number(x) + Number(size) * length / 2;
          expect(width - right).toBeGreaterThanOrEqual(24);
        }
      }
    });
  }
}

function checkOverlay<T>(effect: EffectModule<T>) {
  it(`${effect.spec.id} keeps the portrait stage transparent and invalid input exportable`, () => {
    const render = (params: T) => renderToStaticMarkup(
      <effect.Preview {...props} aspectRatio="9:16" timing={effect.spec.timing} params={params}/>,
    );
    const svg = render(effect.defaultParams);
    expect(svg).toContain("<rect");
    expect(svg).not.toMatch(/<rect\b(?=[^>]* width="(?:900|100%)")(?=[^>]* height="(?:1600|100%)")/);
    const fallback = render({} as T);
    expect(fallback).toContain('xmlns="http://www.w3.org/2000/svg"');
    expect(fallback).toContain('viewBox="0 0 900 1600"');
  });
}

checkOverlay(payback);
checkOverlay(split);
checkOverlay(table);
checkOverlay(benchmark);
checkOverlay(pipeline);
checkOverlay(rail);
