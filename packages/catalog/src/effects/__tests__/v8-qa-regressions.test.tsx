import React from "react";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PaletteSpecSchema } from "@milkfish/schema";
import { REGISTRY, getEffectModule } from "../../index";
import neutral from "../../palettes/wireframe-neutral.json";

// Regression lock for the Antigravity QA findings on the V8 mega merge:
//   P1-1: static <clipPath> ids collided when four contact-sheet frames shared one DOM.
//   P1-2: financial promise wording ("保证收益" / "guaranteed-return") slipped into copy.
// One test guards both so a future pack cannot reintroduce either defect.

const SRC = fileURLToPath(new URL("../../", import.meta.url));
const REPO = fileURLToPath(new URL("../../../../../", import.meta.url));
const palette = PaletteSpecSchema.parse(neutral);
const FRAMES = [0, 0.3, 0.7, 1] as const;

// Pre-340236b assets already carried promise wording; the QA review logged them as
// non-blocking debt (P2 #2). They stay the only exemption so any new hit fails here.
const LEGACY_PROMISE_DEBT = new Set(["data-viz/analogy-columns", "data-viz/guaranteed-split-bar"]);

const BANNED = [
  /保本保息/, /稳赚不赔/, /(?<!非)保证收益/, /保本/, /无风险/, /刚性兑付/,
  /(?<!non-)\bguaranteed\s+returns?\b/i, /(?:^|[^-\w])guaranteed-return/i, /\brisk-free\b/i,
];

function effectFiles() {
  const files: string[] = [];
  for (const category of readdirSync(join(SRC, "effects"), { withFileTypes: true })) {
    if (!category.isDirectory() || category.name === "__tests__") continue;
    for (const effect of readdirSync(join(SRC, "effects", category.name), { withFileTypes: true })) {
      if (!effect.isDirectory()) continue;
      if (LEGACY_PROMISE_DEBT.has(category.name + "/" + effect.name)) continue;
      for (const name of ["spec.json", "adapters.json"]) {
        const path = join(SRC, "effects", category.name, effect.name, name);
        if (existsSync(path)) files.push(path);
      }
    }
  }
  return files;
}

function flatFiles(dir: string) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true })
    .filter(entry => entry.isFile() && entry.name.endsWith(".json"))
    .map(entry => join(dir, entry.name));
}

function violations() {
  const files = [
    ...flatFiles(join(SRC, "recipes")),
    ...flatFiles(join(SRC, "typography")),
    ...flatFiles(join(SRC, "stickers")),
    ...flatFiles(join(SRC, "palettes")),
    ...flatFiles(join(SRC, "templates")),
    ...effectFiles(),
    join(REPO, "apps/web/src/lib/catalog-assets-en.ts"),
  ];
  const hits: string[] = [];
  for (const file of files) {
    const code = readFileSync(file, "utf8");
    for (const pattern of BANNED) {
      const match = pattern.exec(code);
      if (match) hits.push(file.slice(REPO.length).replace(/\\/g, "/") + " -> " + match[0]);
    }
  }
  return { files, hits };
}

describe("V8 QA regressions", () => {
  it("keeps SVG ids unique across four contact-sheet frames and copy free of promise wording", () => {
    // P1-1: every effect renders four frames into one document; clipPath/gradient ids
    // must be per-instance (useId) instead of static, or frame 2-4 inherit frame 0 masks.
    const html = renderToStaticMarkup(
      <>
        {REGISTRY.effects.flatMap(({ spec }) => {
          const { Preview } = getEffectModule(spec.id)!;
          return FRAMES.map((progress, frame) => (
            <Preview
              key={spec.id + "-" + frame}
              timeMs={progress * spec.timing.defaultDurationMs}
              durationMs={spec.timing.defaultDurationMs}
              aspectRatio="16:9"
              params={spec.defaultParams}
              timing={spec.timing}
              palette={palette}
            />
          ));
        })}
      </>,
    );
    const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map(match => match[1]!);
    expect(ids.length).toBeGreaterThan(0);
    const collisions = ids.filter((id, index) => ids.indexOf(id) !== index);
    expect(collisions).toEqual([]);

    // P1-2: no financial promise wording in catalog copy or its English mirror.
    const { files, hits } = violations();
    expect(files.length).toBeGreaterThan(500);
    expect(hits).toEqual([]);

    // The flagged recipe now states the split explicitly instead of promising returns.
    const recipe = readFileSync(join(SRC, "recipes/rcp2-policy-read.json"), "utf8");
    expect(recipe).toContain("保证与非保证拆分演示");
    const english = readFileSync(join(REPO, "apps/web/src/lib/catalog-assets-en.ts"), "utf8");
    expect(english).toContain("guaranteed vs. non-guaranteed split demo");
  });
});