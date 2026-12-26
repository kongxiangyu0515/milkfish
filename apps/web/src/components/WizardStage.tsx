"use client";
import { useI18n } from "../lib/i18n";
import React, { useEffect, useRef, useState } from "react";
import {
  Pause,
  Play,
  Scan,
  StepBack,
  StepForward,
  Volume2,
  VolumeX,
} from "lucide-react";
import { getViewport } from "@milkfish/catalog";
import { TestPresenter, WizardArt, cameraWindows, canvasSize } from "./WizardArt";
import type { VisualKitIconId } from "@milkfish/visual-kit";
import { commercialPalette } from "../lib/wizard-themes";
import {
  formatTimecode,
  type CompiledStoryboard,
  type StoryboardSpec,
} from "@milkfish/schema";
import { errorMessage, sequencePreview } from "../lib/storyboard";
import { stepFrame } from "../lib/studio";
import { layoutLabel, sfxLabel, WIZARD_SKINS } from "../lib/wizard";

export interface LocalVideoAsset {
  file: File;
  url: string;
  name: string;
  width: number;
  height: number;
  durationMs: number;
}

export function WizardStage({
  compiled,
  board,
  activeTimeMs,
  onSeek,
  onSelectShot,
  onChangePalette,
  icons,
  localVideo,
}: {
  compiled?: CompiledStoryboard;
  board: StoryboardSpec;
  activeTimeMs: number;
  onSeek: (timeMs: number) => void;
  onSelectShot: (index: number) => void;
  onChangePalette: (paletteId: string) => void;
  icons?: Record<string, VisualKitIconId>;
  localVideo?: LocalVideoAsset | null;
}) {
  const { tr, lang, local, nameOf } = useI18n();
  const [playing, setPlaying] = useState(false);
  const [safeGuides, setSafeGuides] = useState(board.aspectRatio === "9:16");
  const [muted, setMuted] = useState(true);
  const videoRef = useRef<HTMLVideoElement>(null);
  const startRef = useRef(0);
  const endMs = compiled?.totalDurationMs ?? 0;

  useEffect(() => {
    if (board.aspectRatio === "9:16") setSafeGuides(true);
  }, [board.aspectRatio]);

  useEffect(() => {
    if (!playing || !endMs) return;
    startRef.current = activeTimeMs >= endMs ? 0 : activeTimeMs;
    const origin = performance.now() - startRef.current;
    let raf = 0;
    function tick(now: number) {
      const next = Math.min(endMs, Math.max(0, now - origin));
      onSeek(next);
      if (next >= endMs) {
        setPlaying(false);
      } else {
        raf = requestAnimationFrame(tick);
      }
    }
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // Intentionally start/stop RAF only on playing/endMs transitions
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, endMs]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !localVideo) return;
    const targetSec = Math.min(
      Math.max(0, activeTimeMs / 1000),
      Math.max(0, (localVideo.durationMs - 40) / 1000),
    );
    if (playing) {
      if (Math.abs(video.currentTime - targetSec) > 0.35) {
        video.currentTime = targetSec;
      }
      if (video.paused) {
        video.play().catch(() => {});
      }
    } else {
      if (!video.paused) video.pause();
      if (Math.abs(video.currentTime - targetSec) > 0.08) {
        video.currentTime = targetSec;
      }
    }
  }, [activeTimeMs, playing, localVideo]);

  const { width, height } = getViewport(board.aspectRatio);
  let active: ReturnType<typeof sequencePreview> = null;
  let previewErr = "";
  if (compiled && compiled.resolvedShots.length > 0) {
    try {
      active = sequencePreview(
        compiled,
        Math.min(activeTimeMs, compiled.totalDurationMs),
      );
    } catch (err) {
      previewErr = errorMessage(err, lang);
    }
  }

  const stageMaxWidth =
    board.aspectRatio === "9:16"
      ? "min(100%, 244px)"
      : board.aspectRatio === "1:1"
        ? "min(100%, 340px)"
        : "100%";

  function togglePlay() {
    if (!endMs) return;
    if (!playing && activeTimeMs >= endMs) {
      onSeek(0);
    }
    setPlaying((p) => !p);
  }

  function step(deltaFrames: number) {
    if (!endMs) return;
    setPlaying(false);
    onSeek(stepFrame(activeTimeMs, deltaFrames, board.fps, endMs));
  }

  const mode = active?.layoutMode;
  const slot = mode === "pip-bl" || mode === "pip-br" || mode === "split" ? cameraWindows(board.aspectRatio)[mode] : undefined;
  const size = canvasSize(board.aspectRatio);
  const cameraStyle = slot ? {
    left: slot.x / size.width * 100 + "%", top: slot.y / size.height * 100 + "%",
    width: slot.w / size.width * 100 + "%", height: slot.h / size.height * 100 + "%",
  } : undefined;
  const hasOverlay = Boolean(active?.overlay);

  return (
    <div className="wizStageCard">
      <div className="wizStageHeader">
        <div className="wizStageMeta">
          <span className="wizDotLive" aria-hidden />
          <strong>{tr("实时预览舞台")}</strong>
          <code>{board.aspectRatio}</code>
        </div>
        <div className="row" style={{ gap: 6 }}>
          {localVideo && (
            <button
              type="button"
              className="wizPillBtn"
              aria-pressed={!muted}
              onClick={() => setMuted((m) => !m)}
              title={muted ? tr("开启原视频声音") : tr("静音原视频")}
            >
              {muted ? <VolumeX size={14} /> : <Volume2 size={14} />}
              {muted ? tr("静音") : tr("原声")}
            </button>
          )}
          <button
            type="button"
            className="wizPillBtn"
            aria-pressed={safeGuides}
            data-testid="safe-guide-toggle"
            onClick={() => setSafeGuides((v) => !v)}
            title={tr("切换抖音 / 视频号安全区参考线，防止遮挡右侧点赞与底部字幕区")}
          >
            <Scan size={14} />
            {board.aspectRatio === "9:16" ? tr("9:16 安全区") : tr("安全区参考线")}
          </button>
        </div>
      </div>

      <div className="wizStageCanvasWrap">
        <div
          className="wizStageFrame sequenceFrame"
          data-layout={active?.layoutMode ?? "overlay"}
          data-ratio={board.aspectRatio}
          data-has-pip={slot ? "true" : "false"}
          data-has-overlay={hasOverlay ? "true" : "false"}
          style={{
            aspectRatio: `${width} / ${height}`,
            width: stageMaxWidth,
          }}
        >
          {localVideo ? (
            <video
              ref={videoRef}
              src={localVideo.url}
              muted={muted}
              playsInline
              className="wizStageVideo"
              style={cameraStyle}
            />
          ) : (
            <div className="wizStageBackdrop" style={cameraStyle} aria-hidden>
              <TestPresenter ratio={board.aspectRatio} frame={Math.floor(activeTimeMs * .012)} />
            </div>
          )}

          {active && compiled && (
            <div className="wizStageMotionLayer">
              <WizardArt shot={compiled.resolvedShots[active.index]!} ratio={board.aspectRatio}
                timeMs={active.props.timeMs} icon={icons?.[compiled.resolvedShots[active.index]!.shotId]} />
            </div>
          )}

          {safeGuides && board.aspectRatio === "9:16" && (
            <div
              className="wizSafeGuides"
              data-testid="douyin-safe-guides"
              aria-label={tr("抖音与视频号安全区参考线")}
            >
              <span className="wizSafeTop">{tr("顶部状态栏")}</span>
              <span className="wizSafeRight">{tr("点赞 / 评论 / 收藏")}</span>
              <span className="wizSafeBottom">{tr("底部字幕与账号文案区")}</span>
              <span className="wizSafeInner" />
            </div>
          )}

          {safeGuides && board.aspectRatio !== "9:16" && (
            <div
              className="wizSafeTitleBox"
              data-testid="title-safe-guides"
              aria-label={tr("标题安全区参考线")}
            >
              <span>{tr("标题安全区")}</span>
            </div>
          )}

          {!active && !previewErr && (
            <div className="wizStageIdle">
              <span>{compiled ? tr("分镜间隔") : tr("生成分镜后实时预览")}</span>
            </div>
          )}
        </div>
      </div>

      {previewErr && <p role="alert">{previewErr}</p>}

      <div className="wizStageNow">
        {active ? (
          <>
            <span className="wizNowTitle">
              <strong>
                #{String(active.index + 1).padStart(2, "0")} {local(active.name, active.nameEn)}
              </strong>
              <span className="wizMicroBadge">
                {layoutLabel(active.layoutMode, lang)}
              </span>
              {active.sfxHint && (
                <span className="wizMicroBadge sfx">
                  ♪ {sfxLabel(active.sfxHint, lang)}
                </span>
              )}
            </span>
            <code>
              {formatTimecode(activeTimeMs)} / {formatTimecode(endMs)}
            </code>
          </>
        ) : (
          <>
            <span>{tr("等待分镜")}</span>
            <code>00:00.00</code>
          </>
        )}
      </div>

      {compiled && endMs > 0 && (
        <div className="wizScrubBlock">
          <div className="wizTimelineMarkers" aria-hidden>
            {compiled.resolvedShots.map((shot, idx) => (
              <button
                key={shot.shotId}
                type="button"
                className={
                  active?.index === idx ? "wizMarker active" : "wizMarker"
                }
                style={{
                  left: `${(shot.startMs / endMs) * 100}%`,
                  width: `${((shot.endMs - shot.startMs) / endMs) * 100}%`,
                }}
                onClick={() => {
                  setPlaying(false);
                  onSelectShot(idx);
                  onSeek(
                    shot.startMs + Math.round((shot.endMs - shot.startMs) * 0.45),
                  );
                }}
                title={`#${idx + 1} ${local(shot.effect.nameZh, shot.effect.name)}`}
              />
            ))}
          </div>
          <input
            type="range"
            aria-label={tr("预览时间轴")}
            data-timeline-scrubber="true"
            min={0}
            max={endMs}
            step={33}
            value={Math.min(activeTimeMs, endMs)}
            onChange={(e) => {
              setPlaying(false);
              const next = e.target.valueAsNumber;
              onSeek(next);
              const idx = compiled.resolvedShots.findIndex(
                (s) => next >= s.startMs && next <= s.endMs,
              );
              if (idx >= 0) onSelectShot(idx);
            }}
          />
          <div className="wizTransport">
            <button
              type="button"
              aria-label={tr("上一帧")}
              onClick={() => step(-1)}
            >
              <StepBack size={14} />
            </button>
            <button
              type="button"
              className="primary"
              onClick={togglePlay}
            >
              {playing ? <Pause size={14} /> : <Play size={14} />}
              {playing ? tr("暂停连播") : tr("播放整条预览")}
            </button>
            <button
              type="button"
              aria-label={tr("下一帧")}
              onClick={() => step(1)}
            >
              <StepForward size={14} />
            </button>
            <code className="wizFpsTag">{board.fps} fps</code>
          </div>
        </div>
      )}

      <div className="wizQuickSkins">
        <span className="wizQuickSkinsLabel">{tr("实时换肤")}</span>
        <div className="wizQuickSkinsRow">
          {WIZARD_SKINS.map((skin) => {
            const p = commercialPalette(skin.paletteId);
            const activeSkin = board.paletteId === skin.paletteId;
            return (
              <button
                key={skin.id}
                type="button"
                className="wizSkinChip"
                aria-pressed={activeSkin}
                onClick={() => onChangePalette(skin.paletteId)}
              >
                {p && (
                  <span className="dots" aria-hidden>
                    <i style={{ background: p.tokens.bg }} />
                    <i style={{ background: p.tokens.accent }} />
                  </span>
                )}
                {local(skin.nameZh, skin.nameEn)}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
