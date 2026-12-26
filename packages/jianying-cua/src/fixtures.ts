/**
 * Domain-agnostic storyboard fixtures for tests/CLI demos.
 *
 * Both fixtures are plain StoryboardSpec values — the compiler never inspects `domain`.
 * `compileFixture` creates the referenced files under a temporary directory when they do not
 * exist on disk, so `skipPathExistenceCheck: false` (the default) can be exercised without
 * touching any user data.
 */
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { JianyingStoryboardSpecInput } from "./types.js";

/** 金融保险口播: 保单解读 / 免责条款提醒 / 理赔流程. */
export function financeInsuranceStoryboard(): JianyingStoryboardSpecInput {
  return {
    id: "finance-insurance-talk",
    title: "保险口播：保单核心条款 3 分钟讲清",
    domain: "finance-insurance",
    aspectRatio: "16:9",
    fps: 30,
    mainVideoPath: "C:/milkfish-assets/finance/main-talk.mp4",
    mainAudioPath: "C:/milkfish-assets/finance/main-talk.wav",
    durationMs: 60000,
    shots: [
      {
        shotId: "hook-title",
        overlayClipPath: "C:/milkfish-assets/finance/overlays/hook-title.mov",
        text: "买保险前，先看懂这 3 条",
        animation: { kind: "enter", presetId: "hook-title-card" },
        nativePresetLabel: "开场文字",
        overlayTrackIndex: 1,
      },
      {
        shotId: "kpi-premium",
        overlayClipPath: "C:/milkfish-assets/finance/overlays/kpi-premium.mov",
        text: "保费占比 12%",
        animation: { kind: "enter", presetId: "kpi-counter-card" },
        overlayTrackIndex: 1,
      },
      {
        shotId: "checklist-claims",
        overlayClipPath: "C:/milkfish-assets/finance/overlays/checklist-claims.mov",
        text: "理赔材料清单",
        animation: { kind: "enter", presetId: "checklist-reveal" },
        overlayTrackIndex: 2,
      },
    ],
    captions: [
      { id: "c1", text: "买保险之前，先看懂这三条", startMs: 600, endMs: 3200 },
      { id: "c2", text: "第一，等待期有多长", startMs: 3600, endMs: 6400 },
      { id: "c3", text: "第二，免责条款写清楚", startMs: 6800, endMs: 9600 },
    ],
    captionStyle: { styleId: "finance", fontSize: 36, color: "#FFFFFF", position: "bottom", source: "native" },
  };
}

/** AI 自媒体测评口播: 大模型工具横评. */
export function aiMediaReviewStoryboard(): JianyingStoryboardSpecInput {
  return {
    id: "ai-media-review",
    title: "AI 自媒体测评：3 款大模型工具横评",
    domain: "ai-media",
    aspectRatio: "9:16",
    fps: 30,
    mainVideoPath: "C:/milkfish-assets/ai-media/main-review.mp4",
    durationMs: 45000,
    shots: [
      {
        shotId: "hook-title",
        overlayClipPath: "C:/milkfish-assets/ai-media/overlays/hook-title.mov",
        text: "AI 工具横评，先看结论",
        animation: { kind: "enter", presetId: "hook-title-card" },
        overlayTrackIndex: 1,
      },
      {
        shotId: "bar-compare",
        overlayClipPath: "C:/milkfish-assets/ai-media/overlays/bar-compare.mov",
        text: "速度对比 3.2x",
        animation: { kind: "enter", presetId: "bar-compare-chart" },
        overlayTrackIndex: 1,
      },
      {
        shotId: "quote-verdict",
        overlayClipPath: "C:/milkfish-assets/ai-media/overlays/quote-verdict.mov",
        text: "结论：场景比参数更重要",
        animation: { kind: "exit", presetId: "quote-spotlight-card" },
        overlayTrackIndex: 2,
      },
    ],
    captions: [
      { id: "a1", text: "三款工具我都实测了一周", startMs: 400, endMs: 3000 },
      { id: "a2", text: "速度对比结果是 3.2 倍", startMs: 3400, endMs: 6200 },
    ],
    captionStyle: { styleId: "ai-review", position: "center", source: "native" },
  };
}

/**
 * Materialize tiny placeholder files for every path referenced by `spec` and return a copy
 * with absolute paths rooted inside a temp dir. Does not touch any real media.
 */
export function materializeFixture(spec: JianyingStoryboardSpecInput): { spec: JianyingStoryboardSpecInput; root: string } {
  const root = mkdtempSync(join(tmpdir(), "milkfish-jianying-cua-"));
  const rewrite = (rel: string): string => {
    const path = join(root, rel);
    // Ensure directories exist (writeFileSync would throw otherwise).
    const dir = join(root, rel.split("/").slice(0, -1).join("/"));
    if (dir !== root) mkdirSync(dir, { recursive: true });
    writeFileSync(path, "placeholder");
    return path;
  };
  const next: JianyingStoryboardSpecInput = {
    ...spec,
    mainVideoPath: rewrite(`main-video${ext(spec.mainVideoPath)}`),
    ...(spec.mainAudioPath ? { mainAudioPath: rewrite(`main-audio${ext(spec.mainAudioPath)}`) } : {}),
    shots: spec.shots.map((shot, i) => ({
      ...shot,
      overlayClipPath: rewrite(`overlays/shot-${i + 1}${ext(shot.overlayClipPath)}`),
    })),
  };
  return { spec: next, root };
}

function ext(p: string): string {
  const base = p.replace(/\\/g, "/").split("/").pop() ?? "";
  const dot = base.lastIndexOf(".");
  return dot > 0 ? base.slice(dot).toLowerCase() : ".mp4";
}
