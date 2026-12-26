import { z } from "zod";
import {
  directStoryboard,
  domainPacks,
  estimateTranscript,
  LayoutSchema,
  parseSubtitles,
  SfxSchema,
  toStoryboardSpec,
  type DirectorShot,
  type DirectorStoryboard,
  type StoryboardPatchOp,
} from "@milkfish/director";
import { AspectRatioSchema } from "@milkfish/schema";
import { isThemeKitId } from "@milkfish/visual-kit";
import { REGISTRY } from "@milkfish/catalog/registry";
import { BodyError, checkedTimeline, failure, guard, maxDurationMs, readJson } from "../../../../lib/local-api";
import { themes } from "../../../../lib/wizard-themes";
import { detectScriptFormat, parseWizardScript } from "../../../../lib/wizard";
import {
  applyValidatedPatches,
  assertNoFabricatedNumbers,
  interpretShotInstruction,
  isShotFactVerified,
  type QuickPatchAction,
} from "../../../../lib/director-patch";

export const runtime = "nodejs";

const beatIdSchema = z.string().min(1).max(120);
const intentSchema = z.enum([
  "impact",
  "overview",
  "analogy",
  "explain",
  "evidence",
  "summary",
  "quote",
  "list",
  "focus",
  "compare",
  "none",
]);

const currentShotSchema = z.object({
  beatId: beatIdSchema,
  startMs: z.number().int().nonnegative(),
  endMs: z.number().int().positive(),
  effectId: z.string().min(1).max(80),
  intent: intentSchema.optional(),
  layoutMode: LayoutSchema,
  sfxHint: SfxSchema.nullable().optional(),
  params: z.record(z.unknown()).optional(),
  locked: z.boolean().default(false),
  manual: z.boolean().optional(),
  manualNumeric: z.boolean().optional(),
});

const patchOpSchema = z.union([
  z.object({ op: z.literal("lock_shot"), beatId: beatIdSchema }).strict(),
  z.object({ op: z.literal("unlock_shot"), beatId: beatIdSchema }).strict(),
  z.object({ op: z.literal("delete_shot"), beatId: beatIdSchema }).strict(),
  z.object({ op: z.literal("set_layout"), beatId: beatIdSchema, layoutMode: LayoutSchema }).strict(),
  z.object({ op: z.literal("set_sfx"), beatId: beatIdSchema, sfxHint: SfxSchema.nullable() }).strict(),
  z.object({
    op: z.literal("adjust_timing"),
    beatId: beatIdSchema,
    startMs: z.number().int().nonnegative().optional(),
    endMs: z.number().int().positive().optional(),
  }).strict(),
  z.object({
    op: z.literal("update_params"),
    beatId: beatIdSchema,
    params: z.record(z.unknown()),
    reason: z.string().max(120).optional(),
  }).strict(),
  z.object({
    op: z.literal("replace_effect"),
    beatId: beatIdSchema,
    effectId: z.string().min(1).max(80),
    params: z.record(z.unknown()),
    intent: intentSchema.optional(),
    reason: z.string().max(120).optional(),
  }).strict(),
]);

const quickActionSchema = z.enum([
  "lock",
  "unlock",
  "slower",
  "faster",
  "swap_effect",
  "emphasize_warning",
  "light_skin",
  "dark_skin",
  "delete",
]);

const inputSchema = z.object({
  scriptText: z.string().trim().min(1).max(60_000),
  domainPack: z.enum(["finance-insurance", "ai-creator", "general-knowledge"]),
  aspectRatio: AspectRatioSchema,
  themeId: z.string().refine((id) => isThemeKitId(id) || REGISTRY.palettes.some((p) => p.id === id)),
  title: z.string().trim().min(1).max(120).optional(),
  durationMs: z.number().int().positive().max(maxDurationMs).optional(),
  beatId: beatIdSchema,
  currentShots: z.array(currentShotSchema).min(1).max(500).optional(),
  instruction: z.string().trim().min(1).max(200).optional(),
  quickAction: quickActionSchema.optional(),
  patches: z.array(patchOpSchema).max(100).optional(),
}).strict();

function buildTranscript(text: string, duration?: number) {
  if (text.includes("-->")) return parseSubtitles(text);
  if (detectScriptFormat(text) === "annotated") {
    let source = "";
    const sentences = parseWizardScript(text).map(({ text: lineText, startMs, endMs }) => {
      const start = source.length;
      source += lineText;
      return { text: lineText, startMs, endMs, words: [], sourceSpan: { start, end: source.length } };
    });
    return { source, sentences, durationMs: sentences.at(-1)!.endMs, origin: "external" as const };
  }
  const result = estimateTranscript(text);
  if (duration) {
    const scale = duration / result.durationMs;
    for (const sentence of result.sentences) {
      for (const item of [sentence, ...sentence.words]) {
        item.startMs = Math.round(item.startMs * scale);
        item.endMs = Math.round(item.endMs * scale);
      }
    }
    result.durationMs = duration;
  }
  return result;
}

function hydrateBoardState(
  base: DirectorStoryboard,
  scriptText: string,
  targetBeatId: string,
  currentShots?: z.infer<typeof currentShotSchema>[],
): DirectorStoryboard {
  if (!currentShots?.length) return base;

  // Reject duplicate beatIds so a later unlocked entry can never silently overwrite a locked one.
  const byBeat = new Map<string, z.infer<typeof currentShotSchema>>();
  for (const shot of currentShots) {
    if (byBeat.has(shot.beatId)) {
      throw new BodyError("分镜列表存在重复镜头标识，无法安全应用微调", 400);
    }
    byBeat.set(shot.beatId, shot);
  }

  const baseBeatIds = new Set(base.shots.map((s) => s.beatId));
  for (const shot of currentShots) {
    if (!baseBeatIds.has(shot.beatId)) {
      if (shot.locked) {
        throw new BodyError("原稿已变更，无法定位已锁定镜头，请重新生成分镜", 409);
      }
      throw new BodyError("分镜列表包含与当前原稿不匹配的镜头，请重新生成分镜后再微调", 400);
    }
  }

  const shots: DirectorShot[] = [];
  for (const baseShot of base.shots) {
    const cur = byBeat.get(baseShot.beatId);
    if (!cur) continue;
    const mergedParams =
      cur.params && cur.effectId === baseShot.effectId
        ? { ...baseShot.params, ...cur.params }
        : (cur.params ?? baseShot.params);

    // Block silent numeric tampering on non-manual target shots while allowing explicit
    // creator manual edits (cur.manual === true) to survive unrelated layout/timing/skin tweaks.
    const isExplicitManual = Boolean(cur.manual || cur.manualNumeric);
    if (cur.params && !isExplicitManual && cur.beatId === targetBeatId) {
      assertNoFabricatedNumbers(scriptText, mergedParams, baseShot.params);
    }

    shots.push({
      ...baseShot,
      startMs: cur.startMs,
      endMs: cur.endMs,
      effectId: cur.effectId,
      intent: cur.intent ?? baseShot.intent,
      layoutMode: cur.layoutMode,
      sfxHint: cur.sfxHint ?? null,
      params: mergedParams,
      locked: cur.locked,
      manual: cur.manual ?? baseShot.manual,
    });
  }

  if (!shots.length) {
    throw new BodyError("未能匹配任何有效分镜，请重新生成分镜方案", 400);
  }
  return { ...base, shots };
}

export async function POST(request: Request) {
  const denied = guard(request);
  if (denied) return denied;

  try {
    const data = inputSchema.parse(await readJson(request));
    if (!data.instruction && !data.quickAction && !data.patches?.length) {
      return failure("请输入调整说明或点击快捷微调按钮", 400);
    }

    const pack = domainPacks[data.domainPack];
    const source = buildTranscript(data.scriptText, data.durationMs);
    if (source.durationMs > maxDurationMs) {
      return failure("稿件或字幕总时长不能超过 8 分钟（480 秒）", 400);
    }

    let baseBoard = await directStoryboard(source, { domainPack: data.domainPack });
    if (baseBoard.shots.every((s) => s.effectId === "passthrough")) {
      baseBoard = await directStoryboard(source, {
        domainPack: {
          ...pack,
          select: (beat) => [
            {
              intent: "explain",
              effectId: "keyword-callout",
              layoutMode: "overlay",
              sfxHint: null,
              params: {
                leadText: "原文",
                keyword: beat.text,
                annotation: "原文",
                badgeText: "要点",
                markerSkew: -8,
              },
            },
          ],
        },
      });
    }

    const currentPaletteId = Object.keys(themes).find((key) => themes[key] === data.themeId) ?? data.themeId;
    const hydrated = hydrateBoardState(baseBoard, data.scriptText, data.beatId, data.currentShots);

    let ops: StoryboardPatchOp[];
    let nextPaletteId = currentPaletteId;
    let appliedDescription = "已应用局部微调，其余镜头保持不变";

    if (data.patches?.length) {
      ops = data.patches as StoryboardPatchOp[];
    } else {
      const interpreted = interpretShotInstruction(hydrated, data.beatId, {
        instruction: data.instruction,
        quickAction: data.quickAction as QuickPatchAction | undefined,
        currentPaletteId,
      });
      ops = interpreted.ops;
      if (interpreted.nextPaletteId) nextPaletteId = interpreted.nextPaletteId;
      appliedDescription = interpreted.description;
    }

    const { nextBoard, diff } = applyValidatedPatches(hydrated, ops, data.scriptText);
    const totalDurationMs = Math.max(source.durationMs, nextBoard.shots.at(-1)?.endMs ?? 0);
    if (totalDurationMs > maxDurationMs) {
      return failure("分镜总时长不能超过 8 分钟（480 秒）", 400);
    }

    const storyboard = toStoryboardSpec(nextBoard, {
      title: data.title ?? pack.nameZh,
      aspectRatio: data.aspectRatio,
      fps: 30,
      paletteId: nextPaletteId,
    });
    checkedTimeline(storyboard);

    // Honest factAudit: verified is true ONLY when every active shot's visible params
    // pass strict signed-number & entity verification against sourceScript.
    const unverifiedBeatIds = nextBoard.shots
      .filter((s) => (s.effectId !== "passthrough" || Object.keys(s.params ?? {}).length > 0) && !isShotFactVerified(data.scriptText, s))
      .map((s) => s.beatId);

    return Response.json(
      {
        storyboard,
        shots: nextBoard.shots,
        paletteId: nextPaletteId,
        durationMs: totalDurationMs,
        appliedDescription,
        diff,
        factAudit: {
          sourceOnly: unverifiedBeatIds.length === 0,
          verified: unverifiedBeatIds.length === 0,
          unverifiedBeatIds,
          audit: nextBoard.audit,
        },
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    if (error instanceof BodyError) return error.response();
    const message = error instanceof Error ? error.message : "";
    if (/Locked shot/i.test(message)) {
      return failure("当前镜头已锁定，请先解锁后再微调", 409);
    }
    if (/duration limit/i.test(message)) {
      return failure("分镜总时长不能超过 8 分钟（480 秒）", 400);
    }
    if (/Shot too short|overlap|timeline/i.test(message)) {
      return failure("调整后的时长与相邻镜头冲突或过短，请缩短增幅后重试", 400);
    }
    return failure("局部微调未能生效，请检查指令或镜头锁定状态", 400);
  }
}
