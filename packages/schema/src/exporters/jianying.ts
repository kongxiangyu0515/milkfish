import type { CompiledStoryboard } from "../storyboard";
import { validateSingleTrackTimeline } from "../sequence";
import { mapOverlay } from "./mapping";
import { z } from "zod";
import { fps, id, ms, text } from "../common";
import { AspectRatioSchema, MotionBeatSchema } from "../effect";
import { PaletteSpecSchema } from "../palette";
import { JianyingRecipeSchema, PhaseBreakdownSchema } from "../storyboard";
import { clamp } from "../timing";
import { beatTimeMs, canvasSizes } from "./shared";

const toUs = (timeMs: number) => Math.round(timeMs * 1000);
const us = z.number().int().safe().nonnegative();
const span = { shotId: text, effectId: id, startUs: us, endUs: us, durationUs: us.positive() };
const validSpan = (s: { startUs: number; endUs: number; durationUs: number }) =>
  s.endUs - s.startUs === s.durationUs;

export const JianyingTimelinePlanSchema = z.object({
  schemaVersion: z.literal("1.0.0"), tool: z.literal("jianying"),
  title: text, aspectRatio: AspectRatioSchema, fps,
  canvas: z.object({ width: us.positive(), height: us.positive() }).strict(),
  totalDurationMs: ms, totalDurationUs: us, defaultPalette: PaletteSpecSchema,
  tracks: z.object({
    mainMotionShots: z.array(z.object({
      ...span, palette: PaletteSpecSchema, mergedParams: z.record(z.unknown()),
      phaseBreakdown: PhaseBreakdownSchema, adapterRecipe: JianyingRecipeSchema,
    }).strict().refine(validSpan, "Inconsistent shot duration")),
    beatMarkers: z.array(MotionBeatSchema.extend({ shotId: text, atUs: us, offsetUs: us })),
    textAndOverlayHints: z.array(z.object({
      ...span, notes: z.string().optional(), description: text, paletteId: id,
    }).strict().refine(validSpan, "Inconsistent overlay duration")),
  }).strict(),
}).strict().superRefine((plan, ctx) => {
  if (toUs(plan.totalDurationMs) !== plan.totalDurationUs) {
    ctx.addIssue({ code: "custom", message: "Inconsistent total duration" });
  }
  const expected = canvasSizes[plan.aspectRatio];
  if (plan.canvas.width !== expected.width || plan.canvas.height !== expected.height) {
    ctx.addIssue({ code: "custom", message: "Canvas does not match aspect ratio" });
  }
  const { mainMotionShots, beatMarkers, textAndOverlayHints } = plan.tracks;
  const shots = new Map(mainMotionShots.map(s => [s.shotId, s]));
  if (shots.size !== mainMotionShots.length || textAndOverlayHints.length !== shots.size) {
    ctx.addIssue({ code: "custom", message: "Expected one overlay hint per unique shot" });
  }
  let end = 0;
  for (const [index, shot] of mainMotionShots.entries()) {
    const hint = textAndOverlayHints[index];
    if (hint?.shotId !== shot.shotId || hint.effectId !== shot.effectId || hint.paletteId !== shot.palette.id ||
        hint.startUs !== shot.startUs || hint.endUs !== shot.endUs) {
      ctx.addIssue({ code: "custom", message: "Mismatched overlay hint: " + shot.shotId });
    }
    if (shot.startUs < end || shot.endUs > plan.totalDurationUs) {
      ctx.addIssue({ code: "custom", message: "Invalid single-track shot: " + shot.shotId });
    }
    end = shot.endUs;
  }
  for (const beat of beatMarkers) {
    const shot = shots.get(beat.shotId);
    if (!shot || beat.atUs !== shot.startUs + beat.offsetUs || beat.atUs > shot.endUs) {
      ctx.addIssue({ code: "custom", message: "Invalid beat offset: " + beat.shotId });
    }
  }
});

export type JianyingTimelinePlan = z.infer<typeof JianyingTimelinePlanSchema>;
export function exportStoryboardJianyingPlan(compiled: CompiledStoryboard): JianyingTimelinePlan {
  validateSingleTrackTimeline(compiled);
  const { storyboard: { title, aspectRatio, fps }, totalDurationMs, palette } = compiled;
  const tracks: JianyingTimelinePlan["tracks"] = { mainMotionShots: [], beatMarkers: [], textAndOverlayHints: [] };
  for (const shot of compiled.resolvedShots) {
    const { shotId, effect, mergedParams, phaseBreakdown, notes } = shot;
    const startUs = toUs(shot.startMs);
    const endUs = toUs(shot.endMs);
    const interval = { shotId, effectId: effect.id, startUs, endUs, durationUs: endUs - startUs };
    const adapterRecipe = shot.adapterRecipe?.tool === "jianying" ? shot.adapterRecipe : shot.jianyingRecipe;
    if (!adapterRecipe) throw new Error(shotId + ": recompile storyboard to include the Jianying recipe");
    tracks.mainMotionShots.push({
      ...interval, palette: shot.palette, mergedParams, phaseBreakdown,
      adapterRecipe: JianyingRecipeSchema.parse(adapterRecipe),
    });
    tracks.textAndOverlayHints.push({
      ...interval, paletteId: shot.palette.id, description: effect.aiDescription + (shot.overlay || shot.sfxHint || shot.layoutMode ? "\n" + JSON.stringify(mapOverlay(shot, "jianying")) : ""), ...(notes !== undefined && { notes }),
    });
    for (const beat of effect.motionBeats) {
      const atUs = clamp(toUs(beatTimeMs(shot, beat)), startUs, endUs);
      tracks.beatMarkers.push({ ...beat, shotId, atUs, offsetUs: atUs - startUs });
    }
  }
  tracks.beatMarkers.sort((a, b) => a.atUs - b.atUs);
  return JianyingTimelinePlanSchema.parse({
    schemaVersion: "1.0.0", tool: "jianying", title, aspectRatio, fps, canvas: canvasSizes[aspectRatio],
    totalDurationMs, totalDurationUs: toUs(totalDurationMs), defaultPalette: palette, tracks,
  });
}
