import { isSingleTrack } from "./studio";
import { externalShot, type ExternalBoard } from "../../../../scripts/render/v7-ae-engine/gallery-contract";
import { getEffectModule } from "@milkfish/catalog";
import { REGISTRY } from "@milkfish/catalog/registry";
import {
  checkParamKeys, StoryboardSpecSchema,
  compileStoryboard,
  expandStoryboardTemplate,
  exportStoryboardByFormat,
  type StoryboardExportFormat,
  resolveSequenceFrame,
  validateSingleTrackTimeline,
  type CompiledStoryboard,
  type StoryboardSpec,
  type StoryboardTemplate,
} from "@milkfish/schema";

export function errorMessage(error: unknown, lang: "zh" | "en" = "zh") {
  const fallback = lang === "en" ? "Check storyboard settings" : "请检查分镜设置";
  if (error && typeof error === "object" && "issues" in error && Array.isArray(error.issues))
    return error.issues[0]?.message ?? fallback;
  return error instanceof Error ? error.message : fallback;
}

function previewParams(shot: CompiledStoryboard["resolvedShots"][number]) {
  const effect = getEffectModule(shot.effect.id);
  if (!effect) throw Error("找不到动效 · " + shot.effect.id);
  const parsed = effect.paramsSchema.safeParse(shot.mergedParams);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    throw Error([shot.shotId, "参数无效", issue?.path.join("."), issue?.message]
      .filter(Boolean).join(" · "));
  }
  return { Preview: effect.Preview, params: parsed.data };
}

export function compileForPreview(board: StoryboardSpec & ExternalBoard) {
  const { externalAep, ...presetBoard } = board;
  const compiled = compileStoryboard(presetBoard, REGISTRY);
  for (const shot of compiled.resolvedShots) {
    const { params } = previewParams(shot);
    checkParamKeys(shot.mergedParams, params, shot.shotId);
  }
  return compiled;
}

function validateBoard(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw Error("Invalid board");
  const { externalAep, ...presetBoard } = value as ExternalBoard;
  const parsed = StoryboardSpecSchema.parse(presetBoard);
  // Validate merged defaults without expanding partial overrides in the backup.
  const board = compileForPreview(parsed).storyboard;
  return externalAep === undefined ? board : { ...board, externalAep: externalShot.array().parse(externalAep) };
}

export function serializeBoardJson(board: StoryboardSpec & ExternalBoard) {
  return JSON.stringify(validateBoard(board), null, 2);
}

export function parseBoardJson(text: string): StoryboardSpec & ExternalBoard {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    throw Error("JSON 格式错误 · Malformed JSON");
  }
  try {
    return validateBoard(value);
  } catch (error) {
    throw Error("分镜无效 · Invalid storyboard · " + errorMessage(error));
  }
}

export function applyTemplate(
  template: StoryboardTemplate,
  mode: "append" | "replace",
  existingBoard: StoryboardSpec & ExternalBoard,
) {
  const { externalAep, ...presets } = existingBoard;
  const next = expandStoryboardTemplate(template, REGISTRY, { mode, existingBoard: presets });
  const board = compileForPreview(next).storyboard;
  return mode === "append" && externalAep ? { ...board, externalAep } : board;
}

export function sequencePreview(compiled: CompiledStoryboard, timeMs: number) {
  const frame = resolveSequenceFrame(compiled, timeMs);
  if (frame.status === "idle") return null;
  const shot = frame.activeShot;
  const { Preview, params } = previewParams(shot);
  const notes = shot.notes?.trim() || undefined;
  return {
    Preview,
    overlay: shot.overlay, layoutMode: shot.layoutMode, sfxHint: shot.sfxHint,
    notes,
    index: frame.shotIndex,
    name: shot.effect.nameZh,
    nameEn: shot.effect.name,
    props: {
      params,
      timeMs: frame.localTimeMs,
      durationMs: shot.durationMs,
      timing: shot.effect.timing,
      aspectRatio: compiled.storyboard.aspectRatio,
      palette: shot.palette,
    },
  };
}

export function sequenceError(compiled: CompiledStoryboard, lang: "zh" | "en" = "zh") {
  try {
    validateSingleTrackTimeline(compiled);
    return "";
  } catch {
    return lang === "en"
      ? "Playback and timeline export require ordered, non-overlapping shots."
      : "连播和时间轴导出需要按时间排序且不重叠的分镜。";
  }
}

export const exportFormats = {
  srt: "字幕标记 · SRT",
  "remotion-tsx": "Remotion · TSX",
  "jianying-json": "剪映方案 · JSON",
  "css-timeline": "网页时间轴 · CSS",
  "gsap-js": "GSAP 3 Timeline · JS",
  "after-effects-jsx": "After Effects ExtendScript · JSX",
  fcpxml: "Final Cut / DaVinci · FCPXML",
} satisfies Record<StoryboardExportFormat, string>;

export const exportFormatsEn = {
  srt: "Subtitle Markers · SRT",
  "remotion-tsx": "Remotion · TSX",
  "jianying-json": "CapCut Plan · JSON",
  "css-timeline": "Web Timeline · CSS",
  "gsap-js": "GSAP 3 Timeline · JS",
  "after-effects-jsx": "After Effects ExtendScript · JSX",
  fcpxml: "Final Cut / DaVinci · FCPXML",
} satisfies Record<StoryboardExportFormat, string>;

export function exportFormatLabel(
  format: StoryboardExportFormat,
  lang: "zh" | "en" = "zh",
) {
  return lang === "en" ? exportFormatsEn[format] : exportFormats[format];
}

export function timingFile(compiled: CompiledStoryboard, format: StoryboardExportFormat) {
  const { extension, mimeType, content } = exportStoryboardByFormat(compiled, format);
  return { name: "Storyboard" + extension, text: content, extension, mimeType };
}

export function nextShotId(shots: StoryboardSpec["shots"]) {
  const used = new Set(shots.map((s) => s.shotId));
  let n = shots.length + 1;
  while (used.has("shot-" + n)) n++;
  return "shot-" + n;
}

export function duplicateShot(board: StoryboardSpec, index: number, ripple: boolean) {
  const { shots } = board;
  const source = shots[index];
  if (!source || !isSingleTrack(shots)) return board;
  const position = ripple ? index + 1 : shots.length;
  const duration = source.endMs - source.startMs;
  const startMs = shots[position - 1]!.endMs;
  const next = [
    ...shots.slice(0, position),
    { ...source, shotId: nextShotId(shots), startMs, endMs: startMs + duration },
    ...shots.slice(position).map((shot) => ({
      ...shot,
      startMs: shot.startMs + duration,
      endMs: shot.endMs + duration,
    })),
  ];
  if (!isSingleTrack(next)) return board;
  compileForPreview({ ...board, shots: next });
  return { ...board, shots: next };
}

export function setShotPalette(board: StoryboardSpec, index: number, paletteId: string) {
  const { shots } = board;
  if (!shots[index] || !isSingleTrack(shots)) return board;
  if (paletteId && !REGISTRY.palettes.some((p) => p.id === paletteId)) return board;
  const next = shots.slice();
  const shot = { ...shots[index] };
  if (paletteId) shot.paletteOverrideId = paletteId;
  else delete shot.paletteOverrideId;
  next[index] = shot;
  return { ...board, shots: next };
}

export function boardExportFilename(title: string) {
  const clean = title.replace(/[<>:"/\\|?*\x00-\x1f\x7f]/g, " ").replace(/\s+/g, " ").trim();
  // Leave room for the extension even with four-byte UTF-8 characters.
  const stem = Array.from(clean).slice(0, 60).join("").replace(/^[. ]+|[. ]+$/g, "") || "storyboard";
  const reserved = /^(con|prn|aux|nul|com[1-9¹²³]|lpt[1-9¹²³]) *(?:\.|$)/i.test(stem);
  return (reserved ? "_" : "") + stem + ".milkfish.json";
}

export function setShotSfx(board: StoryboardSpec, index: number, sfxHint: StoryboardSpec["shots"][number]["sfxHint"] | "") {
  const current = board.shots[index];
  if (!current || current.sfxHint === (sfxHint || undefined)) return board;
  const shots = board.shots.slice();
  const shot = { ...current };
  if (sfxHint) shot.sfxHint = sfxHint;
  else delete shot.sfxHint;
  shots[index] = shot;
  return { ...board, shots };
}
