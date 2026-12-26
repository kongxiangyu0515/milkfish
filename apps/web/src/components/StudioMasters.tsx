"use client";
import React, { createContext, useContext, useState } from "react";
import { Download, Shuffle } from "lucide-react";
import { REGISTRY } from "@milkfish/catalog/registry";
import type { StoryboardShot, StoryboardSpec } from "@milkfish/schema";
import { useI18n } from "../lib/i18n";
import type { MessageKey } from "../lib/messages";
import { checkedLabel, masterLabels, masterOf, masters, type Master, type ShotEdit } from "../lib/masters";

type Studio = {
  board: StoryboardSpec;
  rotation: boolean;
  selectMaster: (master: Master) => void;
  edits: Map<string, ShotEdit>;
  setEdits: React.Dispatch<React.SetStateAction<Map<string, ShotEdit>>>;
};

const Context = createContext<Studio | null>(null);
export const useStudio = () => useContext(Context)!;

export function StudioProvider({ children, ...props }: Omit<Studio, "edits" | "setEdits"> & { children: React.ReactNode }) {
  const [edits, setEdits] = useState(new Map<string, ShotEdit>());
  return <Context.Provider value={{ ...props, edits, setEdits }}>{children}</Context.Provider>;
}

export function MasterPicker() {
  const { tr } = useI18n();
  const { board, rotation, selectMaster } = useStudio();
  const current = rotation ? "auto" : masterOf(board.paletteId);
  return <div role="group" className="masterPicker" aria-label={tr("商业母版")}>
    <strong>{tr("商业母版")}</strong>
    {masters.map(id => {
      const tokens = REGISTRY.palettes.find(p => p.id === id)?.tokens;
      return <button type="button" key={id} data-master={id} aria-pressed={id === current}
        title={tr("应用至全部镜头，替换单镜配色")} onClick={() => selectMaster(id)}>
        {tokens ? <span aria-hidden className="masterSwatch">
          {[tokens.bg, tokens.inkPrimary, tokens.accent].map((color, i) =>
            <i key={i} style={{ background: color }} />)}
        </span> : <Shuffle size={15} aria-hidden />}
        {tr(masterLabels[id])}
      </button>;
    })}
  </div>;
}

export function JobControls({ shot }: { shot: StoryboardShot }) {
  const { board, edits, setEdits } = useStudio();
  const { tr, nameOf } = useI18n();
  const id = shot.paletteOverrideId ?? board.paletteId;
  const master = masterOf(id);
  const edit = edits.get(shot.shotId) ?? { source: shot.notes ?? "" };
  function change(patch: Partial<ShotEdit>) {
    setEdits(prev => new Map(prev).set(shot.shotId, { ...edit, ...patch }));
  }
  const invalid = invalidLabel(edit);
  return <details className="wizMoreDrawer" open={!!master}>
    <summary>{tr("作业包可调参数")} · {tr("主题色板")} · {
      nameOf(REGISTRY.palettes.find(p => p.id === id)!)}</summary>
    <div className="jobFields">
      <label>{tr("强调数字")}
        <input type="text" value={edit.numberLabel ?? ""} maxLength={80} aria-invalid={invalid}
          placeholder={tr("保留单位，沿用原句")}
          onChange={e => change({ numberLabel: e.target.value.trim() ? e.target.value : undefined })} />
      </label>
      <label><input type="checkbox" checked={edit.showBadge ?? true}
        onChange={e => change({ showBadge: e.target.checked })} /> {tr("显示合规微文案")}</label>
      {invalid && <p role="alert">{tr("数字须与原稿一致，保留正负号、单位与风险限定。")}</p>}
      <small>{tr("引擎模式")} · {tr("五代极速用于本机出片，六点一代商业级浏览器渲染仅支持示范片。")}</small>
    </div>
  </details>;
}

function invalidLabel(edit: ShotEdit) {
  if (!edit.numberLabel) return false;
  try { checkedLabel(edit.source, edit.numberLabel); return false; }
  catch { return true; }
}

const errors: Record<string, MessageKey> = {
  UNVERIFIED_FACT: "数字须与原稿一致，保留正负号、单位与风险限定。",
  TEMPLATE_MISSING: "请将合成模板放入本机素材目录，再重新导出。",
  OUTPUT_EXISTS: "请先移走素材目录中已有的同名成片。",
  UNSAFE_PATH: "模板路径不安全，请使用本机普通文件。",
  INVALID_TIMELINE: "仅支持每秒三十帧的分镜。",
  MISSING_SOURCE: "请先为每个镜头填写口播原句。",
};

export function NexrenderDownload({ board }: { board: StoryboardSpec }) {
  const edits = useContext(Context)?.edits;
  const { tr } = useI18n();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function download() {
    setError("");
    const rows = board.shots.map(({ shotId, notes }) => ({
      shotId, showBadge: true, ...(edits?.get(shotId) ?? { source: notes ?? "" }),
    }));
    if (rows.some(e => !e.source.trim()) || board.shots.some(s => !s.notes?.trim())) return setError("MISSING_SOURCE");
    if (rows.some(invalidLabel)) return setError("UNVERIFIED_FACT");
    setBusy(true);
    try {
      const res = await fetch("/api/export/nexrender", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ storyboard: board, edits: rows }),
      });
      if (!res.ok) return setError((await res.json()).code || "FAILED");
      const link = document.createElement("a");
      const url = URL.createObjectURL(await res.blob());
      link.href = url;
      link.download = "nexrender-job.json";
      document.body.appendChild(link);
      try { link.click(); }
      finally { link.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000); }
    } catch { setError("FAILED"); }
    finally { setBusy(false); }
  }
  return <div className="jobDownload">
    <button type="button" className="tint" disabled={busy} onClick={download} data-testid="export-nexrender">
      <Download size={15} />{busy ? tr("正在校验作业") : tr("导出后期合成作业包")}
    </button>
    {error && <p role="alert">{tr(errors[error] ?? "作业导出失败，请检查分镜参数与本机服务。")}
      {error === "TEMPLATE_MISSING" && <code> apps/web/media/milkfish.aep · Main</code>}</p>}
  </div>;
}
