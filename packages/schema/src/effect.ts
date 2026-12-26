import { z } from "zod";
import { id, text } from "./common";
import { TimingModelSchema, phase } from "./timing";

export const AspectRatioSchema = z.enum(["16:9", "9:16", "1:1"]);
export const EffectCategoryIdSchema = z.enum(["talking-head", "data-viz", "transitions", "overlays"]);
export const TargetToolIdSchema = z.enum(["jianying", "after-effects", "remotion", "chatcut"]);

export const CATEGORY_DEFINITIONS = [
  { id: "talking-head", name: "Talking Head", nameZh: "口播包装",
    description: "Frame a speaker with titles, keywords and lower thirds.", descriptionZh: "用标题、关键词和人物条突出讲述重点。" },
  { id: "data-viz", name: "Data Visualization", nameZh: "数据图表",
    description: "Animate comparisons, metrics and processes.", descriptionZh: "通过动态图表展示对比、指标和流程。" },
  { id: "transitions", name: "Transitions", nameZh: "转场",
    description: "Connect scenes with wipes and camera moves.", descriptionZh: "用遮罩和镜头运动衔接场景。" },
  { id: "overlays", name: "Overlays", nameZh: "信息叠加",
    description: "Guide viewers with chapters, progress and lists.", descriptionZh: "用章节、进度和列表引导观看。" },
] as const;

const field = z.object({
  key: text, label: text, labelZh: text, description: text,
  type: z.enum(["string", "number", "boolean", "enum", "string-list", "data-series"]),
  defaultValue: z.unknown().refine(v => v !== undefined, "Missing defaultValue"),
  min: z.number().optional(), max: z.number().optional(), step: z.number().positive().optional(),
  options: z.array(z.object({ value: z.string(), label: text, labelZh: text.optional() }).strict()).optional(),
}).strict();

export type ParamFieldMeta = Omit<z.infer<typeof field>, 'defaultValue'> & { defaultValue: unknown };
export const ParamFieldMetaSchema = field as z.ZodType<ParamFieldMeta>;

export const MotionBeatSchema = z.object({
  phase, atPercent: z.number().min(0).max(100), description: text, easing: text,
}).strict();

export const AdapterRecipeSchema = z.object({
  tool: TargetToolIdSchema, summary: text, steps: z.array(text).min(1),
  keyParameters: z.record(z.union([z.string(), z.number().finite(), z.boolean()])),
}).strict();

export const EffectSpecSchema = z.object({
  id, version: z.string().regex(/^\d+\.\d+\.\d+(?:-[\w.-]+)?(?:\+[\w.-]+)?$/),
  name: text, nameZh: text, category: EffectCategoryIdSchema, summary: text, summaryZh: text,
  useCases: z.array(text), tags: z.array(text),
  supportedAspectRatios: z.array(AspectRatioSchema).min(1), defaultAspectRatio: AspectRatioSchema,
  timing: TimingModelSchema, motionBeats: z.array(MotionBeatSchema).min(1),
  paramFields: z.array(ParamFieldMetaSchema), defaultParams: z.record(z.unknown()), aiDescription: text,
}).strict().refine(s => s.supportedAspectRatios.includes(s.defaultAspectRatio), "Unsupported default aspect ratio");

const recipe = (tool: TargetToolId) => AdapterRecipeSchema.refine(r => r.tool === tool, "Expected " + tool);
export const EffectRegistryEntrySchema = z.object({
  spec: EffectSpecSchema, sourcePath: text,
  adapters: z.object({
    jianying: recipe("jianying"), "after-effects": recipe("after-effects"),
    remotion: recipe("remotion"), chatcut: recipe("chatcut"),
  }).strict(),
}).strict();

export type AspectRatio = z.infer<typeof AspectRatioSchema>;
export type EffectCategoryId = z.infer<typeof EffectCategoryIdSchema>;
export type TargetToolId = z.infer<typeof TargetToolIdSchema>;

export type MotionBeat = z.infer<typeof MotionBeatSchema>;
export type AdapterRecipe = z.infer<typeof AdapterRecipeSchema>;
export type EffectSpec = z.infer<typeof EffectSpecSchema>;
export type EffectRegistryEntry = z.infer<typeof EffectRegistryEntrySchema>;

// Zod objects can silently strip unknown keys, including inside arrays of rows.
export function checkParamKeys(input: unknown, parsed: unknown, path: string) {
  if (!input || typeof input !== "object") return;
  for (const [key, value] of Object.entries(input)) {
    const field = path + "." + key;
    if (!parsed || typeof parsed !== "object" || !Object.hasOwn(parsed, key)) {
      throw Error("未知参数 Unknown parameter · " + field);
    }
    checkParamKeys(value, (parsed as Record<string, unknown>)[key], field);
  }
}
