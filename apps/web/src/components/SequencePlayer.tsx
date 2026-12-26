import { useI18n } from "../lib/i18n";
import { sfxShortLabel } from "../lib/sfx-labels";
import React, { useEffect, useRef, useState } from "react";
import { Pause, Play, StepBack, StepForward } from "lucide-react";
import { formatTimecode, type CompiledStoryboard } from "@milkfish/schema";
import { getViewport, OverlayArt } from "@milkfish/catalog";
import { frameShortcut, isEditing, stepFrame } from "../lib/studio";
import { errorMessage, sequencePreview } from "../lib/storyboard";
import { Modal } from "./Shared";

export function SequenceStage({ compiled, time }: {
  compiled: CompiledStoryboard;
  time: number;
}) {
  const { tr, lang, local } = useI18n();
  let active;
  try {
    active = sequencePreview(compiled, time);
  } catch (error) {
    return <p role="alert">{errorMessage(error, lang)}</p>;
  }
  const { width, height } = getViewport(compiled.storyboard.aspectRatio);
  return (
    <>
      <div className="stage">
        <div className="sequenceFrame" data-layout={active?.layoutMode} style={{
          aspectRatio: width / height,
          width: "min(100%, " + (48 * width) / height + "dvh)",
        }}>
          {active?.overlay && <div className="shotOverlay"><OverlayArt locale={lang} timeMs={active.props.timeMs} durationMs={active.props.durationMs} aspectRatio={active.props.aspectRatio} overlay={active.overlay} palette={active.props.palette} /></div>}
          {(active?.layoutMode?.startsWith("pip-") || active?.layoutMode === "split") &&
            <div className="presenterSlot">{tr("口播人物")}</div>}
          {active ? <active.Preview {...active.props} locale={lang} /> : <span>{tr("间隔")}</span>}
        </div>
      </div>
      <div className="row spread">
        <strong>{active ? (active.index + 1) + " · " + local(active.name, active.nameEn) + (active.sfxHint ? " · ♪ " + sfxShortLabel(active.sfxHint, lang) : "") : tr("间隔")}</strong>
        <code>{formatTimecode(time)} / {formatTimecode(compiled.totalDurationMs)}</code>
      </div>
      {active?.notes && (
        <div
          className="sequenceScript"
          data-testid="sequence-script-line"
          aria-label={local("当前镜口播台词", "Active shot script")}
        >
          <span className="sequenceScriptTag">{tr("口播")}</span>
          <p>{active.notes}</p>
        </div>
      )}
    </>
  );
}

export function SequencePlayer({ compiled, close }: {
  compiled: CompiledStoryboard;
  close: () => void;
}) {
  const { tr, lang, local, nameOf } = useI18n();
  const { totalDurationMs: end, storyboard: { fps } } = compiled;
  const [time, seek] = useState(0);
  const [playing, play] = useState(false);
  const scrubber = useRef<HTMLInputElement>(null);
  const start = useRef(0);

  useEffect(() => {
    scrubber.current?.focus();
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    // Reduced motion always waits for an explicit play action.
    play(!motion.matches);
    const pause = () => play(false);
    motion.addEventListener("change", pause);
    return () => motion.removeEventListener("change", pause);
  }, []);

  useEffect(() => {
    if (!playing) return;
    const origin = performance.now() - start.current;
    let frame: number;
    function draw(now: number) {
      const position = Math.min(end, Math.max(start.current, now - origin));
      seek(position);
      if (position >= end) play(false);
      else frame = requestAnimationFrame(draw);
    }
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [playing, end]);

  function toggle() {
    if (!playing) {
      start.current = time >= end ? 0 : time;
      seek(start.current);
    }
    play(!playing);
  }
  function step(count: number) {
    play(false);
    seek((value) => stepFrame(value, count, fps, end));
  }
  function key(e: React.KeyboardEvent) {
    if (e.ctrlKey || e.metaKey || e.altKey || e.nativeEvent.isComposing || isEditing(e.target)) return;
    if (e.key === " ") {
      e.preventDefault();
      if (!e.repeat) toggle();
    } else if (e.key === "Escape") {
      e.preventDefault();
      close();
    } else {
      const count = frameShortcut(e);
      if (count) {
        e.preventDefault();
        step(count);
      }
    }
  }
  return (
    <Modal title={tr("连播预览")} close={close} onKeyDown={key}>
      <div className="sequence">
        <SequenceStage compiled={compiled} time={time} />
        <input
          ref={scrubber}
          type="range"
          data-timeline-scrubber="true"
          aria-label={tr("连播进度")}
          min={0}
          max={end}
          step="any"
          value={time}
          onChange={(e) => { play(false); seek(e.target.valueAsNumber); }}
        />
        <div className="row">
          <button aria-label={tr("上一帧")} onClick={() => step(-1)}><StepBack /></button>
          <button className="primary" onClick={toggle}>
            {playing ? <Pause /> : <Play />} {playing ? tr("暂停") : tr("播放")}
          </button>
          <button aria-label={tr("下一帧")} onClick={() => step(1)}><StepForward /></button>
          <code>{fps} fps · F{Math.floor(time * fps / 1000 + 1e-8)}</code>
        </div>
        <small>{tr("空格 播放 / 暂停 · ← → 逐帧 · Shift ±10 帧 · Esc 关闭")}</small>
      </div>
    </Modal>
  );
}
