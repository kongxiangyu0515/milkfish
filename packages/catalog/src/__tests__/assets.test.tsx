import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, it, expect } from "vitest";
import { RegistrySnapshotV2Schema, StickerSchema, TypographySchema } from "@milkfish/schema";
import { REGISTRY, getEffectModule, OverlayArt } from "../index";

const { effects, palettes, assets } = REGISTRY;
const { typography, stickers } = assets!;
describe("all directory-registered assets", () => {
  it.each(effects.map(e => e.spec))("$id renders deterministic SVG at five scrub positions", spec => {
    const { Preview } = getEffectModule(spec.id)!;
    for (const aspectRatio of spec.supportedAspectRatios) {
      const durationMs = spec.timing.defaultDurationMs;
      for (const progress of [0, 0.3, 0.5, 0.7, 1]) {
        const render = () => renderToStaticMarkup(<Preview timeMs={progress * durationMs} durationMs={durationMs}
          aspectRatio={aspectRatio} params={spec.defaultParams} timing={spec.timing} palette={palettes[0]!} />);
        const frame = render();
        expect(frame.startsWith("<svg")).toBe(true);
        expect(frame).not.toMatch(/NaN|Infinity|<script|<foreignObject|<image/);
        expect(frame === render()).toBe(true);
      }
    }
  });
  for (const item of [...typography, ...stickers]) {
    it(item.id + " uses only palette paints and escapes text", () => {
      for (const palette of palettes) {
        const overlay = "vector" in item ? { sticker: item } : { typography: item, text: "<script>" };
        const render = () => renderToStaticMarkup(<OverlayArt overlay={overlay} palette={palette} sample />);
        const svg = render();
        expect(svg).toBe(render());
        expect(svg).not.toMatch(/<script|NaN|Infinity/);
        for (const [, paint] of svg.matchAll(/(?:fill|stroke)="([^"]+)"/g)) {
          expect(["none", ...Object.values(palette.tokens)]).toContain(paint);
        }
      }
    });
  }
  it("rejects dangling taxonomy, unsafe shapes, literal colors and incomplete indices", () => {
    expect(StickerSchema.safeParse({ ...stickers[0], vector: { ...stickers[0]!.vector, shape: "<path/>" } }).success).toBe(false);
    expect(TypographySchema.safeParse({ ...typography[0], textStyle: { ...typography[0]!.textStyle, fill: "red" } }).success).toBe(false);
    for (const patch of [{ taxonomy: [] }, { semanticIndex: assets!.semanticIndex.slice(1) }]) {
      expect(RegistrySnapshotV2Schema.safeParse({ ...REGISTRY, assets: { ...assets, ...patch } }).success).toBe(false);
    }
  });
});
