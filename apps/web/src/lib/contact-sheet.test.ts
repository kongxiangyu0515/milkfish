import { createRequire } from "node:module";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { getEffectModule } from "@milkfish/catalog";
import { REGISTRY } from "@milkfish/catalog/registry";
import { ContactSheet } from "../components/EffectInspector";
import { collectContactSheetSvgs } from "./contact-sheet";

// Vitest runs in Node. Parse the inspector's actual HTML with Next's bundled parser.
const { parse } = createRequire(import.meta.url)(
  "next/dist/compiled/node-html-parser",
) as {
  parse(html: string): HTMLElement;
};
const { effects, palettes } = REGISTRY;
// React useId() encodes tree position, so a preview rendered inside the
// contact-sheet grid gets different SVG ids than the same preview rendered
// standalone. Canonicalize ids in document order before comparing markup.
function canonicalizeSvgIds(markup: string): string {
  const ids = Array.from(markup.matchAll(/\sid="([^"]+)"/g), (m) => m[1]!);
  const canonical = (id: string) => {
    const index = ids.indexOf(id);
    return index === -1 ? id : `__svg_id_${index}`;
  };
  return markup
    .replace(/\sid="([^"]+)"/g, (_, id: string) => ` id="${canonical(id)}"`)
    .replace(/url\(#([^)]+)\)/g, (_, id: string) => `url(#${canonical(id)})`)
    .replace(/href="#([^"]+)"/g, (_, id: string) => `href="#${canonical(id)}"`);
}
const clipped = effects.filter(({ spec }) => {
  const { Preview } = getEffectModule(spec.id)!;
  const html = renderToStaticMarkup(createElement(Preview, {
    aspectRatio: spec.defaultAspectRatio,
    palette: palettes[0]!,
    params: spec.defaultParams,
    timing: spec.timing,
    durationMs: spec.timing.defaultDurationMs,
    timeMs: 0,
  }));
  return parse(html).querySelector("svg svg[overflow=hidden]");
}).map(({ spec }) => spec.id);

describe("EffectInspector contact sheet", () => {
  it("includes nested SVG clipping cases from the registry", () => {
    expect(clipped).not.toEqual([]);
  });
  for (const { spec } of effects) {
    it.each(spec.supportedAspectRatios)(
      spec.id + " selects four ordered roots at %s",
      (aspectRatio) => {
        const { id, timing } = spec;
        const { Preview, paramsSchema } = getEffectModule(id)!;
        const durationMs = timing.defaultDurationMs;
        const preview = {
          aspectRatio,
          timing,
          durationMs,
          palette: palettes[0]!,
          params: paramsSchema.parse(spec.defaultParams),
        };
        const html = renderToStaticMarkup(
          createElement(ContactSheet, { id, preview, disabled: false }),
        );
        const sheet = parse(html).querySelector<HTMLElement>(".frames")!;
        const roots = collectContactSheetSvgs(sheet);
        expect(roots).toHaveLength(4);
        expect(new Set(roots).size).toBe(4);
        [0, 30, 70, 100].forEach((percent, index) => {
          const timeMs = Math.round((durationMs * percent) / 100);
          const frame = sheet.querySelectorAll(":scope > div")[index]!;
          const root = roots[index]!;
          expect(root).toBe(frame.querySelector("svg"));
          expect(frame.querySelector("code")!.textContent).toBe(
            percent + "% · " + timeMs + "ms",
          );
          const standalone = renderToStaticMarkup(
            createElement(Preview, { ...preview, timeMs }),
          );
          expect(canonicalizeSvgIds(root.outerHTML)).toBe(
            canonicalizeSvgIds(parse(standalone).querySelector("svg")!.outerHTML),
          );
          if (clipped.includes(id)) {
            const clips = root.querySelectorAll('svg[overflow="hidden"]');
            expect(clips.length).toBeGreaterThan(0);
            expect(clips.length).toBe(standalone.match(/<svg\b/g)!.length - 1);
          }
        });
      },
    );
  }
  it.each(["", "<div><svg></svg></div>", "<svg></svg><svg></svg>"])(
    "rejects an invalid frame host containing %j",
    (contents) => {
      const host = (body: string) =>
        "<div data-contact-frame-host>" + body + "</div>";
      expect(() =>
        collectContactSheetSvgs(
          parse(host(contents) + host("<svg></svg>").repeat(3)),
        ),
      ).toThrow("one SVG root");
    },
  );
});
