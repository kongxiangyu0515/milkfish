import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { schema, src } from "./catalog.mjs";

const { values } = parseArgs({
  options: Object.fromEntries(["category", "id", "name", "name-zh"].map(k => [k, { type: "string" }])),
});
const { category, id, name, "name-zh": nameZh } = values;
if (!category || !id || !name || !nameZh) {
  throw new Error('Usage: npm run new:effect -- --category overlays --id title-slide --name "Title Slide" --name-zh "标题滑入"');
}

const spec = schema.EffectSpecSchema.parse({
  id, category, name, nameZh, version: "1.0.0",
  summary: "A centered title rises into view and fades away.", summaryZh: "标题上移至中央，停留后淡出。",
  useCases: ["Chapter opening"], tags: ["scene-titles", "role-hook", "标题与字幕", "title"],
  supportedAspectRatios: schema.AspectRatioSchema.options, defaultAspectRatio: "16:9",
  timing: {
    fps: 30, enterMs: 400, holdMs: 1200, exitMs: 400, defaultDurationMs: 2000,
    minDurationMs: 800, maxDurationMs: 10000, stretchMode: "hold",
    stretchNote: "Keep entrance and exit at 400 ms each. Allocate the remainder to the hold.",
  },
  motionBeats: [
    { phase: "enter", atPercent: 0, description: "Start invisible at 56% frame height.", easing: "easeOutCubic" },
    { phase: "hold", atPercent: 20, description: "Rest at center, fully opaque.", easing: "linear" },
    { phase: "exit", atPercent: 80, description: "Fade to zero opacity in place.", easing: "linear" },
  ],
  paramFields: [{ key: "title", type: "string", label: "Title", labelZh: "标题", description: "Centered heading", defaultValue: name }],
  defaultParams: { title: name },
  aiDescription: "Use bg for the canvas and inkPrimary for centered text at 6% frame height. Rise by 6% of height while fading in, hold, then fade out.",
});

const methods = {
  jianying: "Add a text track with position and opacity keyframes.",
  "after-effects": "Center a text layer and animate Position and Opacity.",
  remotion: "Drive translateY and opacity from useCurrentFrame() and fps.",
  chatcut: "Place a title overlay and set vertical offset and alpha on its timeline.",
};
const adapters = Object.fromEntries(Object.entries(methods).map(([tool, method]) => [tool, {
  tool, summary: spec.summary,
  steps: [method, "Ease upward from 56% to 50% height as opacity rises to 100% over 400 ms.",
    "Hold until 400 ms before the end, then fade to 0%."],
  keyParameters: { enterMs: 400, exitMs: 400, offsetPercent: 6 },
}]));
const json = data => JSON.stringify(data, null, 2);
const files = {
  "spec.json": json(spec),
  "adapters.json": json(adapters),
  "schema.ts": `import { z } from "zod";
import metadata from "./spec.json";

export const paramsSchema = z.object({ title: z.string() });
export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(metadata.defaultParams);`,
  "Preview.tsx": `import { easeOutCubic, resolvePhaseProgress } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import type { Params } from "./schema";

export function Preview({ timeMs, durationMs, timing, aspectRatio, palette, params, className }: EffectPreviewProps<Params>) {
  const { width, height, viewBox } = getViewport(aspectRatio);
  const { enterProgress, exitProgress } = resolvePhaseProgress(timeMs, durationMs, timing);
  const rise = easeOutCubic(enterProgress);
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} className={className}>
      <rect width={width} height={height} fill={palette.tokens.bg} />
      <text x={width / 2} y={height * (0.56 - 0.06 * rise)} textAnchor="middle" dominantBaseline="middle"
        fontSize={height * 0.06} fill={palette.tokens.inkPrimary} opacity={rise * (1 - exitProgress)}>
        {params.title}
      </text>
    </svg>
  );
}

export default Preview;`,
  "index.ts": `import type { EffectModule } from "../../../core";
import metadata from "./spec.json";
import recipes from "./adapters.json";
import { Preview } from "./Preview";
import { paramsSchema, defaultParams, type Params } from "./schema";

export const spec = metadata as EffectModule<Params>["spec"];
export const adapters = recipes as EffectModule<Params>["adapters"];
export { Preview, paramsSchema, defaultParams };
export type { Params };
export const effectModule: EffectModule<Params> = { spec, adapters, paramsSchema, defaultParams, Preview };
export default effectModule;`,
};

const parent = join(src, "effects", category);
const dir = join(parent, id);
mkdirSync(parent, { recursive: true });
mkdirSync(dir);
for (const [file, contents] of Object.entries(files)) writeFileSync(join(dir, file), contents + "\n", { flag: "wx" });
console.log("Created " + dir + ". Customize the files, then run npm run build:registry.");
