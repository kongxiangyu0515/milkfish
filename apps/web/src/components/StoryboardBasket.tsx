import { useI18n } from "../lib/i18n";
import { SFX_CUES, sfxOptionLabel } from "../lib/sfx-labels";
import type { ExternalBoard } from "../../../../scripts/render/v7-ae-engine/gallery-contract";
import React, { useState, useRef } from "react";
import { durationLimit, retimeShots } from "../lib/studio";
import {
  Undo2,
  Redo2,
  ArrowUp,
  ArrowDown,
  Trash2,
  CopyPlus,
  Clapperboard,
  ChevronUp,
} from "lucide-react";
import {
  STORYBOARD_EXPORT_FORMATS,
  type CompiledStoryboard,
  formatTimecode,
  type StoryboardSpec,
  type StoryboardShot,
} from "@milkfish/schema";
import { REGISTRY as r } from "@milkfish/catalog/registry";
import { SequencePlayer } from "./SequencePlayer";
import {
  boardExportFilename, compileForPreview, duplicateShot, errorMessage, exportFormatLabel,
  parseBoardJson, serializeBoardJson, sequenceError, setShotPalette, setShotSfx, timingFile,
} from "../lib/storyboard";
import { ActionFeedback, CopyButton, DownloadButton, Modal } from "./Shared";
import { shareUrl } from "../lib/share-url";

import type { BasketPanel } from "../lib/useWorkbench";
import { NexrenderDownload } from "./StudioMasters";
import { JianyingHybridExportButton } from "./JianyingHybridExportButton";
export type { BasketPanel } from "../lib/useWorkbench";

export default function StoryboardBasket({
  panel,
  onLoadExample,
  show,
  board,
  setBoard,
  onUndo,
  onRedo,
  announcement,
  expanded,
  expand,
  reopen,
  timingLocked,
  ripple,
  setRipple,
}: {
  onLoadExample?: () => void;
  panel: BasketPanel | undefined;
  show: (panel?: BasketPanel) => void;
  onUndo?: () => void;
  onRedo?: () => void;
  announcement?: string;
  board: StoryboardSpec & ExternalBoard;
  setBoard: (s: StoryboardSpec & ExternalBoard) => void;
  expanded: boolean;
  reopen: (index: number) => void;
  timingLocked: boolean;
  ripple: boolean;
  setRipple: (b: boolean) => void;
  expand: (b: boolean) => void;
}) {
  const { tr, lang, local, nameOf } = useI18n();
  const { shots, externalAep = [] } = board;
  const count = shots.length + externalAep.length;
  const close = () => show(undefined);
  const [editError, setEditError] = useState("");
  const [selected, select] = useState<string>();
  const list = useRef<HTMLDivElement>(null);
  const specs = shots.map(
    (s) => r.effects.find((e) => e.spec.id === s.effectId)!.spec,
  );

  let output: CompiledStoryboard | undefined;
  let error: string | undefined;
  if (shots.length)
    try {
      output = compileForPreview(board);
    } catch (e) {
      error = !board.title.trim()
        ? tr("请输入分镜标题")
        : board.fps <= 0
          ? tr("帧率须大于 0")
          : errorMessage(e, lang);
    }
  const warning = output && sequenceError(output, lang);
  let backup = "";
  if (externalAep.length && (!shots.length || output)) {
    try { backup = serializeBoardJson(board); }
    catch { error = local("请检查分镜标题与帧率", "Check the storyboard title and frame rate"); }
  }
  const timeline = warning ? undefined : output;
  const total = shots.reduce((end, s) => Math.max(end, s.endMs), 0);
  const externalMs = Math.round(externalAep.reduce((sum, s) => sum + s.durationSec, 0) * 1000);
  function move(index: number, offset: number) {
    const copy = shots.slice();
    const [shot] = copy.splice(index, 1);
    if (!offset) {
      const duration = shot!.endMs - shot!.startMs;
      setBoard({
        ...board,
        shots: copy.map((s, i) =>
          i < index || !ripple
            ? s
            : {
                ...s,
                startMs: Math.max(0, s.startMs - duration),
                endMs:
                  Math.max(0, s.startMs - duration) + (s.endMs - s.startMs),
              },
        ),
      });
      return;
    }
    // Swap neighboring shots while preserving the gap between their slots.
    copy.splice(index + offset, 0, shot!);
    const first = Math.min(index, index + offset);
    const start = shots[first]!.startMs;
    const end = shots[first + 1]!.endMs;
    setBoard({
      ...board,
      shots: copy.map((s, i) => {
        const duration = s.endMs - s.startMs;
        if (i === first)
          return { ...s, startMs: start, endMs: start + duration };
        if (i === first + 1) {
          const startMs = Math.max(0, end - duration);
          return { ...s, startMs, endMs: startMs + duration };
        }
        return s;
      }),
    });
  }
  return (
    <ActionFeedback>
      <aside className={expanded ? "basketAside expanded" : "basketAside"}>
        <div className="row spread">
          <h2>
            <Clapperboard size={20} /> {tr("分镜篮")}{" "}
            <code aria-live="polite">{count}</code>
          </h2>
          <div className="row historyActions">
            <button data-testid="history-undo" aria-label={tr("撤销")} title={tr("撤销 · Ctrl / ⌘ + Z")}
              aria-keyshortcuts="Control+z Meta+z" disabled={!onUndo} onClick={onUndo}>
              <Undo2 size={16} />
            </button>
            <button data-testid="history-redo" aria-label={tr("重做")} title={tr("重做 · Ctrl / ⌘ + Shift + Z 或 Ctrl + Y")}
              aria-keyshortcuts="Control+Shift+z Meta+Shift+z Control+y" disabled={!onRedo} onClick={onRedo}>
              <Redo2 size={16} />
            </button>
            <button data-testid="history-clear" aria-label={tr("清空分镜")} title={tr("清空分镜")} disabled={!count}
              onClick={() => {
                setBoard({ ...board, shots: [], externalAep: undefined });
                select(undefined);
                setEditError("");
              }}>
              <Trash2 size={16} />
            </button>
            <span role="status" aria-live="polite">{announcement}</span>
          </div>
          <button
            className="collapse"
            aria-expanded={expanded}
            aria-label={tr("展开或收起分镜篮")}
            onClick={() => expand(!expanded)}
          >
            <ChevronUp size={16} />
          </button>
        </div>
        <section>
          {!count && onLoadExample && <button id="load-export-example" className="tint" onClick={onLoadExample}>
            {local("还没选镜头？点此一键载入示例再导出", "No shots yet? Load an example to export")}
          </button>}
          <div className="row project">
            <input
              data-testid="board-title-input"
              aria-label={tr("标题")}
              value={board.title}
              onChange={(e) => setBoard({ ...board, title: e.target.value })}
            />
            <label className="row">
              FPS
              <input
                type="number"
                min="1"
                value={board.fps}
                onChange={(e) => setBoard({ ...board, fps: +e.target.value })}
              />
            </label>
          </div>
          <div className="row spread ruler">
            <code>00:00.00 — {formatTimecode(total || externalMs)}</code>
            {count > 0 && <small className="autosaveBadge">{local("已自动暂存本机", "Auto-saved locally")}</small>}
            <label title={tr("调整时长时同步移动后续分镜")}>
              <input
                type="checkbox"
                checked={ripple}
                disabled={timingLocked}
                onChange={(e) => setRipple(e.target.checked)}
              />{" "}
              {tr("波纹")}
            </label>
          </div>
          <div className="row sequenceActions">
            <button data-testid="play-sequence" disabled={!timeline} onClick={() => show("sequence")}>
              {tr("连播预览")}
            </button>
            <button data-testid="export-timeline" disabled={!timeline} title={warning || error} aria-haspopup="dialog" onClick={() => show("export")}>
              {tr("时间轴导出")}
            </button>
          </div>
          <JianyingHybridExportButton board={board} />
          {editError && <button role="alert" onClick={() => setEditError("")}>{editError} ×</button>}
          {warning && <small role="alert">{warning}</small>}
          {shots.length > 0 && <div className="timeline">
            {shots.map((s, i) => {
              const title =
                s.shotId +
                " · " +
                local(specs[i]!.nameZh, specs[i]!.name) +
                " · " +
                formatTimecode(s.startMs) +
                "–" +
                formatTimecode(s.endMs);
              return (
                <button
                  key={s.shotId}
                  title={title}
                  aria-label={title}
                  aria-pressed={selected === s.shotId}
                  style={{
                    left: (100 * s.startMs) / total + "%",
                    width: (100 * (s.endMs - s.startMs)) / total + "%",
                  }}
                  onClick={() => {
                    select(s.shotId);
                    list.current?.children[i]?.scrollIntoView({
                      block: "nearest",
                    });
                  }}
                >
                  {String(i + 1).padStart(2, "0")}
                </button>
              );
            })}
          </div>}
          <div className="shots" ref={list}>
            {!count && (
              <div className="empty">
                <Clapperboard size={32} />
                <h3>{tr("从动效库加入分镜")}</h3>{tr("点击动效卡片上的「＋ 分镜」开始编排")}
              </div>
            )}
            {shots.map((s, i) => {
              const patch = (value: Partial<StoryboardShot>) =>
                setBoard({
                  ...board,
                  shots: shots.map((shot, index) =>
                    index === i ? { ...shot, ...value } : shot,
                  ),
                });
              const duration = s.endMs - s.startMs;
              const t = specs[i]!.timing;
              const min = t.minDurationMs;
              const max = timingLocked
                ? duration
                : durationLimit(shots, i, t.maxDurationMs, ripple);
              const resize = (ms: number, start = s.startMs) =>
                setBoard({
                  ...board,
                  shots: retimeShots(shots, i, start, ms, ripple),
                });
              const earliest = timingLocked ? s.startMs : shots[i - 1]?.endMs ?? 0;
              const latest =
                !timingLocked && !ripple && shots[i + 1]
                  ? shots[i + 1]!.startMs - duration
                  : undefined;

              return (
                <div
                  key={s.shotId}
                  className="shot"
                  data-selected={selected === s.shotId}
                >
                  <div className="row">
                    <button
                      className="editShot"
                      title={tr("点击回看/编辑参数")}
                      onClick={() => reopen(i)}
                    >
                      <code>{String(i + 1).padStart(2, "0")}</code>
                      {local(specs[i]!.nameZh, specs[i]!.name)}
                    </button>
                    <button
                      aria-label={tr("上移")}
                      disabled={timingLocked || !i}
                      onClick={() => move(i, -1)}
                    >
                      <ArrowUp size={14} />
                    </button>
                    <button
                      aria-label={tr("下移")}
                      disabled={timingLocked || i === shots.length - 1}
                      onClick={() => move(i, 1)}
                    >
                      <ArrowDown size={14} />
                    </button>
                    <button
                      aria-label={tr("复制分镜")}
                      title={warning || (ripple ? tr("插入副本并后移后续分镜") : tr("追加副本至末尾"))}
                      disabled={timingLocked || !output}
                      onClick={() => {
                        try {
                          const next = duplicateShot(board, i, ripple);
                          const index = ripple ? i + 1 : shots.length;
                          if (next === board) throw Error(tr("无法在此时间点复制分镜"));
                          setBoard(next);
                          setEditError("");
                          select(next.shots[index]!.shotId);
                          requestAnimationFrame(() => {
                            list.current?.children[index]?.scrollIntoView({ block: "nearest" });
                          });
                        } catch (e) {
                          setEditError(errorMessage(e));
                        }
                      }}
                    >
                      <CopyPlus size={14} />
                    </button>
                    <button aria-label={tr("删除")} onClick={() => move(i, 0)}>
                      <Trash2 size={14} />
                    </button>
                  </div>
                  <div className="times">
                    <TimeField
                      label={tr("开始")}
                      disabled={timingLocked}
                      value={s.startMs}
                      min={earliest}
                      max={latest}
                      commit={(start) => resize(duration, start)}
                    />
                    <TimeField
                      label={tr("时长")}
                      disabled={timingLocked}
                      value={duration}
                      min={min}
                      max={max}
                      commit={(ms) => resize(ms)}
                    />
                    <TimeField
                      label={tr("结束")}
                      disabled={timingLocked}
                      value={s.endMs}
                      min={s.startMs + min}
                      max={s.startMs + max}
                      commit={(end) => resize(end - s.startMs)}
                    />
                  </div>
                  <div className="row nudges">
                    <button
                      disabled={timingLocked || duration <= min}
                      onClick={() => resize(Math.max(min, duration - 500))}
                    >
                      −500ms
                    </button>
                    <button
                      disabled={timingLocked || duration >= max}
                      onClick={() => resize(Math.min(max, duration + 500))}
                    >
                      +500ms
                    </button>
                    <button className="tint" onClick={() => reopen(i)}>
                      {tr("回看 / 调参")}
                    </button>
                  </div>
                  <div className="shotControls">
                    <select
                      data-testid="shot-palette-select"
                      aria-label={tr("分镜配色")}
                      disabled={timingLocked}
                      title={warning || tr("仅更改此分镜的配色")}
                      value={s.paletteOverrideId ?? ""}
                      onChange={(e) => setBoard(setShotPalette(board, i, e.target.value))}
                    >
                      <option value="">{tr("全局配色")}</option>
                      {r.palettes.map((p) => (
                        <option key={p.id} value={p.id}>{nameOf(p)}</option>
                      ))}
                    </select>
                    <select
                      data-testid="shot-sfx-select"
                      aria-label={local("分镜音效提示", "Shot SFX cue")}
                      title={sfxOptionLabel(s.sfxHint, lang)}
                      value={s.sfxHint ?? ""}
                      onChange={(e) => setBoard(setShotSfx(board, i, e.target.value as typeof SFX_CUES[number]))}
                    >
                      {SFX_CUES.map(cue => (
                        <option key={cue} value={cue}>{sfxOptionLabel(cue, lang)}</option>
                      ))}
                    </select>
                  </div>
                  <input
                    style={{ width: "100%" }}
                    aria-label={tr("导演备注")}
                    placeholder={tr("导演备注")}
                    value={s.notes ?? ""}
                    onChange={(e) => patch({ notes: e.target.value })}
                  />
                </div>
              );
            })}
            {!!externalAep.length && <small>{local("外部模板合计 ", "External duration ")}
              {formatTimecode(externalMs)} · {local("分镜文件包含外部模板，连播和时间轴仅含内置动效。",
              "The board includes external templates. Playback and timeline cover built-in effects only.")}</small>}
            {externalAep.map((shot,i) => <div className="shot" key={shot.templateId + i}>
              <div className="row spread">
                <strong>{shot.code} · {shot.compName}</strong>
                <button aria-label={tr("删除")} onClick={() => setBoard({...board,
                  externalAep: externalAep.filter((_,index)=>index!==i)})}><Trash2 size={14}/></button>
              </div>
              <small>{shot.durationSec} {local("秒","s")} · {local("排版与缓动已锁定","Layout and easing locked")}</small>
              <details style={{overflowWrap:"anywhere"}}>
                <summary>{local("工程与替换内容","Project and replacements")}</summary>
                <small>{shot.aepPath}</small>
                {Object.entries(shot.slots).map(([key,value]) => <div key={key}>{value}</div>)}
              </details>
            </div>)}
          </div>
          {error && <p role="alert">{error}</p>}
        </section>
        <footer>
          <CopyButton
            label={tr("复制 MCP 极简指令")}
            value={output?.mcpShortPrompt ?? ""}
          />
          <CopyButton
            label={tr("复制完整 AI 分镜单 (Markdown)")}
            value={output?.markdownBrief ?? ""}
          />
          <CopyButton
            label={externalAep.length && !output ? local("复制分镜 JSON", "Copy board JSON") : tr("复制编译 JSON")}
            value={output ? JSON.stringify(externalAep.length ? { ...output, externalAep } : output, null, 2) : backup}
          />
          <CopyButton label={tr("分享链接")} value={output && !externalAep.length ? shareUrl(board) : ""} />
          <DownloadButton
            label={local("导出分镜工程", "Export project")}
            subject={tr("分镜 JSON")}
            disabled={externalAep.length ? !backup : !output}
            download={() => downloadText({ name: boardExportFilename(board.title), mimeType: "application/json", text: serializeBoardJson(board) })}
          />
          <button aria-haspopup="dialog" onClick={() => show("import")}>{local("导入分镜工程", "Import project")}</button>
        </footer>
      </aside>
      {panel === "import" && (
        <BoardImport close={close} restore={(next) => {
          setBoard(next);
          select(undefined);
          setEditError("");
          expand(true);
          close();
        }} />
      )}
      {timeline && panel === "sequence" && (
        <SequencePlayer compiled={timeline} close={close} />
      )}
      {timeline && panel === "export" && (
        <TimingExports compiled={timeline} close={close} />
      )}
    </ActionFeedback>
  );
}

function BoardImport({ close, restore }: {
  close: () => void;
  restore: (board: StoryboardSpec) => void;
}) {
  const { tr, lang, local, nameOf } = useI18n();
  const [text, setText] = useState("");
  const [reading, setReading] = useState(false);
  const [error, setError] = useState("");
  return (
    <Modal title={local("导入分镜工程", "Import project")} close={close}>
      <p>{local(
        "选择 .milkfish.json 工程或 .json 备份（含旧版 .board.json），也可粘贴 JSON。验证通过后将替换当前分镜。",
        "Choose a .milkfish.json project or a .json backup (including older .board.json files), or paste JSON. A valid import replaces the current storyboard.",
      )}</p>
      <input
        type="file"
        aria-label={tr("分镜文件 JSON")}
        accept=".milkfish.json,.json,application/json"
        disabled={reading}
        onChange={async (e) => {
          const file = e.target.files?.[0];
          if (!file) return;
          e.target.value = "";
          setReading(true);
          setError("");
          setText("");
          try {
            setText(await file.text());
          } catch {
            setError(tr("无法读取文件"));
          } finally {
            setReading(false);
          }
        }}
      />
      <textarea
        className="boardJson"
        aria-label={tr("粘贴分镜")}
        rows={8}
        spellCheck={false}
        disabled={reading}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          setError("");
        }}
      />
      {error && <p role="alert">{error}</p>}
      <button className="primary" disabled={reading || !text.trim()} onClick={() => {
        try {
          restore(parseBoardJson(text));
        } catch (e) {
          setError(errorMessage(e));
        }
      }}>
        {tr("替换分镜")}
      </button>
    </Modal>
  );
}

function TimeField({
  disabled,
  label,
  value,
  min,
  max,
  commit,
}: {
  disabled: boolean;
  label: string;
  value: number;
  min: number;
  max?: number;
  commit: (value: number) => void;
}) {
  // Commit once on blur, so partially typed digits never ripple through the board.
  return (
    <label>
      {label} <code>ms</code>
      <input
        key={value}
        disabled={disabled}
        type="number"
        step="any"
        defaultValue={value}
        min={min}
        max={max}
        onKeyDown={(e) => {
          if (e.key === "Escape") e.currentTarget.value = String(value);
          if (e.key === "Enter" || e.key === "Escape") e.currentTarget.blur();
        }}
        onBlur={(e) => {
          const input = e.currentTarget;
          const next = Number.isFinite(input.valueAsNumber)
            ? Math.max(min, Math.min(input.valueAsNumber, max ?? Infinity))
            : value;
          input.value = String(next);
          if (next !== value) commit(next);
        }}
      />
    </label>
  );
}

function downloadText({ text, name, mimeType }: Pick<ReturnType<typeof timingFile>, "text" | "name" | "mimeType">) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([text], { type: mimeType }));
  link.download = name;
  try {
    link.click();
  } finally {
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }
}

function TimingExports({ compiled, close }: {
  compiled: CompiledStoryboard;
  close: () => void;
}) {
  const { tr, lang, local, nameOf } = useI18n();
  return (
    <Modal title={tr("时间轴导出")} close={close}>
      <p>{tr("保留分镜间隔。剪映方案供 AI 或脚本读取，Remotion 按帧率对齐切点。GSAP 导出网页模块，AE 创建参考图层和标记。FCPXML 1.9 导出时间轴标记。")}</p>
      <NexrenderDownload board={compiled.storyboard} />
      {STORYBOARD_EXPORT_FORMATS.map((format) => {
        const formatLabel = exportFormatLabel(format, lang);
        // One exporter can reject timing that other formats represent exactly.
        try {
          const file = timingFile(compiled, format);
          return (
            <div className="row exportRow" key={format} role="group" aria-label={formatLabel}>
              <strong>{formatLabel}</strong>
              <CopyButton label={tr("复制")} subject={formatLabel} value={file.text} />
              <DownloadButton label={tr("下载") + " " + file.extension} subject={formatLabel} download={() => downloadText(file)} />
            </div>
          );
        } catch (e) {
          return <p key={format} role="alert">{formatLabel} · {errorMessage(e, lang)}</p>;
        }
      })}
    </Modal>
  );
}
