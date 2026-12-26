import { z } from "zod";
import { AssetLibrarySchema, resolveOverlay, effectGroup } from "./assets";
import { id, localized, ms } from "./common";
import { AspectRatioSchema, EffectCategoryIdSchema, EffectRegistryEntrySchema } from "./effect";
import { PaletteSpecSchema } from "./palette";

export const CategoryMetaSchema = z.object({
  id: EffectCategoryIdSchema, ...localized, effectCount: z.number().int().nonnegative(),
}).strict();

export const StoryboardTemplateShotSchema = z.object({
  effectId: id, durationMs: ms.positive().optional(),
  params: z.record(z.unknown()).optional(), note: z.string().optional(),
}).strict();

export const StoryboardTemplateSchema = z.object({
  id, ...localized,
  vertical: z.enum(["finance", "product-comparison", "screen-demo", "ai-creator", "general"]),
  recommendedPaletteId: id, recommendedAspectRatio: AspectRatioSchema,
  shots: z.array(StoryboardTemplateShotSchema).min(1),
}).strict();
export type StoryboardTemplateShot = z.infer<typeof StoryboardTemplateShotSchema>;
export type StoryboardTemplate = z.infer<typeof StoryboardTemplateSchema>;

const v1 = z.object({
  schemaVersion: z.literal("1.0.0"), generatedAt: z.string().datetime({ offset: true }),
  categories: z.array(CategoryMetaSchema), palettes: z.array(PaletteSpecSchema),
  effects: z.array(EffectRegistryEntrySchema),
}).strict();
const v2 = v1.extend({ schemaVersion: z.literal("2.0.0"), assets: AssetLibrarySchema.optional(), templates: z.array(StoryboardTemplateSchema) }).strict();

export type RegistrySnapshotV1 = z.infer<typeof v1>;
export type RegistrySnapshotV2 = z.infer<typeof v2>;
export type RegistrySnapshotInput = RegistrySnapshotV1 | RegistrySnapshotV2;
export type NormalizedRegistrySnapshot = RegistrySnapshotV2;

function checkSnapshot(snapshot: RegistrySnapshotInput, ctx: z.RefinementCtx) {
  const { effects, palettes, categories } = snapshot;
  for (const [path, ids] of Object.entries({
    templates: snapshot.schemaVersion === "2.0.0" ? snapshot.templates.map(t => t.id) : [],
    effects: effects.map(e => e.spec.id), palettes: palettes.map(p => p.id), categories: categories.map(c => c.id),
  })) {
    if (new Set(ids).size !== ids.length) ctx.addIssue({ code: "custom", path: [path], message: "Duplicate IDs" });
  }
  if (snapshot.schemaVersion === "2.0.0" && snapshot.assets) {
    const a = snapshot.assets;
    const indexed = new Set(a.semanticIndex.map(x => x.domain + "/" + x.id));
    const expected = [...effects.map(x => "effects/" + x.spec.id), ...a.typography.map(x => "typography/" + x.id),
      ...a.stickers.map(x => "stickers/" + x.id)];
    if (expected.length !== a.semanticIndex.length || expected.some(key => !indexed.has(key))) {
      ctx.addIssue({ code: "custom", message: "Incomplete semantic index" });
    }
    for (const items of [a.typography, a.stickers, a.recipes, a.taxonomy]) {
      if (new Set(items.map(x => x.id)).size !== items.length) ctx.addIssue({ code: "custom", message: "Duplicate asset ID within domain" });
    }
    for (const { spec } of effects) {
      if (spec.tags.filter(t => t.startsWith("scene-")).length !== 1 ||
          !a.taxonomy.some(g => g.domain === "effects" && g.id === effectGroup(spec))) {
        ctx.addIssue({ code: "custom", message: "Invalid scene tag for " + spec.id });
      }
    }
    for (const recipe of a.recipes) for (const { binding } of recipe.rules) {
      if (!effects.some(e => e.spec.id === binding.effectId)) ctx.addIssue({ code: "custom", message: "Unknown effect in " + recipe.id });
      try { if (binding.overlay) resolveOverlay(binding.overlay, a); }
      catch (error) { ctx.addIssue({ code: "custom", message: recipe.id + ": " + String(error) }); }
    }
  }
  for (const c of categories) {
    if (effects.filter(e => e.spec.category === c.id).length !== c.effectCount) {
      ctx.addIssue({ code: "custom", message: "Incorrect effect count for " + c.id });
    }
  }
  for (const e of effects) {
    if (!categories.some(c => c.id === e.spec.category)) ctx.addIssue({ code: "custom", message: "Missing category " + e.spec.category });
  }
}

export const RegistrySnapshotV1Schema = v1.superRefine(checkSnapshot);
export const RegistrySnapshotV2Schema = v2.superRefine(checkSnapshot);
export const RegistrySnapshotSchema = z.discriminatedUnion("schemaVersion", [v1, v2]).superRefine(checkSnapshot);

export function normalizeRegistrySnapshot(input: RegistrySnapshotInput): NormalizedRegistrySnapshot {
  const snapshot = RegistrySnapshotSchema.parse(input);
  return snapshot.schemaVersion === "2.0.0" ? snapshot : { ...snapshot, schemaVersion: "2.0.0", templates: [] };
}

export function projectRegistryV1(snapshot: RegistrySnapshotInput): RegistrySnapshotV1 {
  const { generatedAt, categories, palettes, effects } = snapshot;
  return { schemaVersion: "1.0.0", generatedAt, categories, palettes, effects };
}

export type CategoryMeta = z.infer<typeof CategoryMetaSchema>;
export type RegistrySnapshot = z.infer<typeof RegistrySnapshotSchema>;
