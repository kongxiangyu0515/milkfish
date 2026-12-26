import { z } from "zod";
import { applyStoryboardPatch, directStoryboard, domainPacks, estimateTranscript, LayoutSchema,
  parseSubtitles, recalculateStoryboard, SfxSchema, toStoryboardSpec } from "@milkfish/director";
import { AspectRatioSchema } from "@milkfish/schema";
import { isThemeKitId } from "@milkfish/visual-kit";
import { REGISTRY } from "@milkfish/catalog/registry";
import { BodyError, checkedTimeline, failure, guard, maxDurationMs, readJson } from "../../../../lib/local-api";
import { themes } from "../../../../lib/wizard-themes";
import { detectScriptFormat, parseWizardScript } from "../../../../lib/wizard";

const beatId = z.string().min(1);
const input = z.object({
  scriptText: z.string().trim().min(1).max(60000),
  domainPack: z.enum(["finance-insurance", "ai-creator", "general-knowledge"]),
  aspectRatio: AspectRatioSchema,
  title: z.string().trim().min(1).max(120).optional(),
  themeId: z.string().refine(id => isThemeKitId(id) || REGISTRY.palettes.some(p => p.id === id)),
  durationMs: z.number().int().positive().max(480000).optional(),
  autoTrimSilence: z.boolean().optional(),
  existingShots: z.array(z.object({
    beatId, locked: z.boolean(), manual: z.boolean().optional(),
    layoutMode: LayoutSchema, sfxHint: SfxSchema.nullable().optional(),
  })).max(500).optional(),
  patches: z.array(z.union([
    z.object({ beatId, op: z.enum(["lock_shot", "unlock_shot"]) }).strict(),
    z.object({ beatId, op: z.literal("set_layout"), layoutMode: LayoutSchema }).strict(),
    z.object({ beatId, op: z.literal("set_sfx"), sfxHint: SfxSchema.nullable() }).strict(),
  ])).max(500).default([]),
}).strict();

function transcript(text: string, duration?: number) {
  if (text.includes("-->")) return parseSubtitles(text);
  if (detectScriptFormat(text) === "annotated") {
    let source = "";
    const sentences = parseWizardScript(text).map(({ text, startMs, endMs }) => {
      const start = source.length;
      source += text;
      return { text, startMs, endMs, words: [], sourceSpan: { start, end: source.length } };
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

export async function POST(request: Request) {
  const denied = guard(request);
  if (denied) return denied;
  try {
    const data = input.parse(await readJson(request));
    const { domainPack, themeId, aspectRatio, patches, existingShots } = data;
    const pack = domainPacks[domainPack];
    const source = transcript(data.scriptText, data.durationMs);
    if (source.durationMs > maxDurationMs) {
      return failure("稿件或字幕总时长不能超过 8 分钟（480 秒）", 400);
    }
    let activePack = pack;
    let plan = await directStoryboard(source, { domainPack });
    // For unclassified prose, show a verbatim callout, never a numeric template.
    if (plan.shots.every(s => s.effectId === "passthrough")) {
      activePack = { ...pack, select: beat => [{
        intent: "explain", effectId: "keyword-callout", layoutMode: "overlay", sfxHint: null,
        params: { leadText: "原文", keyword: beat.text, annotation: "原文", badgeText: "要点", markerSkew: -8 },
      }] };
      // An automatic fallback must never grant the manual numeric-edit exemption.
      plan = await directStoryboard(source, { domainPack: activePack });
    }
    // Rebuild text, time spans, entities and effect parameters exclusively from source.
    if (existingShots) {
      const previous = new Map(existingShots.map(s => [s.beatId, s]));
      plan.shots = plan.shots.map(s => {
        const old = previous.get(s.beatId);
        if (!old || (!old.locked && !old.manual)) return s;
        previous.delete(s.beatId);
        return { ...s, locked: old.locked, manual: old.manual ?? s.manual,
          layoutMode: old.layoutMode, sfxHint: old.sfxHint ?? null };
      });
      if ([...previous.values()].some(s => s.locked)) return failure("原稿已变更，无法定位锁定镜头");
      plan = await recalculateStoryboard(plan, { domainPack: activePack });
    }
    plan = applyStoryboardPatch(plan, patches);
    if (plan.shots.every(s => s.effectId === "passthrough")) return failure("字幕时间太短，请留出至少 1.1 秒展示动效");
    const paletteId = Object.keys(themes).find(key => themes[key] === themeId) ?? themeId;
    const storyboard = toStoryboardSpec(plan, { title: data.title ?? pack.nameZh, aspectRatio, fps: 30, paletteId });
    checkedTimeline(storyboard);
    const facts = plan.shots.flatMap(s => s.entities);
    const autoTrimSilence = Boolean(data.autoTrimSilence);
    return Response.json({ storyboard, shots: plan.shots, durationMs: source.durationMs,
      summary: { domainPack, name: pack.nameZh, origin: source.origin, entityCount: facts.length, autoTrimSilence },
      trimSilence: {
        enabled: autoTrimSilence,
        minPauseMs: 600,
        note: autoTrimSilence ? "上传原片出片时将自动剪除 >0.6 秒静音气口并同步对齐字幕" : "已关闭自动去停顿",
      },
      factAudit: { sourceOnly: true, facts, audit: plan.audit } });
  } catch (error) {
    if (error instanceof BodyError) return error.response();
    return failure("无法生成分镜，请检查稿件、字幕时间、锁定状态和微调参数");
  }
}
