import { getParamsSchema } from "@milkfish/catalog/params";
import { comparison, metricFact } from "./facts";
import { z } from "zod";
import {
  BeatIntentSchema, BindingSchema, directionFields, checkParamKeys, StoryboardSpecSchema, compileStoryboard,
  type RegistrySnapshotV2,
} from "@milkfish/schema";

const fraction = z.number().min(0).max(1);
const box = z.object({ x: fraction, y: fraction, width: fraction, height: fraction }).strict()
  .refine(b => b.x + b.width <= 1 && b.y + b.height <= 1);
const data = z.array(z.object({ label: z.string().min(1), value: z.number().finite() }).strict());
export const VideoAnalysisInputSchema = z.object({
  mediaUri: z.string().min(1), durationMs: z.number().finite().positive(),
  fps: z.number().finite().positive(), transcript: z.string().optional(),
}).strict();
export type VideoAnalysisInput = z.infer<typeof VideoAnalysisInputSchema>;
export const ScriptBeatSchema = z.object({
  id: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/), text: z.string().trim().min(1),
  ...directionFields,
  annotation: z.string().trim().min(1).describe("短花字、单个数字，或用 | 分隔的 指标=数值 / 概念=比喻=风险").optional(),
  intent: BeatIntentSchema.or(z.literal("none")), startMs: z.number().finite().nonnegative(), endMs: z.number().finite().positive(),
  binding: BindingSchema.optional(), overlay: BindingSchema.shape.overlay,
  analysis: z.object({
    safeAreas: z.array(box), subjects: z.array(box), wordsPerMinute: z.number().finite().nonnegative(),
    pausesMs: z.array(z.number().finite().nonnegative()), emotion: z.string(), densityPeak: fraction,
    entities: z.array(z.string()), data,
  }).strict().optional(),
}).strict().refine(b => b.endMs > b.startMs, "Invalid script interval");
export type ScriptBeat = z.infer<typeof ScriptBeatSchema>;
// One timed sentence per line. The optional suffix carries only the display copy.
export function parseAnnotatedScript(source: string): ScriptBeat[] {
  return source.trim().split(/\r?\n/).filter(line => line.trim()).map((line, i) => {
    const result = /^(\d+)\s*-\s*(\d+)\s+([a-z]+)\s+(.+?)(?:\s+\/\/\s+(.+))?$/.exec(line.trim());
    if (!result) throw Error("第 " + (i + 1) + " 行需要 起始毫秒-结束毫秒 意图 文稿 // 批注");
    const [, start, end, intent, text, annotation] = result;
    return ScriptBeatSchema.parse({ id: "line-" + (i + 1), startMs: Number(start), endMs: Number(end),
      text, intent, annotation });
  });
}

export const insuranceExample = [
  "0-2100 impact 你看懂这张演示表了吗？ // 先别只看数字！",
  "2100-4800 metric 这份模拟表中，30年预期收益是6.49%。",
  "4800-10000 overview 再看两个时间点和回本年份。 // 30年预期=6.49%|第20年累计=12万|第30年累计=28万|回本时间=第9年",
  "10000-16500 analogy 用三个比喻拆解港险分红，以下仅为示意。 // 保证收益=每月工资=固定保证|年度分红=年终奖=发放后落袋|终期分红=股票=波动可回撤",
].join("\n");

export const PlanInputSchema = z.object({
  beats: z.array(ScriptBeatSchema).min(1), recipeId: z.string().min(1).default("evidence-first"),
  settings: StoryboardSpecSchema.innerType().omit({ shots: true }),
}).strict();

export interface VideoAnalyzer {
  analyze(input: VideoAnalysisInput): Promise<ScriptBeat[]>;
}
export type EditorialRule = (beat: ScriptBeat, registry: RegistrySnapshotV2) =>
  z.infer<typeof BindingSchema> | undefined;

// Only non-content controls may inherit a catalog preview value.
const controls = new Set(["align", "showGuides", "side", "highlightMax", "highlightActiveStep",
  "accentBar", "zoom", "x", "y", "w", "h", "anchorX", "anchorY"]);

function extract(beat: ScriptBeat, fields: Record<string, unknown>, overrides: Record<string, unknown>) {
  const { text, analysis } = beat;
  const cue = beat.annotation ?? text;
  if ("metrics" in fields || "columns" in fields) {
    const key = "metrics" in fields ? "metrics" : "columns";
    return { [key]: overrides[key] ?? cue.split(/[|；;]/).map(s => s.trim()), heading: key === "metrics" ? "收益总览" : "概念拆解" };
  }
  if ("evidenceLabel" in fields) return { evidenceLabel: beat.intent === "metric" ? "关键数字" : cue };
  const parts = cue.split(/[、，,；;|]/).map(s => s.trim()).filter(Boolean);
  if ("headline" in fields) return { headline: text, kicker: "开场", subheadline: "" };
  if ("quote" in fields && "author" in fields) return { quote: text, author: analysis?.entities[0] ?? "讲述者", sourceLabel: "引言" };
  if ("series" in fields) return comparison(cue, overrides);
  if ("steps" in fields) return { steps: parts, heading: "步骤" };
  if ("checkedCount" in fields) return { title: "清单", items: parts, checkedCount: parts.length };
  if ("badge" in fields && "items" in fields) return { heading: "要点总结", badge: "总结", items: parts };
  if ("url" in fields && "label" in fields) return { url: analysis?.entities[0] ?? "操作演示", label: text };
  if ("target" in fields && !analysis?.subjects.length) {
    const named = /左上|左下|右上|右下|中央|中心/.exec(text)?.[0];
    if (named) return { target: [named.includes("左") ? 0.25 : named.includes("右") ? 0.75 : 0.5,
      named.includes("上") ? 0.25 : named.includes("下") ? 0.75 : 0.5] };
  }
  if ("target" in fields && analysis?.subjects[0]) {
    const b = analysis.subjects[0];
    return { target: [b.x + b.width / 2, b.y + b.height / 2] };
  }
  if ("title" in fields && Object.keys(fields).length === 1) return { title: text };
  return {};
}

// Preserve the script clock. A manual binding replaces the entire matched rule.
export function planStoryboardFromScript(input: z.input<typeof PlanInputSchema>, registry: RegistrySnapshotV2, rules: EditorialRule[] = []) {
  const { beats, settings, recipeId } = PlanInputSchema.parse(input);
  const recipe = registry.assets?.recipes.find(r => r.id === recipeId);
  if (!recipe) throw Error("Unknown pacing recipe " + recipeId);
  const shots = beats.flatMap((beat, index) => {
    const { id, text, intent, startMs, endMs, binding } = beat;
    if (index && beats[index - 1]!.endMs > startMs) throw Error("Overlapping or unordered beat " + id);
    if (intent === "none") return [];
    let match = binding;
    for (const rule of rules) {
      if (match) break;
      match = rule(beat, registry);
    }
    match ??= recipe.rules.find(rule => rule.intent === intent)?.binding;
    // Fall back to the default recipe, then a unique specialist rule.
    if (!match) {
      const recipes = registry.assets!.recipes;
      match = recipes.find(r => r.id === "evidence-first")?.rules.find(r => r.intent === intent)?.binding;
      const specialists = recipes.flatMap(r => r.rules.filter(rule => rule.intent === intent));
      if (!match && specialists.length === 1) match = specialists[0]!.binding;
    }
    if (!match) {
      const ranked = registry.assets!.semanticIndex.filter(x => x.domain === "effects" && x.editorialRoles.includes(intent))
        .filter(x => {
          const spec = registry.effects.find(e => e.spec.id === x.id)!.spec;
          return spec.supportedAspectRatios.includes(settings.aspectRatio) &&
            endMs - startMs >= spec.timing.minDurationMs && endMs - startMs <= spec.timing.maxDurationMs;
        }).sort((a,b) => Math.abs(a.recommendedDurationMs - endMs + startMs) - Math.abs(b.recommendedDurationMs - endMs + startMs));
      if (ranked.length) match = { effectId: ranked[0]!.id };
    }
    if (!match) throw Error("Unmatched beat " + id);
    const { effectId } = match;
    const effect = registry.effects.find(e => e.spec.id === effectId);
    const validator = getParamsSchema(effectId);
    if (!effect || !validator) throw Error("Unknown effect " + effectId);
    const defaults = effect.spec.defaultParams;
    const overrides = match.params ?? {};
    const overlay = beat.overlay ?? match.overlay;
    const fact = intent === "metric" ? metricFact(text, overlay?.text ?? beat.annotation) : undefined;
    if (fact && (!overlay?.typographyId || !("evidenceLabel" in defaults) ||
        ("evidenceLabel" in overrides && overrides.evidenceLabel !== fact.context)))
      throw Error(id + ": 数字镜头需同时显示原文限定语和数值");
    const presentation = Object.fromEntries(Object.entries(defaults).filter(([key]) => controls.has(key)));
    const values = { ...presentation, ...extract(beat, defaults, overrides), ...overrides,
      ...(fact && { evidenceLabel: fact.context }) };
    for (const key of Object.keys(defaults)) {
      if (!Object.hasOwn(values, key) || Reflect.get(values, key) === undefined) throw Error(id + ": 缺少参数 " + key);
    }
    const params: Record<string, unknown> = validator.parse(values);
    checkParamKeys(values, params, id);
    const label = fact?.raw ?? overlay?.text ?? beat.annotation ?? text;
    if (overlay?.typographyId && label.length > 18) throw Error(id + ": 花字批注最多 18 个字符，请拆分");
    const sfxHint = beat.sfxHint ?? match.sfxHint;
    const layoutMode = beat.layoutMode ?? match.layoutMode;
    return { ...(sfxHint && { sfxHint }), ...(layoutMode && { layoutMode }), shotId: "beat-" + id, beatId: id, notes: text, startMs, endMs, effectId, params,
      ...(overlay && { overlay: { ...overlay, ...(overlay.typographyId && !overlay.text && { text: label }) } }) };
  });
  return compileStoryboard({ ...settings, shots }, registry).storyboard;
}
