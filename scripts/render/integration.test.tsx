import { describe, expect, it } from "vitest";
import { PaletteSpecSchema } from "@milkfish/schema";
import { THEME_KIT_IDS, toLegacyPaletteSpec } from "@milkfish/visual-kit";
import {
  generateWizardStoryboard, insuranceExample, SRT_EXAMPLE, WIZARD_DOMAINS, WIZARD_SKINS,
} from "../../apps/web/src/lib/wizard";
import { artwork, productionBoard } from "./art";

describe("workspace handoffs", () => {
  it.each(THEME_KIT_IDS)("validates the %s palette bridge against the shared schema", id => {
    expect(PaletteSpecSchema.parse(toLegacyPaletteSpec(id)).id).toBe(id);
  });

  const examples = WIZARD_DOMAINS.map(domain => ({
    title: domain.exampleTitle, domain, script: domain.exampleScript,
  }));
  const finance = WIZARD_DOMAINS.find(domain => domain.id === "finance-insurance")!;
  examples.push(
    { title: "SRT", domain: finance, script: SRT_EXAMPLE },
    { title: "Annotated", domain: finance, script: insuranceExample },
  );
  it.each(examples)("renders the downloaded $title wizard board", ({ title, domain, script }) => {
    const skin = WIZARD_SKINS.find(skin => skin.id === domain.defaultSkinId)!;
    const board = generateWizardStoryboard({
      script, title, domainId: domain.id, paletteId: skin.paletteId, aspectRatio: "9:16", fps: 30,
    });
    // Exercise the JSON file boundary, without preview-time parameter merging.
    const timeline = productionBoard(JSON.parse(JSON.stringify(board)));
    expect(timeline.resolvedShots.length).toBeGreaterThan(0);
    expect(timeline.resolvedShots).toHaveLength(board.shots.length);
    for (const shot of timeline.resolvedShots) {
      const svg = artwork(shot, shot.durationMs / 2);
      expect(svg).toContain("<text");
      expect(svg).not.toMatch(/NaN|Infinity|参数无效|口播人物/);
    }
  });
});
