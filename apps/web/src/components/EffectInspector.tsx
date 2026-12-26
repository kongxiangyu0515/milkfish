import { englishSample } from "../lib/preview-samples";
import { useI18n } from "../lib/i18n";
import React, { useEffect, useRef, useState } from "react";
import {
  getEffectModule,
  getViewport,
  type EffectPreviewProps,
} from "@milkfish/catalog";
import {
  formatTimecode,
  resolvePhaseProgress,
  type EffectRegistryEntry,
  type PaletteSpec,
  type StoryboardShot,
  type StoryboardSpec,
} from "@milkfish/schema";
import { Modal, CopyButton, DownloadButton } from "./Shared";
import { Play, Pause, Scan, StepBack, StepForward } from "lucide-react";
import { frameShortcut, isEditing, stepFrame } from "../lib/studio";
import PaletteBar from "./PaletteBar";
import Parameters from "./Parameters";
import { downloadSheet } from "../lib/contact-sheet";
import {
  EDITOR_LABELS,
  PHASE_LABELS,
  STRETCH_MODE_LABELS,
  STRETCH_MODE_NOTES_ZH,
} from "../lib/catalog-i18n";

export default function EffectInspector({
  entry: { spec: s, adapters },
  palette,
  shot,
  timingLocked,
  limit,
  changePalette,
  board,
  close,
  add,
}: {
  entry: EffectRegistryEntry;
  palette: PaletteSpec;
  board: StoryboardSpec;
  shot?: StoryboardShot;
  timingLocked: boolean;
  limit: number;
  changePalette: (id: string) => void;
  close: () => void;
  add: (ms: number, params: Record<string, unknown>) => void;
}) {
  const { tr, lang, local, nameOf } = useI18n();
  const { timing: t } = s;
  const { paramsSchema } = getEffectModule(s.id)!;
  const [duration, setDuration] = useState(
    shot ? shot.endMs - shot.startMs : t.defaultDurationMs,
  );
  const [time, seek] = useState(Math.round(duration * 0.45));
  const [playing, play] = useState(false);
  const [loop, repeat] = useState(true);
  const [speed, rate] = useState(1);
  const defaults = React.useMemo(() => lang === "en" && !shot
    ? englishSample(s.defaultParams) : s.defaultParams, [lang, shot, s]);
  const [params, edit] = useState(() => ({ ...defaults, ...shot?.params }));
  const [guides, setGuides] = useState(false);
  function step(frames: number) {
    play(false);
    seek((value) => stepFrame(value, frames, t.fps, duration));
  }
  function toggle() {
    seek((value) => (value >= duration ? 0 : value));
    play((value) => !value);
  }
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.altKey || e.ctrlKey || e.metaKey || e.isComposing) return;
      if (e.key === " " && !isEditing(e.target)) {
        e.preventDefault();
        if (!e.repeat) toggle();
      }
      const frames = frameShortcut(e);
      if (frames) {
        e.preventDefault();
        step(frames);
      }
    }
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, [duration, t.fps]);
  const [tab, select] = useState(0);
  const position = useRef(time);
  position.current = time;
  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    const start = performance.now(),
      from = position.current;
    function draw(now: number) {
      const elapsed = from + Math.max(0, now - start) * speed;
      if (elapsed >= duration && !loop) {
        play(false);
        seek(duration);
        return;
      }
      seek(elapsed % duration);
      frame = requestAnimationFrame(draw);
    }
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [playing, loop, speed, duration]);
  const checked = paramsSchema.safeParse(params);
  const props = {
    durationMs: duration,
    timing: t,
    palette,
    aspectRatio: board.aspectRatio,
    locale: lang,
    params: checked.success ? checked.data : defaults,
  };
  const phase = resolvePhaseProgress(time, duration, t);
  const phases = [
    phase.effectiveEnterMs,
    phase.effectiveHoldMs,
    phase.effectiveExitMs,
  ];

  return (
    <Modal title={local(s.nameZh, s.name)} close={close}>
      <div className="inspector">
        <section>
          <div className="row spread monitor">
            {timingLocked ? (
              <span>{nameOf(palette)} {tr("· 配色已锁定")}</span>
            ) : (
              <PaletteBar palette={palette} change={changePalette} />
            )}
            <button
              aria-pressed={guides}
              title={
                board.aspectRatio === "9:16"
                  ? tr("标题安全区 · 抖音 / 视频号")
                  : tr("标题安全区")
              }
              onClick={() => setGuides(!guides)}
            >
              <Scan />
              {tr("安全区")}
            </button>
          </div>
          <Stage
            preview={{ ...props, timeMs: time }}
            id={s.id}
            guides={guides}
          />
          <div className="row transport">
            <button
              title={tr("上一帧 ←")}
              aria-label={tr("上一帧")}
              onClick={() => step(-1)}
            >
              <StepBack />
            </button>
            <button
              className="primary"
              title={tr("播放 / 暂停（空格）")}
              onClick={toggle}
            >
              {playing ? (
                <>
                  <Pause />
                  {tr("暂停")}
                </>
              ) : (
                <>
                  <Play />
                  {tr("播放")}
                </>
              )}
            </button>
            <button
              title={tr("下一帧 →")}
              aria-label={tr("下一帧")}
              onClick={() => step(1)}
            >
              <StepForward />
            </button>
            <label>
              <input
                type="checkbox"
                checked={loop}
                onChange={(e) => repeat(e.target.checked)}
              />{" "}
              {tr("循环")}
            </label>
            <select
              aria-label={tr("速度")}
              value={speed}
              onChange={(e) => rate(+e.target.value)}
            >
              {[0.5, 1, 1.5].map((v) => (
                <option key={v} value={v}>
                  {v}×
                </option>
              ))}
            </select>
            <code>
              {formatTimecode(time)} · F
              {Math.floor((time * t.fps) / 1000 + 1e-8)} · {PHASE_LABELS[lang][phase.phase]}
            </code>
          </div>
          <div className="track">
            {phases.map((ms, i) => (
              <i
                key={i}
                style={{
                  width: (100 * ms) / duration + "%",
                  background: "var(--c" + i + ")",
                }}
              />
            ))}
            <input
              aria-label={tr("时间")}
              data-timeline-scrubber="true"
              type="range"
              min={0}
              max={duration}
              value={Math.round(time)}
              onChange={(e) => {
                play(false);
                seek(+e.target.value);
              }}
            />
          </div>
          <div className="row spread phaseLabels">
            {phases.map((ms, i) => {
              const key = (["enter", "hold", "exit"] as const)[i]!;
              return (
                <code key={i}>
                  {PHASE_LABELS[lang][key]} {+ms.toFixed(2)} ms
                </code>
              );
            })}
          </div>
          <h3>
            {tr("时长")}{" "}
            <code>
              {duration} ms · {STRETCH_MODE_LABELS[lang][t.stretchMode]}
            </code>
          </h3>
          <input
            aria-label={tr("时长")}
            disabled={timingLocked}
            type="range"
            min={t.minDurationMs}
            max={limit}
            value={duration}
            onChange={(e) => {
              setDuration(+e.target.value);
              seek(Math.min(time, +e.target.value));
            }}
          />
          <p>{lang === "en" ? t.stretchNote : STRETCH_MODE_NOTES_ZH[t.stretchMode]}</p>
          {limit < t.maxDurationMs && (
            <p>
              {tr("波纹关闭 · 最长")} <code>{limit} ms</code>{tr("，后续分镜保持原位")}
            </p>
          )}
          <nav className="row">
            {[tr("AI 动效规格"), tr("剪辑指引"), tr("4 帧关键帧")].map((label, i) => (
              <button
                key={i}
                aria-pressed={tab === i}
                onClick={() => select(i)}
              >
                {label}
              </button>
            ))}
          </nav>
          {tab === 0 && (
            <>
              <MotionSpec duration={duration} spec={s} />
              <CopyButton
                label={tr("复制规格链接")}
                value={location.origin + "/spec/" + s.id + ".md"}
              />
            </>
          )}
          {tab === 1 && (
            <EditorGuide duration={duration} entry={{ spec: s, adapters }} target={board.targetTool} />
          )}
          {tab === 2 && (
            <ContactSheet
              id={s.id}
              preview={props}
              disabled={!checked.success}
            />
          )}
        </section>
        <section>
          <div className="row spread">
            <h3>{tr("参数")}</h3>
            <button
              onClick={() => {
                edit(defaults);
                play(false);
                const ms = timingLocked
                  ? duration
                  : Math.min(t.defaultDurationMs, limit);
                setDuration(ms);
                seek(ms * 0.45);
              }}
            >
              {tr("重置")}
            </button>
          </div>
          {s.paramFields.map((f) => (
            <Parameters
              key={f.key}
              field={f}
              value={params[f.key]}
              set={(value) => edit({ ...params, [f.key]: value })}
            />
          ))}
          {!checked.success && (
            <p role="alert">
              {tr("正在预览默认值 ·")} {checked.error.issues[0]?.message}
            </p>
          )}
          <button
            className="primary"
            disabled={!checked.success}
            onClick={() => checked.success && add(duration, checked.data)}
          >
            {shot ? tr("更新分镜 ·") + " " + shot.shotId : tr("＋ 加入分镜")}
          </button>
        </section>
      </div>
    </Modal>
  );
}

const hasHan = (text: string) => /\p{Script=Han}/u.test(text);

const easingZh: Record<string, string> = {
  easeOutCubic: "先快后慢，平稳落定", linear: "保持匀速", easeInCubic: "缓起后加速",
  easeInQuad: "逐渐加速", easeInOutCubic: "两端放缓，中间加速", easeOutBack: "略微越过目标再回弹",
  static: "保持静止", easeOutExpo: "快速到位再轻缓收尾", easeOutQuad: "逐渐减速",
  "easeOutBack + easeOutCubic": "轻弹后减速落定", cosine: "平滑往复",
  "quartic pulse": "短促加强后回落", easeOutQuart: "快速起步，缓慢收尾",
};

const directions = {
  "data-viz": ["展开图表与刻度", "突出关键数值，留出读数时间", "淡出图表", "将图表和数值分层，先展开坐标，再让关键数值对齐口播重音。"],
  "talking-head": ["引入口播标题", "保留关键词，避开人物面部", "收起文字", "在人像上方新建文字轨，按口播断句分段，重点词对齐重音并避开脸部。"],
  overlays: ["显示画面标注", "让标注停在目标区域", "移除标注", "在录屏上方叠加标注，给位置打关键帧跟随操作目标，在点击后保留阅读时间。"],
  transitions: ["开始遮住前一镜", "衔接前后画面", "完整露出后一镜", "将两段素材叠放，遮罩覆盖最满时切到后一镜，再反向收起遮罩。"],
};

type Spec = EffectRegistryEntry["spec"];
function beatHint(spec: Spec, beat: Spec["motionBeats"][number], duration: number) {
  const [enter, hold, exit] = directions[spec.category];
  const phase = resolvePhaseProgress(0, duration, spec.timing);
  const start = Math.round(phase.effectiveEnterMs);
  const end = duration - Math.round(phase.effectiveExitMs);
  const [from, to, action] = beat.phase === "enter" ? [0, start, enter]
    : beat.phase === "exit" ? [end, duration, exit]
    : beat.phase === "hold" ? [start, end, hold]
    : [Math.round(duration * beat.atPercent / 100), end, "强调视觉重点"];
  return `${from}–${to} 毫秒，${action}，${easingZh[beat.easing] ?? "平滑过渡"}。`;
}

export function MotionSpec({ spec, duration = spec.timing.defaultDurationMs }: { spec: Spec; duration?: number }) {
  const { lang } = useI18n();
  // Some catalog entries have Chinese beats embedded in an English description.
  if (lang === "en") return <BeatList spec={spec} />;
  return (
    <>
      <p>{spec.summaryZh}</p>
      {spec.motionBeats.map((beat, index) => (
        <p key={index}>
          <b>{beat.atPercent}% · {PHASE_LABELS.zh[beat.phase]}</b>{" "}
          <span data-beat-description>{hasHan(beat.description) ? beat.description : beatHint(spec, beat, duration)}</span>
        </p>
      ))}
      <details>
        <summary>AI 原始英文规格（供模型读取）</summary>
        <BeatList spec={spec} original />
      </details>
    </>
  );
}

function BeatList({ spec, original }: Pick<EffectRegistryEntry, "spec"> & { original?: boolean }) {
  return (
    <>
      <p>{original || !hasHan(spec.aiDescription) ? spec.aiDescription : spec.summary}</p>
      {spec.motionBeats.map((beat, index) => (
        <p key={index}>
          <b>{beat.atPercent}% · {PHASE_LABELS.en[beat.phase]}</b>{" "}
          {original || !hasHan(beat.description) ? beat.description : spec.summary} <code>{beat.easing}</code>
        </p>
      ))}
    </>
  );
}

const editorSetup = {
  jianying: "将素材组合为复合片段，按预览中的阶段边界添加关键帧。",
  "after-effects": "预合成素材图层，在各阶段边界设置关键帧。",
  remotion: "将各阶段的毫秒数换算成帧数，逐帧计算图层属性。",
  chatcut: "将素材放到对应轨道，按分镜时长对齐各阶段。",
};

export function EditorGuide({ entry: { spec, adapters }, target, duration = spec.timing.defaultDurationMs }: {
  duration?: number;
  entry: Pick<EffectRegistryEntry, "spec" | "adapters">;
  target: StoryboardSpec["targetTool"];
}) {
  const { lang, local } = useI18n();
  return Object.values(adapters).map((a) => {
    const steps = a.steps.filter((step) => hasHan(step) === (lang === "zh"));
    if (lang === "zh") {
      if (!steps.length) {
        const phase = resolvePhaseProgress(0, duration, spec.timing);
        steps.push(`将「${spec.nameZh}」设为 ${duration} 毫秒。${directions[spec.category][3]}`,
          editorSetup[a.tool],
          `在 ${Math.round(phase.effectiveEnterMs)} 毫秒完成入场，${duration - Math.round(phase.effectiveExitMs)} 毫秒开始退场。`);
      }
      steps.push(STRETCH_MODE_NOTES_ZH[spec.timing.stretchMode]);
    } else if (steps.length < a.steps.length) {
      steps.unshift(spec.summary);
    }
    const parameters = Object.fromEntries(Object.entries(a.keyParameters)
      .filter(([, value]) => lang === "zh" || !hasHan(JSON.stringify(value))));
    const data = <pre>{JSON.stringify(parameters, null, 2)}</pre>;
    return (
      <details key={a.tool} open={!target || target === a.tool}>
        <summary>{EDITOR_LABELS[lang][a.tool]} · {local(spec.summaryZh, a.summary)}</summary>
        <ol>{steps.map((step, index) => <li key={index}>{step}</li>)}</ol>
        {lang === "zh" ? (
          <details>
            <summary>原始剪辑步骤与参数</summary>
            <ol>{a.steps.map((step, index) => <li key={index}>{step}</li>)}</ol>
            {data}
          </details>
        ) : data}
      </details>
    );
  });
}

// Guides are siblings of the live SVG. Export hosts render only the preview.
export function Stage({
  id,
  preview,
  guides,
}: {
  id: string;
  preview: EffectPreviewProps;
  guides: boolean;
}) {
  const { tr, lang, local, nameOf } = useI18n();
  const { width, height } = getViewport(preview.aspectRatio);
  const { Preview } = getEffectModule(id)!;
  return (
    <div className="stage">
      <div
        style={{
          aspectRatio: width / height,
          width: "min(100%, " + (40 * width) / height + "vh)",
        }}
      >
        <Preview {...preview} />
        {guides && (
          <>
            <span data-guide="title" aria-label={tr("标题安全区")} />
            {preview.aspectRatio === "9:16" && (
              <span
                data-guide="short-video"
                aria-label={tr("抖音 / 视频号安全区")}
              />
            )}
          </>
        )}
      </div>
    </div>
  );
}

export function ContactSheet({
  id,
  preview,
  disabled,
}: {
  id: string;
  preview: Omit<EffectPreviewProps, "timeMs">;
  disabled: boolean;
}) {
  const { tr, lang, local, nameOf } = useI18n();
  const sheet = useRef<HTMLDivElement>(null);
  const { Preview } = getEffectModule(id)!;
  const { width, height } = getViewport(preview.aspectRatio);
  const percentages = [0, 30, 70, 100];
  const times = percentages.map((percent) =>
    Math.round((preview.durationMs * percent) / 100),
  );
  return (
    <>
      <div ref={sheet} className="frames">
        {times.map((timeMs, i) => (
          <div key={i}>
            <div
              data-contact-frame-host={i}
              style={{ aspectRatio: width / height }}
            >
              <Preview {...preview} timeMs={timeMs} />
            </div>
            <code>
              {percentages[i]}% · {timeMs}ms
            </code>
          </div>
        ))}
      </div>
      <DownloadButton
        label={tr("下载 4 帧关键帧拼图 PNG")}
        subject={tr("关键帧拼图 PNG")}
        disabled={disabled}
        download={() => downloadSheet(sheet.current!, id, nameOf(preview.palette), times)}
      />
    </>
  );
}
