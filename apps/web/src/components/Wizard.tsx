"use client";
import { JobControls, MasterPicker, NexrenderDownload, useStudio } from "./StudioMasters";
import { hasNumber, invalidInlineEdit, invalidNarration, masterLabels, masterOf, styleBoard } from "../lib/masters";
import { useI18n } from "../lib/i18n";
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowDown,
  Check,
  Clapperboard,
  CopyPlus,
  FileText,
  Film,
  FolderOpen,
  Layers,
  Lock,
  Mic,
  Plus,
  Redo2,
  RefreshCw,
  Scissors,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Undo2,
  Unlock,
  Upload,
  Video,
  Wand2,
} from "lucide-react";
import { REGISTRY } from "@milkfish/catalog/registry";
import {
  AspectRatioSchema,
  STORYBOARD_EXPORT_FORMATS,
  formatTimecode,
  type CompiledStoryboard,
  type StoryboardShot,
  type StoryboardSpec,
} from "@milkfish/schema";
import {
  compileForPreview,
  duplicateShot,
  errorMessage,
  exportFormatLabel,
  sequenceError,
  serializeBoardJson,
  timingFile,
} from "../lib/storyboard";
import { PALETTE_MODE_LABELS } from "../lib/catalog-i18n";
import { shareUrl } from "../lib/share-url";
import { retimeShots } from "../lib/studio";
import {
  AI_CREATOR_EXAMPLE,
  FINANCE_PLAIN_EXAMPLE,
  LAYOUT_OPTIONS,
  SFX_OPTIONS,
  SRT_EXAMPLE,
  WIZARD_DOMAINS,
  WIZARD_SKINS,
  appendWizardShot,
  applyEditableShotField,
  buildRenderCommand,
  detectAspectRatioFromVideo,
  detectScriptFormat,
  getEditableShotFields,
  layoutLabel,
  parseWizardScript,
  replaceShotEffect,
  sfxLabel,
  type LayoutMode,
  type SfxHint,
  type WizardDomainId,
} from "../lib/wizard";
import { ActionFeedback, CopyButton, DownloadButton } from "./Shared";
import { WizardStage, type LocalVideoAsset } from "./WizardStage";

import { ICON_METADATA, VisualKitIcon, type VisualKitIconId } from "@milkfish/visual-kit";
import type { AsrAvailabilitySummary, WebAsrDomain } from "../lib/asr-service";
import type { BrollScanSummary, BrollSlotMatchSummary } from "../lib/broll-service";
import type { QuickPatchAction } from "../lib/director-patch";
import { commercialPalette, themes } from "../lib/wizard-themes";
import { JianyingDelivery, RenderDelivery, requestJson } from "./WizardDelivery";
import {
  AsrAuditBanner,
  AsrGentleGuideCard,
  AutoTrimSilenceCard,
  BrollMountDrawer,
  ShotQuickPatchBar,
  type AsrAuditState,
} from "./WizardProPanels";

function downloadTextFile({
  name,
  mimeType,
  text,
}: {
  name: string;
  mimeType: string;
  text: string;
}) {
  const link = document.createElement("a");
  const href = URL.createObjectURL(new Blob([text], { type: mimeType }));
  link.href = href;
  link.download = name;
  link.style.display = "none";
  document.body.appendChild(link);
  try {
    link.click();
  } finally {
    link.remove();
    setTimeout(() => URL.revokeObjectURL(href), 1000);
  }
}

const RATIO_META: Record<
  StoryboardSpec["aspectRatio"],
  { title: "9:16 竖屏" | "16:9 横屏" | "1:1 方形"; subtitle: "抖音 / 视频号 / 小红书" | "B站 / 横屏视频 / 演示" | "图文卡片 / 信息流" }
> = {
  "9:16": { title: "9:16 竖屏", subtitle: "抖音 / 视频号 / 小红书" },
  "16:9": { title: "16:9 横屏", subtitle: "B站 / 横屏视频 / 演示" },
  "1:1": { title: "1:1 方形", subtitle: "图文卡片 / 信息流" },
};

const FORMAT_LABELS = {
  plain: "纯口播逐字稿 · 自动拆句估算节奏",
  srt: "字幕时间轴 · 自动对齐精准节奏",
  annotated: "时间轴批注稿 · 按毫秒精准编排",
} as const;

const PLACEMENT_KEYS = {
  cover: "全画覆盖",
  split: "分屏展示",
  pip: "画中画",
} as const;

interface DirectorShotMeta {
  beatId: string;
  intent?: string;
  mediaSlot?: { query: string; mood?: string; preferredDurationMs?: number };
}

function toApiDomain(domainId: WizardDomainId): WebAsrDomain {
  return domainId === "general-explainer" ? "general-knowledge" : domainId;
}

function isLightPalette(paletteId: string): boolean {
  const mode = REGISTRY.palettes.find((p) => p.id === paletteId)?.mode;
  return mode === "light" || mode === "wireframe";
}

export default function Wizard({
  narration,
  board,
  setBoard,
  onUndo,
  onRedo,
  onOpenInspector,
  onSwitchToLibrary,
}: {
  board: StoryboardSpec;
  setBoard: (
    next: StoryboardSpec | ((prev: StoryboardSpec) => StoryboardSpec),
  ) => void;
  onUndo?: () => void;
  onRedo?: () => void;
  onOpenInspector: (index: number) => void;
  onSwitchToLibrary: () => void;
  narration?: React.RefObject<string>;
}) {
  const { tr, lang, local, nameOf } = useI18n();
  const { edits, setEdits, rotation } = useStudio();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [domainId, setDomainId] = useState<WizardDomainId>("finance-insurance");
  const [script, setScript] = useState<string>(FINANCE_PLAIN_EXAMPLE);
  useEffect(() => { if (narration) narration.current = script; }, [narration, script]);
  const [projectTitle, setProjectTitle] = useState<string>(
    board.shots.length ? board.title : tr("港险分红演示表拆解"),
  );
  useEffect(() => {
    const titlePairs: Array<[string, string]> = [
      ["港险分红演示表拆解", "Insurance Dividend Breakdown"],
      ["AI 剪辑工作流实测", "AI Editing Workflow Review"],
      ["SRT 字幕精准配镜示例", "SRT Subtitle Sync Example"],
    ];
    setProjectTitle((prev) => {
      for (const [zh, en] of titlePairs) {
        if (lang === "en" && prev === zh) return en;
        if (lang === "zh" && prev === en) return zh;
      }
      return prev;
    });
  }, [lang]);
  const previousScript = useRef("");
  const [generating, setGenerating] = useState(false);
  const [summary, setSummary] = useState<number>();
  const [durationMs, setDurationMs] = useState<number>();
  const [icons, setIcons] = useState<Record<string, VisualKitIconId>>({});
  const [wizardError, setWizardError] = useState("");
  const [lockedIds, setLockedIds] = useState<Set<string>>(() => new Set());
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [activeTimeMs, setActiveTimeMs] = useState(800);
  const [localVideo, setLocalVideo] = useState<LocalVideoAsset | null>(null);
  const [videoError, setVideoError] = useState("");
  const [fitToVideo, setFitToVideo] = useState(true);
  const [autoTrimSilence, setAutoTrimSilence] = useState(true);
  const [measuredTrimMs, setMeasuredTrimMs] = useState<number>();
  const [asrAvailability, setAsrAvailability] = useState<AsrAvailabilitySummary | null>(null);
  const [allowCloudAsr, setAllowCloudAsr] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [asrAudit, setAsrAudit] = useState<AsrAuditState | null>(null);
  const [showAsrGuide, setShowAsrGuide] = useState(false);

  const [brollFolderPath, setBrollFolderPath] = useState("");
  const [brollScanning, setBrollScanning] = useState(false);
  const [brollSummary, setBrollSummary] = useState<BrollScanSummary | null>(null);
  const [brollError, setBrollError] = useState("");
  const [brollMatches, setBrollMatches] = useState<Record<string, BrollSlotMatchSummary>>({});

  const [directorMeta, setDirectorMeta] = useState<Record<string, DirectorShotMeta>>({});
  const [patching, setPatching] = useState(false);
  const [patchFeedback, setPatchFeedback] = useState("");
  const [patchError, setPatchError] = useState("");
  const [manualNumericEdits, setManualNumericEdits] = useState<Record<string, boolean>>({});
  const [originalShotParams, setOriginalShotParams] = useState<Record<string, Record<string, unknown>>>({});

  const [includeAlpha, setIncludeAlpha] = useState(false);
  const [showAllPalettes, setShowAllPalettes] = useState(false);
  const [showMoreProExports, setShowMoreProExports] = useState(false);

  const videoUrlRef = useRef<string | null>(null);
  const pendingUrlRef = useRef<string | null>(null);
  const probeElRef = useRef<HTMLVideoElement | null>(null);
  const probeTokenRef = useRef(0);

  function cancelActiveProbe() {
    probeTokenRef.current += 1;
    const probe = probeElRef.current;
    if (probe) {
      probe.onloadedmetadata = null;
      probe.onerror = null;
      probe.removeAttribute("src");
      probe.load();
      probeElRef.current = null;
    }
    if (pendingUrlRef.current) {
      URL.revokeObjectURL(pendingUrlRef.current);
      pendingUrlRef.current = null;
    }
  }

  useEffect(() => {
    const controller = new AbortController();
    requestJson("/api/asr/transcribe", undefined, controller.signal)
      .then((res) => {
        if (!controller.signal.aborted) setAsrAvailability(res);
      })
      .catch(() => {
        /* Silent detection: never interrupt Step 1 with network noise. */
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    return () => {
      cancelActiveProbe();
      if (videoUrlRef.current) {
        URL.revokeObjectURL(videoUrlRef.current);
        videoUrlRef.current = null;
      }
    };
  }, []);

  const detectedFormat = useMemo(() => detectScriptFormat(script), [script]);
  const estimatedSegments = useMemo(() => {
    try {
      return parseWizardScript(
        script,
        fitToVideo && localVideo ? localVideo.durationMs : undefined,
      );
    } catch {
      return [];
    }
  }, [script, fitToVideo, localVideo]);

  const compiled = useMemo<CompiledStoryboard | undefined>(() => {
    if (!board.shots.length) return undefined;
    try {
      return compileForPreview(board);
    } catch {
      return undefined;
    }
  }, [board]);

  const timelineErr = compiled ? sequenceError(compiled, lang) : "";
  const narrationError = board.shots.some(shot =>
    invalidNarration(edits.get(shot.shotId)?.source, shot.notes?.trim() ?? ""));
  const validCompiled = timelineErr || narrationError ? undefined : compiled;

  const compatibleEffects = useMemo(
    () =>
      REGISTRY.effects.filter((e) =>
        e.spec.supportedAspectRatios.includes(board.aspectRatio),
      ),
    [board.aspectRatio],
  );

  function handleSelectDomain(nextId: WizardDomainId) {
    setDomainId(nextId);
    const domain = WIZARD_DOMAINS.find((d) => d.id === nextId)!;
    const defaultSkin = WIZARD_SKINS.find((s) => s.id === domain.defaultSkinId);
    if (defaultSkin) {
      setBoard({ ...board, paletteId: defaultSkin.paletteId });
    }
  }

  function loadExample(
    kind: "finance" | "ai" | "srt",
  ) {
    setWizardError("");
    if (kind === "finance") {
      setDomainId("finance-insurance");
      setScript(FINANCE_PLAIN_EXAMPLE);
      setProjectTitle(tr("港险分红演示表拆解"));
      setBoard({
        ...board,
        paletteId: "noir-amber",
        aspectRatio: "9:16",
      });
    } else if (kind === "ai") {
      setDomainId("ai-creator");
      setScript(AI_CREATOR_EXAMPLE);
      setProjectTitle(tr("AI 剪辑工作流实测"));
      setBoard({
        ...board,
        paletteId: "cyber-graphite",
        aspectRatio: "16:9",
      });
    } else {
      setDomainId("finance-insurance");
      setScript(SRT_EXAMPLE);
      setProjectTitle(tr("SRT 字幕精准配镜示例"));
      setBoard({
        ...board,
        paletteId: "noir-amber",
        aspectRatio: "9:16",
      });
    }
  }

  async function runSrtGlossaryCheck(srtContent: string, domainOverride?: WizardDomainId) {
    try {
      const res = await requestJson("/api/asr/transcribe", {
        srtText: srtContent,
        domain: toApiDomain(domainOverride ?? domainId),
      });
      if (typeof res.srt === "string" && res.srt.trim()) {
        setScript(res.srt);
      }
      setAsrAudit({
        auditSummary: res.auditSummary,
        providerLabel: res.providerLabel,
        corrections: Array.isArray(res.corrections) ? res.corrections : [],
        needsSetup: false,
      });
      setShowAsrGuide(false);
    } catch {
      /* Keep raw imported text gracefully if file is plain prose or custom timing. */
    }
  }

  async function handleScriptFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const content = await file.text();
      setScript(content);
      setProjectTitle(file.name.replace(/\.(srt|txt|md)$/i, ""));
      setWizardError("");
      if (/\.srt$/i.test(file.name) || content.includes("-->")) {
        await runSrtGlossaryCheck(content);
      } else {
        setAsrAudit(null);
      }
    } catch {
      setWizardError(tr("无法读取文本文件，请确认文件编码为 UTF-8。"));
    }
  }

  async function handleTranscribeVideo(targetFile?: File) {
    const file = targetFile ?? localVideo?.file;
    if (!file) return;
    // Silent detect redline: if no local recognizer and cloud is not enabled, show gentle guide instead of failing!
    const canRunReal =
      Boolean(asrAvailability?.readyLocal) ||
      Boolean(allowCloudAsr && asrAvailability?.readyCloud);
    if (asrAvailability && !canRunReal) {
      setShowAsrGuide(true);
    }
    setTranscribing(true);
    setWizardError("");
    try {
      const form = new FormData();
      form.set("domain", toApiDomain(domainId));
      form.set("allowCloud", allowCloudAsr ? "true" : "false");
      form.set("file", file, file.name);
      const res = await requestJson("/api/asr/transcribe", form);
      if (res.availability) setAsrAvailability(res.availability);
      if (typeof res.estimatedSilenceTrimMs === "number") {
        setMeasuredTrimMs(res.estimatedSilenceTrimMs);
      }
      // Hard PM Redline 1: NEVER overwrite script box with synthetic vad-segments placeholders.
      if (!res.needsSetup && typeof res.srt === "string" && res.srt.trim()) {
        setScript(res.srt);
        setShowAsrGuide(false);
      } else if (res.needsSetup) {
        setShowAsrGuide(true);
      }
      setAsrAudit({
        auditSummary: res.auditSummary,
        providerLabel: res.providerLabel,
        corrections: Array.isArray(res.corrections) ? res.corrections : [],
        needsSetup: Boolean(res.needsSetup),
        vadSegmentCount: res.vadSegmentCount,
        estimatedSilenceTrimMs: res.estimatedSilenceTrimMs,
      });
    } catch (err) {
      setShowAsrGuide(true);
      setWizardError(errorMessage(err));
    } finally {
      setTranscribing(false);
    }
  }

  async function handleScanBroll(
    folderOverride?: string,
    metaOverride?: Record<string, DirectorShotMeta>,
  ) {
    const targetFolder = (folderOverride ?? brollFolderPath).trim();
    if (!targetFolder) return;
    setBrollScanning(true);
    setBrollError("");
    try {
      const metaSource = metaOverride ?? directorMeta;
      const slots = Object.values(metaSource)
        .filter((m) => m.mediaSlot?.query)
        .map((m) => ({
          beatId: m.beatId,
          query: m.mediaSlot!.query,
          aspectRatio: board.aspectRatio,
          domain: toApiDomain(domainId),
        }));
      const res: BrollScanSummary = await requestJson("/api/broll/scan", {
        folderPath: targetFolder,
        domain: toApiDomain(domainId),
        aspectRatio: board.aspectRatio,
        ...(slots.length > 0 && { slots }),
      });
      setBrollFolderPath(res.sanitizedPath);
      setBrollSummary(res);
      setBrollMatches(res.slotMatches ?? {});
    } catch (err) {
      setBrollError(errorMessage(err));
    } finally {
      setBrollScanning(false);
    }
  }

  function clearBrollLibrary() {
    setBrollSummary(null);
    setBrollMatches({});
    setBrollError("");
  }

  function handleVideoFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    cancelActiveProbe();
    setVideoError("");
    const token = ++probeTokenRef.current;
    const url = URL.createObjectURL(file);
    pendingUrlRef.current = url;

    const probe = document.createElement("video");
    probeElRef.current = probe;
    probe.preload = "metadata";
    probe.src = url;
    probe.onloadedmetadata = () => {
      if (token !== probeTokenRef.current) {
        URL.revokeObjectURL(url);
        return;
      }
      const width = probe.videoWidth;
      const height = probe.videoHeight;
      const durationSec = probe.duration;
      probe.onloadedmetadata = null;
      probe.onerror = null;
      probe.removeAttribute("src");
      probe.load();
      probeElRef.current = null;
      pendingUrlRef.current = null;

      if (
        !Number.isFinite(width) ||
        !Number.isFinite(height) ||
        width <= 0 ||
        height <= 0 ||
        !Number.isFinite(durationSec) ||
        durationSec <= 0
      ) {
        URL.revokeObjectURL(url);
        setVideoError(tr("无法读取视频画幅或时长，请确认是有效的本地视频文件。"));
        return;
      }

      if (videoUrlRef.current) URL.revokeObjectURL(videoUrlRef.current);
      videoUrlRef.current = url;
      const durationMs = Math.max(1000, Math.round(durationSec * 1000));
      const detectedRatio = detectAspectRatioFromVideo(width, height);
      setLocalVideo({ file, url, name: file.name, width, height, durationMs });
      setBoard((prev) => ({ ...prev, aspectRatio: detectedRatio }));
    };
    probe.onerror = () => {
      if (token !== probeTokenRef.current) {
        URL.revokeObjectURL(url);
        return;
      }
      probe.onloadedmetadata = null;
      probe.onerror = null;
      probe.removeAttribute("src");
      probe.load();
      probeElRef.current = null;
      pendingUrlRef.current = null;
      URL.revokeObjectURL(url);
      setVideoError(tr("无法解析该视频文件，请确认格式为浏览器支持的 MP4 / MOV / WebM。"));
    };
  }

  function clearLocalVideo() {
    cancelActiveProbe();
    if (videoUrlRef.current) {
      URL.revokeObjectURL(videoUrlRef.current);
      videoUrlRef.current = null;
    }
    setLocalVideo(null);
    setMeasuredTrimMs(undefined);
    setVideoError("");
  }

  async function handleGenerate(preserveLocked = false, target?: number) {
    setGenerating(true);
    setWizardError("");
    setPatchFeedback("");
    setPatchError("");
    try {
      const result = await requestJson("/api/director/plan", {
        scriptText: script,
        domainPack: toApiDomain(domainId),
        themeId: themes[board.paletteId] ?? board.paletteId,
        aspectRatio: board.aspectRatio,
        title: projectTitle.trim() || board.title,
        durationMs: fitToVideo && localVideo ? localVideo.durationMs : undefined,
        autoTrimSilence,
        existingShots: preserveLocked ? board.shots.filter(s => s.beatId).map(s => ({
          beatId: s.beatId, layoutMode: s.layoutMode ?? "overlay", sfxHint: s.sfxHint ?? null,
          locked: lockedIds.has(s.shotId),
        })) : undefined,
      });
      let next: StoryboardSpec = result.storyboard;
      if (target !== undefined) {
        const old = board.shots[target]!;
        const shot = next.shots.find(s => s.beatId === old.beatId);
        if (!shot || lockedIds.has(old.shotId)) throw Error(tr("无法重算此镜，请先解锁并核对原稿"));
        next = { ...board, shots: board.shots.map((s, i) => i === target ?
          { ...shot, startMs: old.startMs, endMs: old.endMs } : s) };
      } else if (preserveLocked) {
        const retained = board.shots.filter(s => lockedIds.has(s.shotId));
        next.shots = [...next.shots.filter(s => !lockedIds.has(s.shotId)), ...retained]
          .sort((a, b) => a.startMs - b.startMs);
      }
      const invalid = sequenceError(compileForPreview(next));
      if (invalid) throw Error(invalid);
      if (!preserveLocked) {
        setLockedIds(new Set());
        setManualNumericEdits({});
        setOriginalShotParams(
          Object.fromEntries(next.shots.map((s) => [s.shotId, structuredClone(s.params ?? {})])),
        );
        const symbol = domainId === "finance-insurance" ? "shield" : domainId === "ai-creator" ? "cpu-ai" : "document";
        setIcons(Object.fromEntries(next.shots.map(s => [s.shotId, symbol])));
      } else {
        setOriginalShotParams((prev) => ({
          ...prev,
          ...Object.fromEntries(
            next.shots
              .filter((s) => !prev[s.shotId])
              .map((s) => [s.shotId, structuredClone(s.params ?? {})]),
          ),
        }));
      }
      const nextMeta: Record<string, DirectorShotMeta> = {};
      if (Array.isArray(result.shots)) {
        for (const s of result.shots as DirectorShotMeta[]) {
          if (s.beatId) nextMeta[s.beatId] = { beatId: s.beatId, intent: s.intent, mediaSlot: s.mediaSlot };
        }
      }
      setDirectorMeta(nextMeta);
      previousScript.current = script;
      setDurationMs(result.durationMs);
      setSummary(result.summary.entityCount);
      setEdits(prev => new Map(next.shots.map((s, i) => {
        const retained = target !== undefined ? i !== target : preserveLocked && lockedIds.has(s.shotId);
        return [s.shotId, (retained && prev.get(s.shotId)) || { source: s.notes ?? "" }];
      })));
      setBoard(rotation ? styleBoard(next, "auto") : next);
      setSelectedIndex(target ?? 0);
      const shot = next.shots[target ?? 0]!;
      setActiveTimeMs(shot.startMs + Math.round((shot.endMs - shot.startMs) * .45));
      setStep(2);
      if (brollSummary?.sanitizedPath) {
        void handleScanBroll(brollSummary.sanitizedPath, nextMeta);
      }
    } catch (err) {
      setWizardError(errorMessage(err));
    } finally {
      setGenerating(false);
    }
  }

  async function applyLocalPatch(
    idx: number,
    payload: { quickAction?: QuickPatchAction; instruction?: string },
  ): Promise<boolean> {
    const shot = board.shots[idx];
    if (!shot) return false;
    setPatchFeedback("");
    setPatchError("");

    // Handle local-only manually appended shots (no beatId) seamlessly
    if (!shot.beatId) {
      if (payload.quickAction === "lock" || payload.quickAction === "unlock") {
        toggleLock(shot.shotId);
        setPatchFeedback(payload.quickAction === "lock" ? tr("已锁定当前镜头") : tr("已解锁当前镜头"));
        return true;
      }
      if (payload.quickAction === "light_skin" || payload.quickAction === "dark_skin") {
        const nextPal = payload.quickAction === "light_skin" ? "wireframe-neutral" : "noir-amber";
        setBoard({ ...board, paletteId: nextPal });
        setPatchFeedback(tr("已切换视觉皮肤，其余分镜保持不变"));
        return true;
      }
      if (payload.quickAction === "slower") {
        updateShotDuration(idx, 500);
        setPatchFeedback(tr("已放慢 0.5 秒"));
        return true;
      }
      setPatchError(tr("手动新增镜头请展开下方「更多调整」修改"));
      return false;
    }

    setPatching(true);
    try {
      const currentShots = board.shots
        .filter((s) => s.beatId)
        .map((s) => ({
          beatId: s.beatId!,
          startMs: s.startMs,
          endMs: s.endMs,
          effectId: s.effectId,
          intent: directorMeta[s.beatId!]?.intent,
          layoutMode: s.layoutMode ?? "overlay",
          sfxHint: s.sfxHint ?? null,
          params: s.params ?? {},
          locked: lockedIds.has(s.shotId),
          manual: Boolean(manualNumericEdits[s.shotId]),
          manualNumeric: Boolean(manualNumericEdits[s.shotId]),
        }));

      const res = await requestJson("/api/director/patch", {
        scriptText: script,
        domainPack: toApiDomain(domainId),
        aspectRatio: board.aspectRatio,
        themeId: themes[board.paletteId] ?? board.paletteId,
        title: board.title,
        durationMs: fitToVideo && localVideo ? localVideo.durationMs : undefined,
        beatId: shot.beatId,
        currentShots,
        ...payload,
      });

      const nextBoard: StoryboardSpec = res.storyboard;
      const nextLocked = new Set<string>();
      if (Array.isArray(res.shots)) {
        const lockedByBeat = new Set(
          (res.shots as Array<{ beatId: string; locked?: boolean }>)
            .filter((s) => s.locked)
            .map((s) => s.beatId),
        );
        for (const s of nextBoard.shots) {
          if (s.beatId && lockedByBeat.has(s.beatId)) nextLocked.add(s.shotId);
        }
      }
      setLockedIds(nextLocked);
      setBoard(rotation ? styleBoard(nextBoard, "auto") : nextBoard);
      setDurationMs(res.durationMs);
      const nextIdx = Math.min(idx, Math.max(0, nextBoard.shots.length - 1));
      setSelectedIndex(nextIdx);
      const activeShot = nextBoard.shots[nextIdx];
      if (activeShot) {
        setActiveTimeMs(activeShot.startMs + Math.round((activeShot.endMs - activeShot.startMs) * 0.45));
      }
      setPatchFeedback(res.appliedDescription || tr("已应用局部微调"));
      return true;
    } catch (err) {
      setPatchError(errorMessage(err));
      return false;
    } finally {
      setPatching(false);
    }
  }

  function selectShot(index: number) {
    const shot = board.shots[index];
    setSelectedIndex(index);
    if (shot) {
      setActiveTimeMs(
        shot.startMs + Math.round((shot.endMs - shot.startMs) * 0.45),
      );
    }
  }

  function patchShot(index: number, patch: Partial<StoryboardShot>) {
    const nextShots = board.shots.map((shot, i) =>
      i === index ? { ...shot, ...patch } : shot,
    );
    setBoard({ ...board, shots: nextShots });
  }

  function updateShotDuration(index: number, deltaMs: number) {
    const shot = board.shots[index];
    if (!shot) return;
    const entry = REGISTRY.effects.find((e) => e.spec.id === shot.effectId);
    const minMs = entry?.spec.timing.minDurationMs ?? 1000;
    const maxMs = entry?.spec.timing.maxDurationMs ?? 15000;
    const nextDuration = Math.max(
      minMs,
      Math.min(maxMs, shot.endMs - shot.startMs + deltaMs),
    );
    const nextShots = retimeShots(
      board.shots,
      index,
      shot.startMs,
      nextDuration,
      true,
    );
    setBoard({ ...board, shots: nextShots });
  }

  function moveShot(index: number, offset: -1 | 1) {
    const target = index + offset;
    if (target < 0 || target >= board.shots.length) return;
    const copy = board.shots.slice();
    const [item] = copy.splice(index, 1);
    copy.splice(target, 0, item!);
    let cursor = 0;
    const retimed = copy.map((shot) => {
      const dur = shot.endMs - shot.startMs;
      const next = { ...shot, startMs: cursor, endMs: cursor + dur };
      cursor += dur;
      return next;
    });
    setBoard({ ...board, shots: retimed });
    setSelectedIndex(target);
  }

  function deleteShot(index: number) {
    const removed = board.shots[index];
    const remaining = board.shots.filter((_, i) => i !== index);
    let cursor = 0;
    const retimed = remaining.map((shot) => {
      const dur = shot.endMs - shot.startMs;
      const next = { ...shot, startMs: cursor, endMs: cursor + dur };
      cursor += dur;
      return next;
    });
    setBoard({ ...board, shots: retimed });
    if (removed) {
      setLockedIds((prev) => {
        const next = new Set(prev);
        next.delete(removed.shotId);
        return next;
      });
    }
    setSelectedIndex((idx) => Math.max(0, Math.min(idx, retimed.length - 1)));
  }

  function toggleLock(shotId: string) {
    setLockedIds((prev) => {
      const next = new Set(prev);
      if (next.has(shotId)) next.delete(shotId);
      else next.add(shotId);
      return next;
    });
  }

  const boardJson = useMemo(() => {
    if (!validCompiled) return "";
    try {
      return serializeBoardJson(board);
    } catch {
      return "";
    }
  }, [board, validCompiled]);

  const renderCommand = useMemo(
    () =>
      buildRenderCommand({
        storyboardFile: "milkfish-storyboard.json",
        videoFile: localVideo?.name ?? "source.mp4",
        outputFile: "final-output.mp4",
        includeAlpha,
      }),
    [localVideo?.name, includeAlpha],
  );

  const primaryProFormats = [
    "remotion-tsx",
    "fcpxml",
    "after-effects-jsx",
    "jianying-json",
    "srt",
  ] as const;
  const extraProFormats = STORYBOARD_EXPORT_FORMATS.filter(
    (f) => !(primaryProFormats as readonly string[]).includes(f),
  );

  const currentDomain = WIZARD_DOMAINS.find(d => d.id === domainId)!;
  const master = rotation ? "auto" : masterOf(board.paletteId);
  const currentSkin = WIZARD_SKINS.find((s) => s.paletteId === board.paletteId);
  const currentPalette = REGISTRY.palettes.find((p) => p.id === board.paletteId);

  return (
    <ActionFeedback>
      <div className="wizardShell" data-testid="milkfish-wizard">
        {/* Step Indicator Bar */}
        <div className="wizStepperBar">
          <div className="wizStepper" role="tablist" aria-label={tr("三步出片向导")}>
            {[
              { id: 1 as const, num: "01", title: tr("放稿子与风格"), desc: tr("文稿 · 皮肤 · 原片") },
              {
                id: 2 as const,
                num: "02",
                title: tr("分镜微调与预览"),
                desc: board.shots.length
                  ? local(`${board.shots.length} 镜已就绪`, `${board.shots.length} shots ready`)
                  : tr("可视化卡片微调"),
              },
              { id: 3 as const, num: "03", title: tr("一键导出交付"), desc: tr("成片 · 剪映 · 工程") },
            ].map((item, idx) => {
              const disabled = (item.id > 1 && board.shots.length === 0) || (item.id === 3 && !validCompiled);
              const isCurrent = step === item.id;
              const isDone = step > item.id && board.shots.length > 0;
              return (
                <React.Fragment key={item.id}>
                  {idx > 0 && (
                    <span
                      className={
                        step > idx ? "wizStepLine active" : "wizStepLine"
                      }
                      aria-hidden
                    />
                  )}
                  <button
                    type="button"
                    role="tab"
                    aria-selected={isCurrent}
                    disabled={disabled}
                    className={
                      isCurrent
                        ? "wizStepBtn current"
                        : isDone
                          ? "wizStepBtn done"
                          : "wizStepBtn"
                    }
                    onClick={() => !disabled && setStep(item.id)}
                  >
                    <span className="wizStepNum">
                      {isDone ? <Check size={13} /> : item.num}
                    </span>
                    <span className="wizStepText">
                      <strong>{item.title}</strong>
                      <small>{item.desc}</small>
                    </span>
                  </button>
                </React.Fragment>
              );
            })}
          </div>
        </div>

        {/* STEP 1: SCRIPT, DOMAIN & STYLE */}
        {step === 1 && (
          <section className="wizContainer wizStep1" aria-label={tr("第 1 步：放稿子与风格")}>
            <div className="wizHero">
              <div className="wizHeroBadge">
                <Sparkles size={13} />
                {tr("三步极速出片 · 告别命令行与手写时间轴")}
              </div>
              <h1>{tr("把口播稿变成有质感的高级分镜成片")}</h1>
              <p>
                {tr("直接粘贴纯口播逐字稿或 SRT 字幕，选好领域与视觉皮肤，自动拆句配镜并支持本地原视频实时叠加预览。")}
              </p>
            </div>

            <div className="wizSetupGrid">
              {/* Left: Script + Optional Local Video */}
              <div className="wizStack">
                <div className="wizCard">
                  <div className="wizCardHead">
                    <div>
                      <h2>{tr("1. 粘贴口播文稿或 SRT 字幕")}</h2>
                      <small>{tr(FORMAT_LABELS[detectedFormat])}</small>
                    </div>
                    <label className="wizFileBtn">
                      <Upload size={14} />
                      {tr("导入 .srt / .txt")}
                      <input
                        type="file"
                        accept=".srt,.txt,.md,text/plain"
                        onChange={handleScriptFile}
                        hidden
                      />
                    </label>
                  </div>

                  <div className="wizPresetRow">
                    <span className="wizPresetLabel">{tr("一键体验真实示例：")}</span>
                    <button
                      type="button"
                      className="wizChipBtn"
                      data-testid="load-finance-example"
                      onClick={() => loadExample("finance")}
                    >
                      {tr("金融口播示例")}
                    </button>
                    <button
                      type="button"
                      className="wizChipBtn"
                      data-testid="load-ai-example"
                      onClick={() => loadExample("ai")}
                    >
                      {tr("AI 自媒体测评示例")}
                    </button>
                    <button
                      type="button"
                      className="wizChipBtn"
                      data-testid="load-srt-example"
                      onClick={() => loadExample("srt")}
                    >
                      {tr("SRT 字幕示例")}
                    </button>
                  </div>

                  <textarea
                    className="wizScriptInput"
                    aria-label={tr("口播逐字稿或 SRT 字幕")}
                    rows={8}
                    value={script}
                    onChange={(e) => {
                      setScript(e.target.value);
                      setWizardError("");
                    }}
                    placeholder={tr("直接粘贴口播逐字稿（按句或换行自动拆分），或粘贴 SRT 字幕内容…")}
                  />

                  <div className="wizScriptFoot">
                    <span className="wizFormatPill">
                      <FileText size={13} />
                      {detectedFormat === "srt"
                        ? tr("已识别字幕时间轴")
                        : detectedFormat === "annotated"
                          ? tr("已识别时间轴批注")
                          : tr("纯口播文本 · 自动估时")}
                    </span>
                    <code>
                      {local(
                        `预计 ${estimatedSegments.length} 镜 · ${formatTimecode(estimatedSegments.at(-1)?.endMs ?? 0)}`,
                        `Est. ${estimatedSegments.length} shots · ${formatTimecode(estimatedSegments.at(-1)?.endMs ?? 0)}`,
                      )}
                    </code>
                  </div>

                  {asrAudit && <AsrAuditBanner audit={asrAudit} />}
                  {showAsrGuide && asrAvailability && (
                    <AsrGentleGuideCard
                      availability={asrAvailability}
                      allowCloud={allowCloudAsr}
                      onToggleCloud={setAllowCloudAsr}
                      onImportSrt={handleScriptFile}
                      onRunTranscribe={() => void handleTranscribeVideo()}
                      canTranscribeVideo={Boolean(localVideo?.file)}
                      transcribing={transcribing}
                    />
                  )}
                </div>

                {/* Optional Local Video Preview (Zero Upload) + Auto Trim Silence */}
                <div className="wizCard wizVideoCard">
                  <div className="wizCardHead">
                    <div>
                      <h2>
                        {tr("2. 绑定本地原视频预览")}{" "}
                        <span className="wizOptional">{tr("可选 · 本机处理")}</span>
                      </h2>
                      <small>
                        {tr("浏览器读取画幅与时长。选择原片出片时才传给本机渲染器，限 256 MB、8 分钟内。")}
                      </small>
                    </div>
                    {!localVideo && (
                      <label className="wizFileBtn">
                        <Video size={14} />
                        {tr("选择本地视频")}
                        <input
                          type="file"
                          accept=".mp4,.mov,.webm,video/mp4,video/quicktime,video/webm"
                          onChange={handleVideoFile}
                          hidden
                        />
                      </label>
                    )}
                  </div>

                  {localVideo ? (
                    <div className="wizVideoBound">
                      <video
                        src={localVideo.url}
                        muted
                        playsInline
                        controls
                        className="wizVideoThumb"
                      />
                      <div className="wizVideoInfo">
                        <strong>{localVideo.name}</strong>
                        <div className="wizVideoMetaRow">
                          <code>
                            {localVideo.width} × {localVideo.height}
                          </code>
                          <code>{formatTimecode(localVideo.durationMs)}</code>
                          <span className="wizMicroBadge">
                            {tr("已识别")} {detectAspectRatioFromVideo(localVideo.width, localVideo.height)}
                          </span>
                        </div>
                        <label className="wizCheckRow">
                          <input
                            type="checkbox"
                            checked={fitToVideo && detectedFormat === "plain"}
                            disabled={detectedFormat !== "plain"}
                            onChange={(e) => setFitToVideo(e.target.checked)}
                          />
                          {detectedFormat === "plain"
                            ? tr("按原片时长自动对齐纯口播节奏")
                            : tr("当前为带时间轴字幕，已保留精准时间码")}
                        </label>
                        <div className="row" style={{ gap: 8, marginTop: 4, flexWrap: "wrap" }}>
                          <button
                            type="button"
                            className="wizTranscribeBtn"
                            data-testid="video-transcribe-btn"
                            disabled={transcribing}
                            onClick={() => void handleTranscribeVideo()}
                          >
                            <Mic size={13} />
                            {transcribing ? tr("正在听写字幕…") : tr("一键听写字幕")}
                          </button>
                          <label className="wizFileBtn">
                            {tr("更换视频")}
                            <input
                              type="file"
                              accept=".mp4,.mov,.webm,video/mp4,video/quicktime,video/webm"
                              onChange={handleVideoFile}
                              hidden
                            />
                          </label>
                          <button type="button" onClick={clearLocalVideo}>
                            {tr("移除")}
                          </button>
                        </div>
                        {asrAvailability?.recommendedMode === "srt-fallback" && (
                          <small className="wizBrollHint" data-testid="asr-fallback-hint">
                            {tr("本机未装离线语音包 · 点击仅探测停顿时长，推荐直接导入 .srt 字幕")}
                          </small>
                        )}
                      </div>
                    </div>
                  ) : (
                    <label className="wizVideoDrop">
                      <Film size={20} />
                      <span>
                        {tr("点击选择本地 MP4 / MOV 口播原片，支持一键听写字幕与自动剪气口")}
                      </span>
                      <input
                        type="file"
                        accept=".mp4,.mov,.webm,video/mp4,video/quicktime,video/webm"
                        onChange={handleVideoFile}
                        hidden
                      />
                    </label>
                  )}

                  <AutoTrimSilenceCard
                    enabled={autoTrimSilence}
                    onChange={setAutoTrimSilence}
                    hasVideo={Boolean(localVideo)}
                    videoDurationMs={localVideo?.durationMs}
                    scriptDurationMs={estimatedSegments.at(-1)?.endMs ?? 15000}
                    measuredTrimMs={measuredTrimMs}
                  />

                  {videoError && <p role="alert">{videoError}</p>}
                </div>

                {/* Collapsible Local B-roll Zero-Copy Mount */}
                <BrollMountDrawer
                  folderPath={brollFolderPath}
                  onFolderPathChange={setBrollFolderPath}
                  scanning={brollScanning}
                  summary={brollSummary}
                  error={brollError}
                  onScan={() => void handleScanBroll()}
                  onClear={clearBrollLibrary}
                />
              </div>

              {/* Right: Domain, Commercial Visual Skin, Aspect Ratio */}
              <div className="wizStack">
                <div className="wizCard">
                  <div className="wizCardHead">
                    <div>
                      <h2>{tr("3. 选择内容领域与视觉风格")}</h2>
                      <small>{tr("自动匹配高转化动效组合、排版花字与音效节奏")}</small>
                    </div>
                  </div>

                  <label className="wizFieldLabel">
                    {tr("项目名称")}
                    <input
                      type="text"
                      value={projectTitle}
                      onChange={(e) => setProjectTitle(e.target.value)}
                      placeholder={tr("例如：港险分红演示表拆解")}
                    />
                  </label>

                  <div className="wizSectionBlock">
                    <span className="wizSubTitle">{tr("内容领域")}</span>
                    <div className="wizDomainList" role="radiogroup" aria-label={tr("内容领域")}>
                      {WIZARD_DOMAINS.map((domain) => {
                        const active = domainId === domain.id;
                        return (
                          <button
                            key={domain.id}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            className={
                              active ? "wizDomainCard active" : "wizDomainCard"
                            }
                            onClick={() => handleSelectDomain(domain.id)}
                          >
                            <div className="wizDomainTop">
                              <strong>{local(domain.nameZh, domain.nameEn)}</strong>
                              <span className="wizMicroBadge">{local(domain.badge, domain.badgeEn)}</span>
                            </div>
                            <small>{local(domain.subtitle, domain.subtitleEn)}</small>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="wizSectionBlock">
                    <div className="row spread">
                      <span className="wizSubTitle">{tr("商业视觉皮肤")}</span>
                      <button
                        type="button"
                        className="wizLinkBtn"
                        onClick={() => setShowAllPalettes((v) => !v)}
                      >
                        {showAllPalettes ? tr("收起更多色板") : tr("全部色板")}
                      </button>
                    </div>
                    <div className="wizSkinGrid" role="radiogroup" aria-label={tr("商业视觉皮肤")}>
                      {WIZARD_SKINS.map((skin) => {
                        const palette = commercialPalette(skin.paletteId);
                        const active = board.paletteId === skin.paletteId;
                        return (
                          <button
                            key={skin.id}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            className={
                              active ? "wizSkinCard active" : "wizSkinCard"
                            }
                            onClick={() =>
                              setBoard({ ...board, paletteId: skin.paletteId })
                            }
                          >
                            {palette && (
                              <div
                                className="wizSkinPreview"
                                style={{
                                  background: palette.tokens.bg,
                                  color: palette.tokens.inkPrimary,
                                  borderColor: palette.tokens.stroke,
                                }}
                              >
                                <span
                                  className="wizSkinBar"
                                  style={{ background: palette.tokens.accent }}
                                />
                                <span
                                  className="wizSkinBar short"
                                  style={{
                                    background: palette.tokens.accentAlt,
                                  }}
                                />
                              </div>
                            )}
                            <div className="wizSkinMeta">
                              <strong>{local(skin.nameZh, skin.nameEn)}</strong>
                              <small>{local(skin.tag, skin.tagEn)}</small>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                    {showAllPalettes && (
                      <select
                        aria-label={tr("查看全部色板")}
                        value={board.paletteId}
                        onChange={(e) =>
                          setBoard({ ...board, paletteId: e.target.value })
                        }
                        style={{ marginTop: 8 }}
                      >
                        {REGISTRY.palettes.map((p) => (
                          <option key={p.id} value={p.id}>
                            {nameOf(p)} ({PALETTE_MODE_LABELS[lang][p.mode]})
                          </option>
                        ))}
                      </select>
                    )}
                  </div>

                  <div className="wizSectionBlock">
                    <span className="wizSubTitle">{tr("视频画幅")}</span>
                    <div className="wizRatioGrid" role="radiogroup" aria-label={tr("视频画幅")}>
                      {AspectRatioSchema.options.map((ratio) => {
                        const active = board.aspectRatio === ratio;
                        return (
                          <button
                            key={ratio}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            className={
                              active ? "wizRatioBtn active" : "wizRatioBtn"
                            }
                            onClick={() =>
                              setBoard({ ...board, aspectRatio: ratio })
                            }
                          >
                            <span
                              className="wizRatioGlyph"
                              data-ratio={ratio}
                              aria-hidden
                            />
                            <strong>{tr(RATIO_META[ratio].title)}</strong>
                            <small>{tr(RATIO_META[ratio].subtitle)}</small>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {wizardError && <p role="alert">{wizardError}</p>}

                  <div className="wizStep1Actions">
                    <button
                      type="button"
                      className="primary wizPrimaryCta"
                      data-testid="wizard-generate-btn" disabled={generating}
                      onClick={() => handleGenerate(lockedIds.size > 0 && previousScript.current === script)}
                    >
                      <Wand2 size={16} />
                      {generating ? tr("正在拆镜…") : tr("生成分镜方案")}
                      <ArrowRight size={15} />
                    </button>
                    {board.shots.length > 0 && (
                      <button
                        type="button"
                        className="wizSecondaryCta"
                        onClick={() => setStep(2)}
                      >
                        {tr("保留当前")} {board.shots.length} {tr("镜，直接去微调")}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* STEP 2: VISUAL STORYBOARD CARDS + LIVE STAGE */}
        {step === 2 && (
          <section className="wizContainer wizStep2" aria-label={tr("第 2 步：可视化分镜卡片与实时预览")}>
            <div className="wizToolbarBar">
              <div className="wizToolbarLeft">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="wizGhostBtn"
                >
                  <ArrowLeft size={15} />
                  {tr("改稿子 / 风格")}
                </button>
                <input
                  className="wizInlineTitle"
                  aria-label={tr("分镜标题")}
                  value={board.title}
                  onChange={(e) => {
                    setBoard({ ...board, title: e.target.value });
                    setProjectTitle(e.target.value);
                  }}
                />
                <span className="wizSummaryPill">
                  {local(
                    `${board.shots.length} 镜 · ${formatTimecode(validCompiled?.totalDurationMs ?? 0)}`,
                    `${board.shots.length} shots · ${formatTimecode(validCompiled?.totalDurationMs ?? 0)}`,
                  )}
                </span>
                <button
                  type="button"
                  className={autoTrimSilence ? "wizStatusToggle active" : "wizStatusToggle"}
                  data-testid="step2-trim-toggle"
                  onClick={() => setAutoTrimSilence((v) => !v)}
                  title={
                    localVideo
                      ? tr("出片时自动剪除 >0.6 秒静音停顿")
                      : tr("上传原片后自动剪除 >0.6 秒静音气口")
                  }
                >
                  <Scissors size={12} />
                  {autoTrimSilence ? tr("自动剪气口：开") : tr("自动剪气口：关")}
                </button>
                {brollSummary && (
                  <span className="wizStatusBadge" data-testid="step2-broll-badge">
                    <FolderOpen size={12} />
                    {tr("空镜库 · 匹配")} {Object.keys(brollMatches).length} {tr("镜")}
                  </span>
                )}
              </div>
              <div className="wizToolbarRight">
                <button
                  type="button"
                  aria-label={tr("撤销")}
                  title={tr("撤销")}
                  disabled={!onUndo}
                  onClick={onUndo}
                >
                  <Undo2 size={15} />
                </button>
                <button
                  type="button"
                  aria-label={tr("重做")}
                  title={tr("重做")}
                  disabled={!onRedo}
                  onClick={onRedo}
                >
                  <Redo2 size={15} />
                </button>
                <button
                  type="button"
                  data-testid="wizard-regenerate-btn" disabled={generating}
                  title={
                    lockedIds.size
                      ? local(
                          `重新排镜，保留已锁定的 ${lockedIds.size} 镜`,
                          `Rebuild while keeping ${lockedIds.size} locked shots`,
                        )
                      : tr("按当前文稿和领域重新排镜")
                  }
                  onClick={() => handleGenerate(true)}
                >
                  <RefreshCw size={14} />
                  {tr("重排")}
                  {lockedIds.size > 0
                    ? local(`（留 ${lockedIds.size} 锁）`, ` (${lockedIds.size} locked)`)
                    : ""}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const next = appendWizardShot(board, domainId);
                    setBoard(next);
                    selectShot(next.shots.length - 1);
                  }}
                >
                  <Plus size={14} />
                  {tr("加一镜")}
                </button>
                <button
                  type="button"
                  className="primary"
                  data-testid="wizard-to-export-btn"
                  disabled={!validCompiled}
                  onClick={() => setStep(3)}
                >
                  {tr("下一步：一键导出")}
                  <ArrowRight size={15} />
                </button>
              </div>
            </div>

            {summary !== undefined && <p className="wizUsageHint" data-testid="director-summary">
              {local(currentDomain.nameZh, currentDomain.nameEn)} {tr("· 原稿提取")} {summary} {tr("项事实")}
            </p>}
            {wizardError && <p role="alert">{wizardError}</p>}
            {timelineErr && <p role="alert">{timelineErr}</p>}

            {narrationError && <p role="alert">{tr("请保留原稿中的否定、风险提示和数字限定。")}</p>}
            <MasterPicker />
            <div className="wizEditorGrid">
              {/* Left: Shot Cards */}
              <div className="wizShotList">
                {board.shots.map((shot, idx) => {
                  const spec = REGISTRY.effects.find(
                    (e) => e.spec.id === shot.effectId,
                  )?.spec;
                  const isLocked = lockedIds.has(shot.shotId);
                  const isSelected = selectedIndex === idx;
                  const durationSec = ((shot.endMs - shot.startMs) / 1000).toFixed(1);
                  const editableFields = getEditableShotFields(shot, lang);
                  const shotMeta = shot.beatId ? directorMeta[shot.beatId] : undefined;
                  const brollMatch = shot.beatId ? brollMatches[shot.beatId] : undefined;
                  const hasManualNumericWarning = Boolean(manualNumericEdits[shot.shotId]);

                  return (
                    <article
                      key={shot.shotId}
                      data-testid={`wizard-shot-card-${idx}`}
                      className={
                        isSelected
                          ? "wizShotCard selected"
                          : "wizShotCard"
                      }
                      data-locked={isLocked}
                      onClick={() => {
                        if (!isSelected) {
                          setPatchFeedback("");
                          setPatchError("");
                          selectShot(idx);
                        }
                      }}
                    >
                      <div className="wizShotHead">
                        <button
                          type="button"
                          className="wizShotTitleBtn"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (!isSelected) {
                              setPatchFeedback("");
                              setPatchError("");
                            }
                            selectShot(idx);
                          }}
                        >
                          <span className="wizShotIndex">
                            {String(idx + 1).padStart(2, "0")}
                          </span>
                          <code className="wizShotTime">
                            {formatTimecode(shot.startMs)} –{" "}
                            {formatTimecode(shot.endMs)}
                          </code>
                          <span className="wizShotDuration">{durationSec}s</span>
                          <strong>{spec ? local(spec.nameZh, spec.name) : shot.effectId}</strong>
                        </button>

                        <div className="wizShotBadges">
                          <span className="wizMicroBadge layout">
                            <Layers size={11} />
                            {layoutLabel(shot.layoutMode, lang)}
                          </span>
                          <span className="wizMicroBadge sfx">
                            ♪ {sfxLabel(shot.sfxHint, lang)}
                          </span>
                          <button
                            type="button"
                            className={
                              isLocked ? "wizLockBtn locked" : "wizLockBtn"
                            }
                            aria-pressed={isLocked}
                            data-testid={`wizard-lock-shot-${idx}`}
                            title={
                              isLocked
                                ? tr("本镜已锁定，重排时不会被覆盖")
                                : tr("锁定本镜，防止重排误改")
                            }
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleLock(shot.shotId);
                            }}
                          >
                            {isLocked ? <Lock size={13} /> : <Unlock size={13} />}
                            {isLocked ? tr("已锁定") : tr("锁定")}
                          </button>
                        </div>
                      </div>

                      {/* Optional B-roll Match / MediaSlot Suggestion Pill */}
                      {(brollMatch || shotMeta?.mediaSlot) && (
                        <div className="wizBrollSlotRow" data-testid={`shot-broll-slot-${idx}`}>
                          <Film size={12} />
                          {brollMatch ? (
                            <span>
                              {tr("已匹配本地空镜：")}<strong>{brollMatch.fileName}</strong>
                              <span className="wizBrollSlotMeta">
                                · {tr(PLACEMENT_KEYS[brollMatch.recommendedPlacement])} {tr("· 已静音防串音")}
                              </span>
                            </span>
                          ) : (
                            <span>
                              {tr("空镜建议：可配「")}<strong>{shotMeta!.mediaSlot!.query}</strong>{tr("」画面")}
                              <span className="wizBrollSlotMeta">{tr("（第一步挂载本地文件夹后自动匹配）")}</span>
                            </span>
                          )}
                        </div>
                      )}

                      {/* Block 1: Spoken Sentence */}
                      <div
                        className="wizSpokenRow"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <span className="wizQuoteMark" aria-hidden>
                          {tr("口播")}
                        </span>
                        <input
                          type="text"
                          aria-label={local(`第 ${idx + 1} 镜口播原句`, `Shot ${idx + 1} narration`)}
                          value={shot.notes ?? ""}
                          placeholder={tr("输入对应口播原句…")}
                          onFocus={() => {
                            if (!isSelected) selectShot(idx);
                            // Preserve an existing draft's narration before its first edit.
                            const source = shot.notes?.trim();
                            if (source && !edits.get(shot.shotId)?.source.trim()) {
                              setEdits(prev => new Map(prev).set(shot.shotId, { ...prev.get(shot.shotId), source }));
                            }
                          }}
                          onChange={(e) => patchShot(idx, { notes: e.target.value })}
                        />
                      </div>

                      {/* Selected Card: Max 4 clean blocks by default (PM Redline 3) */}
                      {isSelected && (
                        <div
                          className="wizTweakDrawer"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {/* Block 2: Natural-Language + High-Frequency Shortcut Patch Bar */}
                          <ShotQuickPatchBar
                            isLocked={isLocked}
                            isLightPalette={isLightPalette(board.paletteId)}
                            patching={patching}
                            feedback={patchFeedback}
                            error={patchError}
                            onQuickAction={(action) => void applyLocalPatch(idx, { quickAction: action })}
                            onSubmitInstruction={(instruction) => applyLocalPatch(idx, { instruction })}
                          />

                          <JobControls shot={shot} />
                          {/* Block 3: Core Copy & Number Quick Edits (+ gentle self-check tag on manual financial edits) */}
                          {editableFields.length > 0 && (
                            <div className="wizInlineFields">
                              {hasManualNumericWarning && (
                                <div className="wizManualFactTag" data-testid="manual-fact-warning">
                                  <span>{tr("已手改数字 · 建议核对原稿数据确保准确")}</span>
                                  {originalShotParams[shot.shotId] && (
                                    <button
                                      type="button"
                                      className="wizLinkBtn"
                                      data-testid="restore-original-params"
                                      onClick={() => {
                                        patchShot(idx, {
                                          params: structuredClone(originalShotParams[shot.shotId]!),
                                        });
                                        setManualNumericEdits((prev) => {
                                          const copy = { ...prev };
                                          delete copy[shot.shotId];
                                          return copy;
                                        });
                                      }}
                                    >
                                      {tr("恢复原稿数据")}
                                    </button>
                                  )}
                                </div>
                              )}
                              {editableFields.map((field) => (
                                <label
                                  key={field.key}
                                  className="wizInlineField"
                                >
                                  <span>{field.label}</span>
                                  <input
                                    type={
                                      field.kind === "number" ? "number" : "text"
                                    }
                                    step="any"
                                    maxLength={field.maxLength}
                                    defaultValue={field.value}
                                    key={shot.shotId + ":" + field.key + ":" + field.value}
                                    placeholder={field.placeholder}
                                    onBlur={(e) => {
                                      const nextVal = e.target.value;
                                      const numeric = field.kind === "number" || hasNumber(field.value) || hasNumber(nextVal);
                                      if (nextVal !== field.value) {
                                        const source = edits.get(shot.shotId)?.source || shot.notes || "";
                                        if (invalidInlineEdit(source, field.value, nextVal, numeric)) {
                                          e.target.value = field.value;
                                          setPatchError(tr("请保留原稿中的否定、风险提示和数字限定。"));
                                          return;
                                        }
                                        setPatchError("");
                                      }
                                      const updated = applyEditableShotField(
                                        shot,
                                        field,
                                        nextVal,
                                      );
                                      if (updated !== shot) {
                                        if (numeric) {
                                          setManualNumericEdits((prev) => ({
                                            ...prev,
                                            [shot.shotId]: true,
                                          }));
                                        }
                                        patchShot(idx, updated);
                                      }
                                    }}
                                    onKeyDown={(e) => {
                                      if (e.key === "Enter") {
                                        e.currentTarget.blur();
                                      }
                                    }}
                                  />
                                </label>
                              ))}
                            </div>
                          )}

                          {/* Block 4: Collapsed-by-default More Adjustments Drawer */}
                          <details className="wizMoreDrawer" data-testid={`wizard-more-drawer-${idx}`}>
                            <summary>{tr("展开更多调整（布局 · 音效 · 动效 · 图标 · 排序）")}</summary>
                            <div className="wizMoreContent">
                              {/* Layout mode pills */}
                              <div className="wizTweakRow">
                                <span className="wizTweakLabel">{tr("布局模式")}</span>
                                <div className="wizPillGroup">
                                  {LAYOUT_OPTIONS.map((opt) => (
                                    <button
                                      key={opt.value}
                                      type="button"
                                      title={local(opt.hint, opt.hintEn)}
                                      aria-pressed={
                                        (shot.layoutMode ?? "overlay") === opt.value
                                      }
                                      onClick={() =>
                                        patchShot(idx, {
                                          layoutMode: opt.value as LayoutMode,
                                        })
                                      }
                                    >
                                      {local(opt.short, opt.shortEn)}
                                    </button>
                                  ))}
                                </div>
                              </div>

                              {/* SFX pills */}
                              <div className="wizTweakRow">
                                <span className="wizTweakLabel">{tr("转场音效")}</span>
                                <div className="wizPillGroup">
                                  {SFX_OPTIONS.map((opt) => (
                                    <button
                                      key={opt.badge}
                                      type="button"
                                      aria-pressed={
                                        (shot.sfxHint ?? "") === opt.value
                                      }
                                      onClick={() =>
                                        patchShot(idx, {
                                          sfxHint: opt.value
                                            ? (opt.value as SfxHint)
                                            : undefined,
                                        })
                                      }
                                    >
                                      {local(opt.label, opt.labelEn)}
                                    </button>
                                  ))}
                                </div>
                              </div>

                              <div className="wizTweakRow">
                                <span className="wizTweakLabel">{tr("矢量图标")}</span>
                                <details style={{ flex: 1 }}>
                                  <summary>
                                    {(() => {
                                      const iconMeta = ICON_METADATA.find(i => i.id === icons[shot.shotId]);
                                      return iconMeta ? local(iconMeta.labelZh, iconMeta.labelEn) : tr("无");
                                    })()} {tr("· 选择图标")}
                                  </summary>
                                  <div className="wizIconGrid">
                                    <button type="button" onClick={() => {
                                      const copy = { ...icons };
                                      delete copy[shot.shotId];
                                      setIcons(copy);
                                    }}>{tr("无")}</button>
                                    {ICON_METADATA.map(i => {
                                      const iconLabel = local(i.labelZh, i.labelEn);
                                      return (
                                        <button type="button" key={i.id} title={iconLabel} aria-label={iconLabel}
                                          style={{ background: commercialPalette(board.paletteId)?.tokens.surface }}
                                          aria-pressed={icons[shot.shotId] === i.id}
                                          onClick={() => setIcons({ ...icons, [shot.shotId]: i.id })}>
                                          <VisualKitIcon iconId={i.id} theme={themes[board.paletteId]} size={28} />
                                        </button>
                                      );
                                    })}
                                  </div>
                                </details>
                                {shot.beatId && <button type="button" disabled={isLocked || generating}
                                  onClick={() => handleGenerate(true, idx)}>{tr("重算此镜")}</button>}
                              </div>

                              {/* Effect replacement */}
                              <div className="wizTweakRow">
                                <span className="wizTweakLabel">{tr("替换动效")}</span>
                                <div className="wizEffectSwapRow">
                                  <select
                                    aria-label={local(`第 ${idx + 1} 镜动效样式`, `Shot ${idx + 1} effect`)}
                                    value={shot.effectId}
                                    onChange={(e) => {
                                      const next = replaceShotEffect(
                                        board,
                                        idx,
                                        e.target.value,
                                      );
                                      setBoard(next);
                                    }}
                                  >
                                    {compatibleEffects.map((e) => (
                                      <option key={e.spec.id} value={e.spec.id}>
                                        {local(e.spec.nameZh, e.spec.name)}
                                      </option>
                                    ))}
                                  </select>
                                  <button
                                    type="button"
                                    onClick={() => onOpenInspector(idx)}
                                    title={tr("打开完整参数精调器")}
                                  >
                                    <SlidersHorizontal size={14} />
                                    {tr("精调")}
                                  </button>
                                </div>
                              </div>

                              {/* Shot Utility Footer */}
                              <div className="wizShotFoot">
                                <div className="row" style={{ gap: 6 }}>
                                  <button
                                    type="button"
                                    onClick={() => updateShotDuration(idx, -500)}
                                  >
                                    −0.5s
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => updateShotDuration(idx, 500)}
                                  >
                                    +0.5s
                                  </button>
                                </div>
                                <div className="row" style={{ gap: 4 }}>
                                  <button
                                    type="button"
                                    aria-label={tr("上移本镜")}
                                    disabled={idx === 0}
                                    onClick={() => moveShot(idx, -1)}
                                  >
                                    <ArrowUp size={14} />
                                  </button>
                                  <button
                                    type="button"
                                    aria-label={tr("下移本镜")}
                                    disabled={idx === board.shots.length - 1}
                                    onClick={() => moveShot(idx, 1)}
                                  >
                                    <ArrowDown size={14} />
                                  </button>
                                  <button
                                    type="button"
                                    aria-label={tr("复制本镜")}
                                    onClick={() => {
                                      const next = duplicateShot(board, idx, true);
                                      if (next === board) return;
                                      const original = edits.get(shot.shotId);
                                      if (original) {
                                        setEdits(prev => new Map(prev).set(next.shots[idx + 1]!.shotId, original));
                                      }
                                      setBoard(next);
                                      selectShot(idx + 1);
                                    }}
                                  >
                                    <CopyPlus size={14} />
                                  </button>
                                  <button
                                    type="button"
                                    aria-label={tr("删除本镜")}
                                    disabled={board.shots.length <= 1}
                                    onClick={() => deleteShot(idx)}
                                  >
                                    <Trash2 size={14} />
                                  </button>
                                </div>
                              </div>
                            </div>
                          </details>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>

              {/* Right: Sticky Live Stage */}
              <div className="wizStageCol">
                <WizardStage
                  compiled={validCompiled}
                  board={board}
                  activeTimeMs={activeTimeMs}
                  onSeek={setActiveTimeMs}
                  onSelectShot={setSelectedIndex}
                  onChangePalette={(paletteId) =>
                    setBoard({ ...board, paletteId })
                  }
                  icons={icons}
                  localVideo={localVideo}
                />
              </div>
            </div>
          </section>
        )}

        {/* STEP 3: ONE-CLICK EXPORT & DELIVERY */}
        {step === 3 && (
          <section className="wizContainer wizStep3" aria-label={tr("第 3 步：一键导出与交付")}>
            <div className="wizExportBanner">
              <div>
                <span className="wizHeroBadge">
                  <Check size={13} />
                  {validCompiled ? tr("分镜方案已校验通过") : tr("请先检查分镜方案")}
                </span>
                <h1>{board.title}</h1>
                <p>
                  {tr("共")} <strong>{board.shots.length} {tr("镜")}</strong> {tr("· 总时长")}{" "}
                  <code>{formatTimecode(validCompiled?.totalDurationMs ?? 0)}</code>{" "}
                  {tr("· 画幅")} <code>{board.aspectRatio}</code> {tr("· 视觉皮肤")}{" "}
                  <strong>
                    {master ? tr(masterLabels[master]) : currentSkin
                      ? local(currentSkin.nameZh, currentSkin.nameEn)
                      : currentPalette
                        ? nameOf(currentPalette)
                        : ""}
                  </strong>
                </p>
              </div>
              <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
                <button type="button" onClick={() => setStep(2)}>
                  <ArrowLeft size={15} />
                  {tr("返回微调分镜")}
                </button>
                <button type="button" onClick={onSwitchToLibrary}>
                  <Clapperboard size={15} />
                  {tr("在专业动效库查看")}
                </button>
              </div>
            </div>

            {!validCompiled && (
              <p role="alert">
                {timelineErr || tr("当前分镜为空或存在时间重叠，请先返回第 2 步检查。")}
              </p>
            )}

            <div className="wizDeliveryGrid">
              {/* Delivery 1: Direct MP4 Render */}
              <article className="wizDeliveryCard featured" data-testid="delivery-mp4">
                <div className="wizDeliveryTag">{tr("推荐 · 直接发视频平台")}</div>
                <h2>{tr("导出成品视频 MP4")}</h2>
                <p>
                  {tr("自动把所有动效白膜、花字与转场音效直接叠加到你的口播视频上，导出可直接发抖音、视频号或 B 站的成品 MP4。")}
                </p>

                <RenderDelivery
                  board={board}
                  file={localVideo?.file}
                  icons={icons}
                  durationMs={durationMs}
                  disabled={!validCompiled}
                  autoTrimSilence={autoTrimSilence}
                  onToggleAutoTrim={setAutoTrimSilence}
                />

                <details className="wizAdvancedDrawer" data-testid="advanced-render-drawer">
                  <summary>{tr("高级本地渲染命令（开发者可展开查看）")}</summary>
                  <div className="wizDeliveryActions">
                    <DownloadButton
                      label={tr("第 1 步：保存分镜方案")}
                      subject={tr("分镜方案文件")}
                      disabled={!boardJson}
                      download={() =>
                        downloadTextFile({
                          name: "milkfish-storyboard.json",
                          mimeType: "application/json",
                          text: boardJson,
                        })
                      }
                    />
                    <CopyButton
                      label={tr("第 2 步：复制本地合成指令")}
                      subject={tr("本地合成指令")}
                      value={renderCommand}
                    />
                  </div>

                  <label className="wizCheckRow" style={{ marginTop: 8 }}>
                    <input
                      type="checkbox"
                      checked={includeAlpha}
                      onChange={(e) => setIncludeAlpha(e.target.checked)}
                    />
                    {tr("额外输出透明通道叠加层（overlay-alpha.mov）")}
                  </label>
                  <div className="wizCmdBox">
                    <code>{renderCommand}</code>
                  </div>
                </details>
              </article>

              {/* Delivery 2: Jianying Auto Draft */}
              <article className="wizDeliveryCard" data-testid="delivery-jianying-cua">
                <div className="wizDeliveryTag">{tr("剪映二次精修")}</div>
                {validCompiled && <JianyingDelivery board={board}
                  onDownload={text => downloadTextFile({ name: "milkfish-jianying-cua-plan.json",
                    mimeType: "application/json", text })} />}
              </article>

              {/* Delivery 3: Pro Engineering Exports */}
              <article className="wizDeliveryCard" data-testid="delivery-pro-exports">
                <div className="wizDeliveryTag">{tr("剪辑师 & AI 协同")}</div>
                <h2>{tr("专业剪辑软件与 AI 协同")}</h2>
                <p>
                  {tr("适合交给剪辑师导入 PR / 达芬奇 / Final Cut / AE，或把指令复制给外部 AI 剪辑助手继续精修。")}
                </p>

                {validCompiled && (
                  <div className="wizProList">
                    <NexrenderDownload board={board} />
                    {primaryProFormats.map((fmt) => {
                      const file = timingFile(validCompiled, fmt);
                      const fmtLabel = exportFormatLabel(fmt, lang);
                      return (
                        <div className="wizProRow" key={fmt}>
                          <strong>{fmtLabel}</strong>
                          <div className="row" style={{ gap: 6 }}>
                            <CopyButton
                              label={tr("复制")}
                              subject={fmtLabel}
                              value={file.text}
                            />
                            <DownloadButton
                              label={file.extension}
                              subject={fmtLabel}
                              download={() => downloadTextFile(file)}
                            />
                          </div>
                        </div>
                      );
                    })}

                    {showMoreProExports &&
                      extraProFormats.map((fmt) => {
                        const file = timingFile(validCompiled, fmt);
                        const fmtLabel = exportFormatLabel(fmt, lang);
                        return (
                          <div className="wizProRow" key={fmt}>
                            <strong>{fmtLabel}</strong>
                            <div className="row" style={{ gap: 6 }}>
                              <CopyButton
                                label={tr("复制")}
                                subject={fmtLabel}
                                value={file.text}
                              />
                              <DownloadButton
                                label={file.extension}
                                subject={fmtLabel}
                                download={() => downloadTextFile(file)}
                              />
                            </div>
                          </div>
                        );
                      })}
                  </div>
                )}

                <div className="wizProExtras">
                  <button
                    type="button"
                    className="wizLinkBtn"
                    onClick={() => setShowMoreProExports((v) => !v)}
                  >
                    {showMoreProExports
                      ? tr("收起网页时间轴格式")
                      : tr("展开 GSAP / CSS 网页工程")}
                  </button>
                  <div className="row" style={{ gap: 6, flexWrap: "wrap" }}>
                    <CopyButton
                      label={tr("复制给 AI 助手的分镜指令")}
                      subject={tr("AI 助手分镜指令")}
                      value={validCompiled?.mcpShortPrompt ?? ""}
                    />
                    <CopyButton
                      label={tr("复制分享链接")}
                      subject={tr("分享链接")}
                      value={validCompiled ? shareUrl(board) : ""}
                    />
                  </div>
                </div>
              </article>
            </div>
          </section>
        )}
      </div>
    </ActionFeedback>
  );
}
