import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { require as loadTs } from "tsx/cjs/api";
import { tsImport } from "tsx/esm/api";

export const schema = await tsImport("@milkfish/schema", import.meta.url);
export const src = fileURLToPath(new URL("../src/", import.meta.url));
const read = path => JSON.parse(readFileSync(path, "utf8"));
const dirs = path => existsSync(path) ? readdirSync(path, { withFileTypes: true })
  .filter(d => d.isDirectory()).map(d => d.name).sort() : [];

// WCAG 2.1 relative luminance for schema-validated six-digit sRGB colors.
function luminance(hex) {
  const [r, g, b] = [1, 3, 5].map(offset => {
    const channel = parseInt(hex.slice(offset, offset + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function lintCatalog(lintPreview = () => {}) {
  const catalog = snapshot(lintPreview);
  for (const { id, tokens } of catalog.palettes) {
    const ink = luminance(tokens.inkPrimary);
    for (const key of ["surface", "bg"]) {
      const background = luminance(tokens[key]);
      const ratio = (Math.max(ink, background) + 0.05) / (Math.min(ink, background) + 0.05);
      if (ratio < 4.5) {
        throw new Error(`${id}: inkPrimary vs ${key} contrast ${ratio.toFixed(4)}:1 is below 4.5:1`);
      }
    }
  }
  return catalog;
}

export function snapshot(lintPreview) {
  const paletteDir = join(src, "palettes");
  const palettes = readdirSync(paletteDir).filter(f => f.endsWith(".json")).sort().map(file => {
    const palette = schema.PaletteSpecSchema.parse(read(join(paletteDir, file)));
    if (file !== palette.id + ".json") throw new Error("Mismatched palette filename: " + file);
    return palette;
  }).sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  const root = join(src, "effects");
  const effects = [];
  for (const category of dirs(root)) {
    if (category === "__tests__") continue;
    for (const id of dirs(join(root, category))) {
      const dir = join(root, category, id);
      const required = ["spec.json", "adapters.json", "index.ts"];
      if (lintPreview) required.push("schema.ts", "Preview.tsx");
      const missing = required.filter(f => !existsSync(join(dir, f)));
      if (missing.length) {
        if (lintPreview) throw new Error(dir + " missing " + missing.join(", "));
        continue;
      }
      const spec = read(join(dir, "spec.json"));
      if (spec.id !== id || spec.category !== category) throw new Error("Mismatched metadata: " + dir);
      const sourcePath = `packages/catalog/src/effects/${category}/${id}`;
      const result = schema.EffectRegistryEntrySchema.safeParse({
        spec, sourcePath, adapters: read(join(dir, "adapters.json")),
      });
      if (!result.success) throw new Error(sourcePath + ": " + result.error.message);
      effects.push(result.data);
      lintPreview?.(join(dir, "Preview.tsx"));
      if (lintPreview) {
        const { paramsSchema } = loadTs(join(dir, "schema.ts"), import.meta.url);
        paramsSchema.parse(spec.defaultParams);
        const code = readFileSync(join(dir, "Preview.tsx"), "utf8");
        if (!/\bresolvePhaseProgress\s*\(/.test(code)) throw Error(id + ": missing phase timing");
      }
    }
  }
  const categories = schema.CATEGORY_DEFINITIONS.map(c => ({
    ...c, effectCount: effects.filter(e => e.spec.category === c.id).length,
  }));
  const templateDir = join(src, "templates");
  const files = existsSync(templateDir) ? readdirSync(templateDir) : [];
  const templates = files.filter(file => file.endsWith(".json")).sort().map(file => {
    const source = read(join(templateDir, file));
    // Resolve authoring aliases and explicit fallbacks before strict v2 validation.
    if (source?.vertical === "product-spec") source.vertical = "product-comparison";
    if (source?.vertical === "talking-head") source.vertical = "general";
    if (Array.isArray(source?.shots)) {
      for (const shot of source.shots) {
        if (shot?.fallbackEffectId === undefined) continue;
        const { effectId } = schema.StoryboardTemplateShotSchema.shape;
        effectId.parse(shot.effectId);
        effectId.parse(shot.fallbackEffectId);
        if (!effects.some(e => e.spec.id === shot.effectId)) shot.effectId = shot.fallbackEffectId;
        delete shot.fallbackEffectId;
      }
    }
    const template = schema.StoryboardTemplateSchema.parse(source);
    if (file !== template.id + ".json") throw new Error("Mismatched template filename: " + file);
    return template;
  }).sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

  function assetsIn(domain) {
    const dir = join(src, domain);
    return (existsSync(dir) ? readdirSync(dir) : []).sort().map(file => {
      const item = read(join(dir, file));
      if (file !== item.id + ".json") throw Error("Mismatched asset filename: " + file);
      // Older packs predate the selection-dictionary fields; normalize them centrally.
      return domain === "recipes" ? item : schema.withAssetDirection(item, domain);
    });
  }
  const typography = assetsIn("typography");
  const stickers = assetsIn("stickers");
  const semanticIndex = [
    ...effects.map(({ spec }) => ({
      domain: "effects", id: spec.id, intentTags: [...spec.tags, spec.nameZh, ...spec.useCases],
      editorialRoles: spec.tags.filter(t => t.startsWith("role-")).map(t => t.slice(5)),
      recommendedDurationMs: spec.timing.defaultDurationMs, safeArea: 0.06,
      defaultSlot: spec.tags.find(t => t.startsWith("slot-"))?.slice(5) ?? "canvas",
      paramHints: Object.fromEntries(spec.paramFields.map(f => [f.key, f.labelZh + " · " + f.description])),
    })),
    ...typography.map(({ id, tags, group, family, scenario, recommendedDurationMs, slots }) => ({
      domain: "typography", id, intentTags: [...tags, family, ...scenario.split(/[、，,]/)],
      editorialRoles: group === "caption" ? ["quote"] : tags.includes("数字") ? ["metric", "emphasis"] : ["hook", "impact"],
      recommendedDurationMs, safeArea: 0.06, defaultSlot: "lower-third",
      paramHints: { ...slots, text: slots.text ?? "取标注短句，最多 18 个 UTF-16 单元" },
    })),
    ...stickers.map(({ id, tags, group, family, scenario, recommendedDurationMs, slots }) => ({
      domain: "stickers", id, intentTags: [...tags, family, ...scenario.split(/[、，,]/)],
      editorialRoles: group === "focus" ? ["focus"] : ["focus", group],
      recommendedDurationMs, safeArea: 0.06, defaultSlot: "upper-right",
      paramHints: { ...slots, vector: slots.vector ?? "按主体边缘选择方向和旋转，保持安全边距" },
    })),
  ];
  const registry = schema.RegistrySnapshotV2Schema.parse({
    assets: { taxonomy: schema.TAXONOMY, semanticIndex, typography, stickers, recipes: assetsIn("recipes") },
    schemaVersion: "2.0.0", templates, generatedAt: new Date().toISOString(), categories, palettes, effects,
  });
  for (const recipe of registry.assets.recipes) for (const { binding } of recipe.rules) {
    if (!binding.params) continue;
    const { spec } = effects.find(e => e.spec.id === binding.effectId);
    const { paramsSchema } = loadTs(join(root, spec.category, spec.id, "schema.ts"), import.meta.url);
    const params = paramsSchema.parse({ ...spec.defaultParams, ...binding.params });
    schema.checkParamKeys(binding.params, params, recipe.id);
  }
  for (const template of registry.templates) {
    try {
      const board = schema.expandStoryboardTemplate(template, registry);
      for (const shot of schema.compileStoryboard(board, registry).resolvedShots) {
        const { category, id } = shot.effect;
        const { paramsSchema } = loadTs(join(root, category, id, "schema.ts"), import.meta.url);
        const result = paramsSchema.safeParse(shot.mergedParams);
        if (!result.success) throw new Error(`${shot.shotId} (${id}) invalid params: ${result.error.message}`);
      }
    } catch (error) {
      throw new Error(`Template ${template.id}: ${error.message}`, { cause: error });
    }
  }
  return registry;
}
