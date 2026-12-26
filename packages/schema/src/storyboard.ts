import { z } from "zod";
import { directionFields, OverlaySchema, ResolvedOverlaySchema, resolveOverlay } from "./assets";
import { fps, id, ms, text } from "./common";
import { AdapterRecipeSchema, AspectRatioSchema, EffectSpecSchema, TargetToolIdSchema } from "./effect";
import { PaletteSpecSchema, type PaletteSpec } from "./palette";
import { StoryboardTemplateSchema, type StoryboardTemplate, type RegistrySnapshot } from "./registry";
import { formatTimecode, resolvePhaseProgress, StretchModeSchema } from "./timing";

const interval = { ...directionFields, shotId: text, startMs: ms, endMs: ms, notes: z.string().optional() };
const validRange = ({ startMs, endMs }: { startMs: number; endMs: number }) => endMs > startMs;
export const StoryboardShotSchema = z.object({
  ...interval, overlay: OverlaySchema.optional(), beatId: id.optional(), effectId: id, paletteOverrideId: id.optional(), params: z.record(z.unknown()).optional(),
}).strict().refine(validRange, "endMs must exceed startMs");

export const StoryboardSpecSchema = z.object({
  title: text, aspectRatio: AspectRatioSchema, fps, paletteId: id, targetTool: TargetToolIdSchema.optional(),
  shots: z.array(StoryboardShotSchema),
}).strict().refine(s => new Set(s.shots.map(shot => shot.shotId)).size === s.shots.length, "Duplicate shotId");

export const PhaseBreakdownSchema = z.object({
  enterMs: ms, holdMs: ms, exitMs: ms, stretchMode: StretchModeSchema,
}).strict();
export const JianyingRecipeSchema = AdapterRecipeSchema.extend({ tool: z.literal("jianying") });
const AfterEffectsRecipeSchema = AdapterRecipeSchema.extend({ tool: z.literal("after-effects") });

export const CompiledShotSchema = z.object({
  ...interval, overlay: ResolvedOverlaySchema.optional(), beatId: id.optional(), timecode: text, durationMs: ms.positive(), effect: EffectSpecSchema, palette: PaletteSpecSchema,
  mergedParams: z.record(z.unknown()), adapterRecipe: AdapterRecipeSchema.optional(),
  phaseBreakdown: PhaseBreakdownSchema, jianyingRecipe: JianyingRecipeSchema.optional(),
  afterEffectsRecipe: AfterEffectsRecipeSchema.optional(),
}).strict().refine(validRange, "Invalid shot interval");

export const CompiledStoryboardSchema = z.object({
  storyboard: StoryboardSpecSchema, totalDurationMs: ms, palette: PaletteSpecSchema,
  resolvedShots: z.array(CompiledShotSchema), mcpShortPrompt: text, markdownBrief: text,
}).strict();

export type StoryboardShot = z.infer<typeof StoryboardShotSchema>;
export type StoryboardSpec = z.infer<typeof StoryboardSpecSchema>;
export type CompiledShot = z.infer<typeof CompiledShotSchema>;
export type CompiledStoryboard = z.infer<typeof CompiledStoryboardSchema>;

function paletteTable(palette: PaletteSpec) {
  return [
    "## " + palette.name + " / " + palette.nameZh + " (" + palette.id + ")",
    "", "| Token | Hex |", "| --- | --- |",
    ...Object.entries(palette.tokens).map(([key, value]) => `| ${key} | ${value} |`),
  ].join("\n");
}

function shotBrief(shot: CompiledShot) {
  const { effect, phaseBreakdown: p, adapterRecipe: recipe } = shot;
  return [
    `## ${shot.shotId} · ${shot.timecode} · ${effect.name} / ${effect.nameZh}`,
    `${effect.id} v${effect.version} · ${shot.palette.id} · ${shot.startMs}–${shot.endMs} ms (${shot.durationMs} ms)`,
    effect.aiDescription,
    shot.sfxHint && "SFX " + shot.sfxHint, shot.layoutMode && "Layout " + shot.layoutMode,
    shot.overlay && "Overlay: " + JSON.stringify(shot.overlay),
    `Enter / hold / exit (ms): ${p.enterMs} / ${p.holdMs} / ${p.exitMs} (${p.stretchMode}). ${effect.timing.stretchNote}`,
    p.stretchMode === "loop" ? `Hold cycle: ${Math.max(400, effect.timing.holdMs)} ms` : "",
    "Parameters: " + JSON.stringify(shot.mergedParams),
    "Default beats (retime to the phases above)\n\n" + effect.motionBeats.map(b =>
      `- ${b.atPercent}% · ${b.phase} · ${b.description} (${b.easing})`).join("\n"),
    recipe && [`### ${recipe.tool} · ${recipe.summary}`, "",
      ...recipe.steps.map((s, i) => `${i + 1}. ${s}`), "", JSON.stringify(recipe.keyParameters)].join("\n"),
    shot.notes && "Director notes: " + shot.notes,
  ].filter(Boolean).join("\n\n");
}

function resolveStoryboard(input: StoryboardSpec, registry: RegistrySnapshot) {
  const storyboard = StoryboardSpecSchema.parse(input);
  const { aspectRatio, targetTool, paletteId, shots } = storyboard;
  const used = new Map<string, PaletteSpec>();
  function resolvePalette(id: string) {
    const palette = registry.palettes.find(p => p.id === id);
    if (!palette) throw new Error("Unknown palette: " + id);
    used.set(id, palette);
    return palette;
  }
  const palette = resolvePalette(paletteId);
  const resolvedShots = shots.map((shot): CompiledShot => {
    const { shotId, effectId, startMs, endMs, paletteOverrideId, notes } = shot;
    const entry = registry.effects.find(e => e.spec.id === effectId);
    if (!entry) throw new Error(`${shotId}: unknown effect ${effectId}`);
    const { spec: effect, adapters } = entry;
    const { timing } = effect;
    const durationMs = endMs - startMs;
    if (durationMs < timing.minDurationMs || durationMs > timing.maxDurationMs) {
      throw new Error(`${shotId}: ${effectId} duration must be ${timing.minDurationMs}–${timing.maxDurationMs} ms`);
    }
    if (!effect.supportedAspectRatios.includes(aspectRatio)) {
      throw new Error(`${shotId}: ${effectId} does not support ${aspectRatio}`);
    }
    const p = resolvePhaseProgress(0, durationMs, timing);
    const ae = targetTool !== "after-effects" && AfterEffectsRecipeSchema.safeParse(adapters["after-effects"]);
    return {
      shotId, startMs, endMs, durationMs, effect, notes,
      ...(shot.sfxHint && { sfxHint: shot.sfxHint }),
      ...(shot.layoutMode && { layoutMode: shot.layoutMode }),
      ...(shot.beatId && { beatId: shot.beatId }),
      ...(shot.overlay && { overlay: resolveOverlay(shot.overlay, registry.schemaVersion === "2.0.0" ? registry.assets : undefined) }),
      timecode: formatTimecode(startMs) + " - " + formatTimecode(endMs),
      palette: paletteOverrideId ? resolvePalette(paletteOverrideId) : palette,
      mergedParams: { ...effect.defaultParams, ...shot.params },
      phaseBreakdown: {
        enterMs: p.effectiveEnterMs, holdMs: p.effectiveHoldMs, exitMs: p.effectiveExitMs,
        stretchMode: timing.stretchMode,
      },
      ...(targetTool && { adapterRecipe: adapters[targetTool] }),
      // Keep the handoff available even when the brief targets another editor.
      ...(targetTool !== "jianying" && { jianyingRecipe: JianyingRecipeSchema.parse(adapters.jianying) }),
      ...(ae && ae.success && { afterEffectsRecipe: ae.data }),
    };
  });
  return { storyboard, palette, resolvedShots, used };
}

export function compileStoryboard(input: StoryboardSpec, registry: RegistrySnapshot): CompiledStoryboard {
  const { storyboard, palette, resolvedShots, used } = resolveStoryboard(input, registry);
  const { title, aspectRatio, fps, targetTool, paletteId, shots } = storyboard;
  const totalDurationMs = shots.reduce((max, shot) => Math.max(max, shot.endMs), 0);
  const header = `${title} · ${aspectRatio} · ${fps} fps · ${targetTool ?? "any editor"} · ${paletteId}`;
  const mcpShortPrompt = [
    "Milkfish MCP · compile_storyboard → reproduce / 复现 " + header,
    ...resolvedShots.map((s, i) => [s.shotId, s.timecode, `${s.startMs}-${s.endMs}ms`, s.effect.id, s.palette.id,
      s.sfxHint, s.layoutMode, s.overlay && JSON.stringify(s.overlay), shots[i]?.params && JSON.stringify(shots[i]?.params), s.notes].filter(Boolean).join(" ")),
  ].join("\n");
  const markdownBrief = [
    "# " + header, `Reproduce this ${totalDurationMs} ms storyboard using the exact palette tokens below.`,
    ...Array.from(used.values(), paletteTable), ...resolvedShots.map(shotBrief),
  ].join("\n\n");
  return { storyboard, totalDurationMs, palette, resolvedShots, mcpShortPrompt, markdownBrief };
}

const shotOverride = z.object({
  index: z.number().int().nonnegative(), durationMs: ms.positive().optional(),
  paletteOverrideId: id.optional(), params: z.record(z.unknown()).optional(), notes: z.string().optional(),
}).strict();

export interface ExpandTemplateOptions {
  mode?: "replace" | "append";
  existingBoard?: StoryboardSpec;
  title?: string;
  aspectRatio?: StoryboardSpec["aspectRatio"];
  fps?: number;
  paletteId?: string;
  targetTool?: StoryboardSpec["targetTool"];
  shotOverrides?: z.infer<typeof shotOverride>[];
}

export function expandStoryboardTemplate(
  input: StoryboardTemplate, registry: RegistrySnapshot, options: ExpandTemplateOptions = {},
): StoryboardSpec {
  const template = StoryboardTemplateSchema.parse(input);
  const existing = options.mode === "append" ? options.existingBoard : undefined;
  if (options.mode === "append" && !existing) throw new Error("Append requires existingBoard");
  const overrides = new Map<number, z.infer<typeof shotOverride>>();
  for (const override of z.array(shotOverride).parse(options.shotOverrides ?? [])) {
    if (override.index >= template.shots.length || overrides.has(override.index)) {
      throw new Error("Invalid or duplicate shot override index: " + override.index);
    }
    overrides.set(override.index, override);
  }

  const shots = [...(existing?.shots ?? [])];
  let cursor = shots.reduce((end, shot) => Math.max(end, shot.endMs), 0);
  let suffix = 0n;
  for (const shot of shots) {
    const n = BigInt(shot.shotId.match(/\d+$/)?.[0] ?? "0");
    if (n > suffix) suffix = n;
  }
  for (const [index, shot] of template.shots.entries()) {
    const effect = registry.effects.find(e => e.spec.id === shot.effectId)?.spec;
    if (!effect) throw new Error("Unknown effect: " + shot.effectId);
    const override = overrides.get(index);
    const duration = override?.durationMs ?? shot.durationMs ?? effect.timing.defaultDurationMs;
    const notes = override?.notes ?? shot.note;
    shots.push({
      shotId: "shot-" + (++suffix).toString().padStart(2, "0"), effectId: effect.id,
      startMs: cursor, endMs: cursor + duration,
      ...(notes !== undefined && { notes }),
      ...(override?.paletteOverrideId && { paletteOverrideId: override.paletteOverrideId }),
      ...((shot.params || override?.params) && { params: { ...shot.params, ...override?.params } }),
    });
    cursor += duration;
  }
  const targetTool = options.targetTool ?? existing?.targetTool;
  return resolveStoryboard({
    title: options.title ?? existing?.title ?? template.name,
    aspectRatio: options.aspectRatio ?? existing?.aspectRatio ?? template.recommendedAspectRatio,
    fps: options.fps ?? existing?.fps ?? 30,
    paletteId: options.paletteId ?? existing?.paletteId ?? template.recommendedPaletteId,
    ...(targetTool && { targetTool }), shots,
  }, registry).storyboard;
}
