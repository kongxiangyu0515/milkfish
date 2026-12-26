/**
 * @milkfish/jianying-cua — zero-manual-adaptation bridge from a Director storyboard to a
 * Jianying CUA storyboard spec.
 *
 * The module is deliberately structural: it accepts the *shape* of `@milkfish/director`'s
 * `DirectorStoryboard` (plain JSON is enough) without importing `@milkfish/director`, so the
 * package dependency boundary stays `@milkfish/schema` + `zod` only.
 *
 * It never invents asset paths. A shot whose rendered transparent overlay was not supplied (or
 * cannot be used) is excluded from the spec and reported through `missingAssets` + `warnings`,
 * and the exact caption/文案 text is passed through byte-for-byte.
 */
import { isAbsolute, relative, sep } from "node:path";
import { z } from "zod";
import { toLocalFilePath } from "./compiler.js";
import { ShotRenderSchema, type Caption, type CaptionStyle, type JianyingStoryboardSpecInput, type ShotRender } from "./types.js";

/* ----------------------------------------------------------------------------- */
/* Structural DirectorStoryboard schema (domain-agnostic, JSON compatible)        */
/* ----------------------------------------------------------------------------- */

const SourceSpanSchema = z.object({ start: z.number().int().nonnegative(), end: z.number().int().nonnegative() }).strict();

const EntitySchema = z
  .object({
    kind: z.string(),
    raw: z.string(),
    sourceSpan: SourceSpanSchema,
  })
  .strict();

const SentenceSchema = z
  .object({
    text: z.string(),
    startMs: z.number().finite().nonnegative(),
    endMs: z.number().finite().nonnegative(),
    sourceSpan: SourceSpanSchema,
    words: z.array(z.object({ text: z.string(), startMs: z.number(), endMs: z.number(), sourceSpan: SourceSpanSchema }).strict()).optional(),
  })
  .strict();

export const DirectorShotSchema = z
  .object({
    beatId: z.string().trim().min(1),
    startMs: z.number().finite().nonnegative(),
    endMs: z.number().finite().positive(),
    text: z.string(),
    sourceSpan: SourceSpanSchema.optional(),
    entities: z.array(EntitySchema).default([]),
    effectId: z.string().trim().min(1),
    intent: z.string().min(1),
    params: z.record(z.unknown()).default({}),
    layoutMode: z.enum(["overlay", "pip-br", "pip-bl", "split", "full-card"]),
    sfxHint: z.string().nullable().optional(),
    iconIds: z.array(z.string()).optional(),
    iconId: z.string().optional(),
    mediaSlot: z
      .object({ query: z.string(), mood: z.string().optional(), preferredDurationMs: z.number().optional() })
      .strict()
      .optional(),
    locked: z.boolean().default(false),
    manual: z.boolean().optional(),
  })
  .strict();
export type DirectorShotLike = z.infer<typeof DirectorShotSchema>;

export const DirectorStoryboardSchema = z
  .object({
    domainPack: z.string().min(1),
    paletteId: z.string().min(1),
    minSpacingMs: z.number().finite().nonnegative().default(0),
    transcript: z
      .object({
        source: z.string(),
        sentences: z.array(SentenceSchema),
        durationMs: z.number().finite().nonnegative(),
        origin: z.enum(["estimated", "subtitle", "whisper", "funasr", "external"]),
      })
      .strict(),
    shots: z.array(DirectorShotSchema).min(1),
    audit: z.array(z.unknown()).default([]),
    mode: z.enum(["rules", "llm", "fallback"]),
  })
  .strict();
export type DirectorStoryboardLike = z.infer<typeof DirectorStoryboardSchema>;

/* ----------------------------------------------------------------------------- */
/* Adapter options / result                                                      */
/* ----------------------------------------------------------------------------- */

export interface StoryboardToJianyingOptions {
  /** Stable storyboard id (lowercase kebab-case). Derived from the title when omitted. */
  id?: string;
  /** Display title. Derived from the domain pack + first line when omitted. */
  title?: string;
  /** Draft title saved inside Jianying (saveAsTitle). */
  saveAsTitle?: string;
  aspectRatio?: "16:9" | "9:16" | "1:1";
  fps?: number;
  /** Explicit storyboard duration (ms). Defaults to the transcript duration, extended to the last mapped shot end. */
  durationMs?: number;
  /** Caption source: native speech recognition, or manual per-line captions. */
  captionSource?: "native" | "manual";
  captionStyleId?: string;
  captionPosition?: "bottom" | "top" | "center";
  captionFontSize?: number;
  captionColor?: string;
  /** Required: absolute path to the main talking-head video. */
  mainVideoPath: string;
  /** Required: map of director beatId -> absolute path of that shot's rendered transparent overlay clip. */
  overlayFilesByShotId: Record<string, string>;
  /** Optional absolute SRT path. When present (and `captions` is supplied), SRT cues are used verbatim. */
  srtPath?: string;
  /** Optional BGM audio path (imported as mainAudioPath). */
  bgmPath?: string;
  /**
   * Pre-parsed caption cues (e.g. the bundle exporter reads `srtPath` once). When provided they take
   * precedence over transcript sentences and are passed through verbatim.
   */
  captions?: Caption[];
  /**
   * Compatibility switch for older callers: when true, a missing overlay is replaced by a
   * structural placeholder path instead of being reported. Default false — NEVER fake paths.
   */
  allowPlaceholderOverlays?: boolean;
  /** Timeline row cap (Jianying overlay rows are 1..maxOverlayTracks). Default 8. */
  maxOverlayTracks?: number;
  /** Throw when any Director shot is excluded for a missing overlay (default false: report in missingAssets). */
  strictOverlays?: boolean;
  /**
   * Optional workspace root used only to rewrite the spec's media paths to workspace-relative
   * POSIX paths (portable self-contained bundles). Callers should validate containment first.
   */
  workspaceRoot?: string;
  /**
   * Optional already-validated main video path override (used by the bundle exporter after it
   * resolved and validated the asset). Defaults to `options.mainVideoPath`.
   */
  resolvedMainVideoPath?: string;
  /** Optional already-validated overlay paths (beatId -> local path). */
  resolvedOverlayPaths?: Record<string, string>;
  /** Optional already-validated bgm path. */
  resolvedBgmPath?: string;
}

export interface MissingAsset {
  kind: "overlay" | "srt" | "bgm";
  shotId?: string;
  path?: string;
  reason: string;
}

export interface OverlayTrackAssignment {
  shotId: string;
  startMs: number;
  endMs: number;
  overlayTrackIndex: number;
}

export interface AdapterWarning {
  code: "MISSING_OVERLAY" | "MISSING_ASSET" | "OVERLAY_TRACK_REASSIGNED" | "TRACK_CAPACITY_EXCEEDED" | "DURATION_EXTENDED";
  message: string;
  shotId?: string;
}

export interface StoryboardToJianyingResult {
  spec: JianyingStoryboardSpecInput;
  /** Director shots that were mapped into the spec, in timeline order. */
  mappedShots: Array<{
    shotId: string;
    beatId: string;
    effectId: string;
    layoutMode: string;
    startMs: number;
    endMs: number;
    overlayTrackIndex: number;
    /** Short effect label kept for documentation only; never substituted for the transcript copy. */
    displayLabel?: string;
  }>;
  /** Shots (or assets) that could not be mapped; never silently faked. */
  missingAssets: MissingAsset[];
  /** Non-fatal issues worth surfacing to the operator. */
  warnings: AdapterWarning[];
  trackAssignments: OverlayTrackAssignment[];
  /** Caption cues chosen for the spec (SRT verbatim, else transcript sentences). */
  captions: Caption[];
  durationMs: number;
  /** Director shots that were excluded for a missing overlay render. */
  excludedShotIds: string[];
  /** Media paths that the spec actually references (relative to workspaceRoot when possible). */
  mediaPaths: {
    mainVideoPath: string;
    overlayClipPaths: string[];
    srtPath?: string;
    bgmPath?: string;
  };
}

/** Convert a local absolute path to a workspace-relative POSIX path (when inside the root). */
function toWorkspaceRelative(localPath: string, workspaceRoot: string | undefined): string {
  if (!workspaceRoot) return localPath;
  const rel = relative(workspaceRoot, localPath);
  if (!rel || rel.startsWith("..") || isAbsolute(rel)) return localPath;
  return rel.split(sep).join("/");
}

/* ----------------------------------------------------------------------------- */
/* Small pure helpers                                                            */
/* ----------------------------------------------------------------------------- */

/** Deterministic lowercase kebab-case id, stable across runs. */
export function toKebabId(input: string, fallback = "director-storyboard"): string {
  const ascii = input
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  const id = ascii.slice(0, 48).replace(/-+$/g, "");
  return id.length > 0 ? id : fallback;
}

/**
 * Pick the first overlay row (1-based) whose already-placed shots do not overlap [startMs, endMs).
 * Sequential shots may share a row; overlapping shots are automatically pushed to the next row.
 */
export function allocateOverlayTrack(
  placed: readonly { startMs: number; endMs: number; track: number }[],
  startMs: number,
  endMs: number,
  maxTracks = 8,
): number {
  const limit = Math.max(1, Math.min(8, Math.floor(maxTracks)));
  for (let track = 1; track <= limit; track += 1) {
    const overlaps = placed.some((p) => p.track === track && startMs < p.endMs && endMs > p.startMs);
    if (!overlaps) return track;
  }
  return -1;
}

/** Minimal SRT cue parser (BOM tolerant, CRLF tolerant, supports multi-line cues and comma/dot ms). */
export function parseSrtCaptions(srtText: string): Caption[] {
  const text = srtText.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n").trim();
  if (text.length === 0) return [];
  const blocks = text.split(/\n{2,}/);
  const captions: Caption[] = [];
  for (const block of blocks) {
    const lines = block.split("\n").map((l) => l.trimEnd());
    const timeLineIndex = lines.findIndex((l) => l.includes("-->"));
    if (timeLineIndex < 0) {
      // Any non-empty block without a timing line is malformed SRT (cue number + text with no timing).
      throw new Error(`Invalid SRT timing line: block has no '-->' timing row (starts with '${block.split("\n")[0] ?? ""}')`);
    }
    const timing = lines[timeLineIndex]!;
    const match = /^(\d{1,2}):(\d{2}):(\d{2})[.,](\d{1,3})\s*-->\s*(\d{1,2}):(\d{2}):(\d{2})[.,](\d{1,3})/.exec(timing);
    if (!match) throw new Error(`Invalid SRT timing line: '${timing}'`);
    const toMs = (h: string, m: string, s: string, ms: string): number =>
      Number(h) * 3600000 + Number(m) * 60000 + Number(s) * 1000 + Number(ms.padEnd(3, "0").slice(0, 3));
    const startMs = toMs(match[1]!, match[2]!, match[3]!, match[4]!);
    const endMs = toMs(match[5]!, match[6]!, match[7]!, match[8]!);
    const body = lines.slice(timeLineIndex + 1).join("\n").trim();
    if (body.length === 0) continue;
    captions.push({ id: `srt-${String(captions.length + 1).padStart(2, "0")}`, text: body, startMs, endMs });
  }
  return captions;
}

/**
 * Extract the exact on-screen copy for a director shot.
 *
 * Red line: the original transcript sentence (`shot.text`) is ALWAYS the primary copy and is kept
 * byte-for-byte (no trimming, no substitutions). Effect params are permitted ONLY when the shot
 * carries no sentence at all, so a stray `keyword` / `headline` / `quote` param can never replace a
 * financial line or strip its figures / qualifiers. A short display label for effect params is
 * stored separately on the render (`displayLabel`), never in `text`.
 */
function copyForDirectorShot(shot: DirectorShotLike): string {
  // 1. The transcript sentence wins verbatim whenever it exists (even if it is only whitespace).
  if (shot.text.length > 0) return shot.text;
  const params = shot.params;
  for (const key of ["headline", "quote", "keyword", "heading", "title", "leadText"]) {
    const value = params[key];
    if (typeof value === "string" && value.trim().length > 0) return value;
  }
  // Last resort: join every string parameter (still verbatim; nothing is invented).
  const strings: string[] = [];
  for (const value of Object.values(params)) {
    if (typeof value === "string" && value.trim().length > 0) strings.push(value);
    else if (Array.isArray(value)) {
      for (const item of value) if (typeof item === "string" && item.trim().length > 0) strings.push(item);
    }
  }
  return strings.join(" / ");
}

/** A short effect label for documentation only; NEVER used as the shot's copy. */
function displayLabelForDirectorShot(shot: DirectorShotLike): string | undefined {
  const params = shot.params;
  for (const key of ["kicker", "leadText", "badgeText", "heading", "title"]) {
    const value = params[key];
    if (typeof value === "string" && value.trim().length > 0) return value.trim();
  }
  return undefined;
}

/* ----------------------------------------------------------------------------- */
/* Main adapter                                                                  */
/* ----------------------------------------------------------------------------- */

/**
 * Convert a Director storyboard (JSON-compatible) + a media mapping table into a
 * `JianyingStoryboardSpec` that the compiler can consume directly.
 */
export function storyboardToJianyingInput(
  storyboard: unknown,
  options: StoryboardToJianyingOptions,
): StoryboardToJianyingResult {
  const board = DirectorStoryboardSchema.parse(storyboard);
  const warnings: AdapterWarning[] = [];
  const missingAssets: MissingAsset[] = [];

  const transcriptDuration = board.transcript.durationMs;
  const explicitDuration = options.durationMs;
  let durationMs = explicitDuration ?? Math.max(transcriptDuration, 1);

  // 1. Sort shots into true timeline order (stable by beatId for deterministic output).
  const orderedShots = [...board.shots].sort(
    (a, b) => a.startMs - b.startMs || a.endMs - b.endMs || a.beatId.localeCompare(b.beatId),
  );

  // 2. Resolve the main video and optional BGM first: both are required/optional inputs that must
  //    never be silently dropped when a caller supplied an unusable value.
  const mainVideoInput = options.resolvedMainVideoPath ?? options.mainVideoPath;
  if (typeof mainVideoInput !== "string" || mainVideoInput.trim().length === 0) {
    throw new Error("mainVideoPath is required: provide an absolute path to the talking-head video.");
  }
  let bgmPath: string | undefined = options.resolvedBgmPath ?? options.bgmPath;
  if (options.bgmPath !== undefined && options.resolvedBgmPath === undefined && options.bgmPath.trim().length === 0) {
    missingAssets.push({ kind: "bgm", path: options.bgmPath, reason: "bgmPath was provided but empty" });
    warnings.push({ code: "MISSING_ASSET", message: "bgmPath was provided but empty; continuing without BGM." });
    bgmPath = undefined;
  }

  // 3. Assign overlay rows deterministically (first-fit, never overlapping on the same row).
  const maxOverlayTracks = options.maxOverlayTracks ?? 8;
  const placed: Array<{ startMs: number; endMs: number; track: number }> = [];
  const trackAssignments: OverlayTrackAssignment[] = [];
  const mappedShots: StoryboardToJianyingResult["mappedShots"] = [];
  const shotRenders: ShotRender[] = [];
  const excludedShotIds: string[] = [];

  for (const shot of orderedShots) {
    const shotId = shot.beatId;
    if (shot.endMs <= shot.startMs) {
      missingAssets.push({ kind: "overlay", shotId, reason: `shot ${shotId} has an invalid window [${shot.startMs}, ${shot.endMs}]` });
      warnings.push({ code: "MISSING_OVERLAY", shotId, message: `shot ${shotId} has an invalid window and was skipped.` });
      excludedShotIds.push(shotId);
      continue;
    }
    if (shot.endMs <= durationMs) {
      // inside the timeline window: nothing to do
    } else if (explicitDuration !== undefined && shot.endMs > explicitDuration) {
      // An explicit caller duration is a hard bound: shots beyond it are excluded, never silently trimmed.
      missingAssets.push({
        kind: "overlay",
        shotId,
        reason: `shot ${shotId} ends at ${shot.endMs}ms beyond durationMs=${explicitDuration}`,
      });
      warnings.push({
        code: "MISSING_OVERLAY",
        shotId,
        message: `shot ${shotId} ends at ${shot.endMs}ms beyond durationMs=${explicitDuration} and was excluded.`,
      });
      excludedShotIds.push(shotId);
      continue;
    } else {
      warnings.push({
        code: "DURATION_EXTENDED",
        message: `shot ${shotId} ends at ${shot.endMs}ms beyond durationMs=${durationMs}; extended duration.`,
      });
      durationMs = shot.endMs;
    }
    const overlayPath = options.resolvedOverlayPaths?.[shotId] ?? options.overlayFilesByShotId[shotId];
    // Passthrough holds (effectId === "passthrough" without a rendered layer) keep the original
    // footage: they are not overlays and are never reported as missing assets. A supplied overlay
    // for a passthrough beat is still honoured below.
    if (overlayPath === undefined && shot.effectId === "passthrough") continue;
    if (overlayPath === undefined || overlayPath.trim().length === 0) {
      missingAssets.push({ kind: "overlay", shotId, reason: `overlay render for shot ${shotId} (${shot.effectId}) was not provided` });
      if (options.allowPlaceholderOverlays === true) {
        // Explicit compatibility switch: keep the shot with a structural placeholder marker so an
        // operator can see what is missing. This is NOT a rendered file and is reported as missing.
        warnings.push({
          code: "MISSING_OVERLAY",
          shotId,
          message: `shot ${shotId} has no rendered overlay; a structural placeholder was inserted because allowPlaceholderOverlays=true.`,
        });
      } else {
        warnings.push({
          code: "MISSING_OVERLAY",
          shotId,
          message: `shot ${shotId} (${shot.effectId}) has no rendered transparent overlay file and was excluded.`,
        });
        excludedShotIds.push(shotId);
        continue;
      }
    }
    const resolvedOverlayPath = overlayPath ?? `placeholder/${encodeURIComponent(shotId)}.mov`;

    // First-fit row: sequential shots may share a row; overlapping shots are pushed to the next row.
    const track = allocateOverlayTrack(placed, shot.startMs, shot.endMs, maxOverlayTracks);
    if (track === -1) {
      missingAssets.push({ kind: "overlay", shotId, reason: `no free overlay track among 1..${maxOverlayTracks}` });
      warnings.push({
        code: "TRACK_CAPACITY_EXCEEDED",
        shotId,
        message: `shot ${shotId} could not be assigned a free overlay track (cap ${maxOverlayTracks}).`,
      });
      excludedShotIds.push(shotId);
      continue;
    }
    placed.push({ startMs: shot.startMs, endMs: shot.endMs, track });

    const text = copyForDirectorShot(shot);
    const displayLabel = displayLabelForDirectorShot(shot);
    const render: ShotRender = {
      shotId,
      overlayClipPath: resolvedOverlayPath,
      ...(text.length > 0 ? { text } : {}),
      animation: { kind: "enter", presetId: shot.effectId },
      nativePresetLabel: shot.effectId,
      overlayTrackIndex: track,
      startMs: shot.startMs,
      endMs: shot.endMs,
    };
    shotRenders.push(ShotRenderSchema.parse(render));
    trackAssignments.push({ shotId, startMs: shot.startMs, endMs: shot.endMs, overlayTrackIndex: track });
    mappedShots.push({
      shotId,
      beatId: shot.beatId,
      effectId: shot.effectId,
      layoutMode: shot.layoutMode,
      startMs: shot.startMs,
      endMs: shot.endMs,
      overlayTrackIndex: track,
      ...(displayLabel !== undefined ? { displayLabel } : {}),
    });
  }

  if (shotRenders.length === 0) {
    throw new Error(
      `No mappable shots: every Director shot is missing a rendered overlay (${missingAssets.map((m) => m.shotId ?? m.kind).join(", ")}). ` +
        "Render the transparent overlays first or provide overlayFilesByShotId.",
    );
  }
  if (options.strictOverlays === true && excludedShotIds.length > 0) {
    throw new Error(`Missing rendered overlays for shot(s): ${excludedShotIds.join(", ")}`);
  }

  // 3. Captions: SRT cues (verbatim) > transcript sentences > whole transcript fallback.
  const captions: Caption[] = [];
  const suppliedCaptions = options.captions ?? [];
  const source = options.srtPath !== undefined ? suppliedCaptions : suppliedCaptions.length > 0 ? suppliedCaptions : undefined;
  if (source !== undefined) {
    for (const caption of source) {
      if (!caption.text.trim() || caption.endMs <= caption.startMs) continue;
      const startMs = Math.max(0, Math.round(caption.startMs));
      const endMs = Math.min(durationMs, Math.round(caption.endMs));
      if (endMs <= startMs) continue;
      captions.push({
        ...caption,
        id: caption.id ?? `caption-${String(captions.length + 1).padStart(2, "0")}`,
        startMs,
        endMs,
      });
    }
    if (captions.length === 0) {
      warnings.push({
        code: "MISSING_ASSET",
        message: "srtPath was provided without usable SRT cues; falling back to transcript sentences.",
      });
    }
  }
  if (captions.length === 0) {
    for (const [i, sentence] of board.transcript.sentences.entries()) {
      if (!sentence.text.trim() || sentence.endMs <= sentence.startMs) continue;
      const startMs = Math.max(0, Math.round(sentence.startMs));
      const endMs = Math.min(durationMs, Math.round(sentence.endMs));
      if (endMs <= startMs) continue;
      captions.push({ id: `caption-${String(i + 1).padStart(2, "0")}`, text: sentence.text, startMs, endMs });
    }
  }
  if (captions.length === 0 && board.transcript.source.trim().length > 0) {
    captions.push({ id: "caption-01", text: board.transcript.source.trim(), startMs: 0, endMs: durationMs });
  }

  // 4. Spec assembly (all copy passes through verbatim).
  const title = options.title ?? `${board.domainPack} · ${board.transcript.source.trim().split(/\n/)[0]?.slice(0, 60) || "Director 分镜"}`;
  const domain = mapDomainPack(board.domainPack);
  const captionStyle: CaptionStyle = {
    styleId: options.captionStyleId ?? domain,
    position: options.captionPosition ?? (domain === "ai-media" ? "center" : "bottom"),
    source: options.captionSource ?? "native",
    ...(options.captionFontSize !== undefined ? { fontSize: options.captionFontSize } : {}),
    ...(options.captionColor !== undefined ? { color: options.captionColor } : {}),
  };

  const spec: JianyingStoryboardSpecInput = {
    id: options.id ?? toKebabId(title),
    title,
    domain,
    aspectRatio: options.aspectRatio ?? "9:16",
    fps: options.fps ?? 30,
    mainVideoPath: toWorkspaceRelative(toLocalFilePath(mainVideoInput), options.workspaceRoot),
    ...(bgmPath !== undefined
      ? { mainAudioPath: toWorkspaceRelative(toLocalFilePath(bgmPath), options.workspaceRoot) }
      : {}),
    durationMs,
    shots: shotRenders.map((shot) => ({
      ...shot,
      overlayClipPath: toWorkspaceRelative(toLocalFilePath(shot.overlayClipPath), options.workspaceRoot),
    })),
    captions,
    captionStyle,
    ...(options.saveAsTitle !== undefined ? { saveAsTitle: options.saveAsTitle } : {}),
  };

  const overlayMediaPaths = shotRenders.map((shot) =>
    toWorkspaceRelative(toLocalFilePath(shot.overlayClipPath), options.workspaceRoot),
  );

  return {
    spec,
    mappedShots,
    missingAssets,
    warnings,
    trackAssignments,
    captions,
    durationMs,
    excludedShotIds,
    mediaPaths: {
      mainVideoPath: spec.mainVideoPath,
      overlayClipPaths: overlayMediaPaths,
      ...(options.srtPath !== undefined ? { srtPath: options.srtPath } : {}),
      ...(options.bgmPath !== undefined && spec.mainAudioPath !== undefined ? { bgmPath: spec.mainAudioPath } : {}),
    },
  };
}

function mapDomainPack(domainPack: string): "finance-insurance" | "ai-media" | "education" | "generic" {
  const lower = domainPack.toLowerCase();
  if (lower.includes("finance") || lower.includes("insurance") || lower.includes("金融") || lower.includes("保险")) return "finance-insurance";
  if (lower.includes("ai") || lower.includes("creator") || lower.includes("自媒体") || lower.includes("media")) return "ai-media";
  if (lower.includes("education") || lower.includes("knowledge") || lower.includes("教学") || lower.includes("知识")) return "education";
  return "generic";
}
