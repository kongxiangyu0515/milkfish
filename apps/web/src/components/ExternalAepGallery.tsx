"use client";
import React, { useEffect, useState } from "react";
import { LockKeyhole, Plus } from "lucide-react";
import type { StoryboardSpec } from "@milkfish/schema";
import { useI18n } from "../lib/i18n";
import {
  makeShot,
  type ExternalBoard,
  type ExternalShot,
  type Template,
} from "../../../../scripts/render/v7-ae-engine/gallery-contract";

type Add = (shot: ExternalShot) => void;
export function withExternalShot(board: StoryboardSpec & ExternalBoard, shot: ExternalShot) {
  return { ...board, externalAep: [...(board.externalAep ?? []), shot] };
}

type Library = {
  root: string;
  templates: Template[];
  status?: string;
  failures?: string[];
  rendered?: number;
  skipped?: number;
};
const storageKey = "milkfish.external.directory";

export function ExternalAepGallery({ add }: { add: Add }) {
  const { local } = useI18n();
  const [dir, setDir] = useState("");
  const [skip, setSkip] = useState(true);
  const [busy, setBusy] = useState(false);
  const [data, setData] = useState<Library>();
  const [error, setError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    let saved = "";
    try {
      saved = localStorage.getItem(storageKey) || "";
    } catch {}
    setDir(saved);
    fetch("/api/templates/external" + (saved ? "?dir=" + encodeURIComponent(saved) : ""), {
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok) return;
        const library: Library = await response.json();
        if (!controller.signal.aborted) {
          setDir((old) => old || library.root);
          setData((old) => old ?? library);
        }
      })
      .catch(() => {});
    return () => controller.abort();
  }, []);
  async function scan() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/templates/ingest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dir: dir.trim() || undefined, skipExisting: skip }),
      });
      const result = await response.json();
      if (!response.ok) {
        setError(result.error);
        return;
      }
      setData(result);
      setDir(result.root);
      try {
        localStorage.setItem(storageKey, result.root);
      } catch {}
    } catch {
      setError("ingest");
    } finally {
      setBusy(false);
    }
  }
  const messages: Record<string, string> = {
    directory: local(
      "请检查外部目录是否存在、可访问且位于项目之外。",
      "Choose an accessible directory outside the project.",
    ),
    busy: local("已有入库任务在运行。", "An import is already running."),
    ingest: local(
      "入库失败，请检查索引和目录读写权限。",
      "Import failed. Check the index and folder permissions.",
    ),
    empty: local("目录内没有工程文件。", "No projects found in this folder."),
    "no-ae": local(
      "未找到可用的渲染程序，请安装 AE 或配置 AE_SUPPORT。",
      "Install After Effects or configure AE_SUPPORT.",
    ),
    partial: local(
      "以下工程未能更新，请检查素材和合成名称。",
      "Check the media and composition names for these projects.",
    ),
  };
  return (
    <div style={{ marginBlock: "12px 20px", display: "grid", gap: 12, minWidth: 0 }}>
      <div className="row spread">
        <h2>{local("外部商业 .aep 模板库", "Commercial .aep templates")}</h2>
        <label className="row">
          <input
            type="checkbox"
            checked={skip}
            disabled={busy}
            onChange={(e) => setSkip(e.target.checked)}
          />
          {local("跳过已有预览", "Reuse existing previews")}
        </label>
      </div>
      <form
        className="row"
        style={{ flexWrap: "wrap" }}
        onSubmit={(e) => {
          e.preventDefault();
          void scan();
        }}
      >
        <input
          aria-label={local("本地模板目录", "Local template directory")}
          style={{ flex: "1 1 220px", minWidth: 0 }}
          placeholder="D:\milkfish-templates"
          disabled={busy}
          value={dir}
          onChange={(e) => setDir(e.target.value)}
        />
        <button className="primary" disabled={busy}>
          {busy
            ? local("正在扫描与渲染…", "Scanning and rendering…")
            : local("扫描并生成 3 秒预览", "Scan and render 3-second previews")}
        </button>
      </form>
      <small role="status">
        {error
          ? messages[error] || messages.ingest
          : !busy &&
            data?.status && (
              <>
                {messages[data.status] ??
                  local(
                    "已生成 " + data.rendered + " 个预览，复用 " + data.skipped + " 个",
                    "Rendered " + data.rendered + " previews · Reused " + data.skipped,
                  )}{" "}
                {data.failures?.join(" · ")}
              </>
            )}
      </small>
      {!!data?.templates.length && (
        <div className="gallery">
          {data.templates.map((t) => (
            <Card key={t.id} t={t} root={data.root} add={add} />
          ))}
        </div>
      )}
    </div>
  );
}

function Card({ t, root, add }: { t: Template; root: string; add: Add }) {
  const { local } = useI18n();
  const [slots, setSlots] = useState<Record<string, string>>(() =>
    Object.fromEntries(t.slots.map((s) => [s.id, s.defaultText])),
  );
  const [duration, setDuration] = useState(String(t.durationSec));
  const [palette, setPalette] = useState<string>(t.allowedBrandPalettes[0]);
  const [invalid, setInvalid] = useState(false);
  const labels = {
    title: local("口播标题", "Narration title"),
    data: local("数据解读", "Data explainer"),
    illustration: local("配图讲解", "Illustrated narration"),
    original: local("原始配色", "Original"),
    navy: local("深蓝", "Navy"),
    amber: local("琥珀", "Amber"),
    image: local("图片路径", "Image path"),
    text: local("文字", "Text"),
    number: local("数字", "Number"),
  };
  return (
    <article
      style={{ padding: 14, display: "grid", gap: 10, alignContent: "start", overflowWrap: "anywhere" }}
    >
      <div className="row spread">
        <code>{t.code}</code>
        <small>{t.sceneTags.map((k) => labels[k]).join(" · ")}</small>
      </div>
      <video
        aria-label={t.name}
        loop
        muted
        autoPlay
        playsInline
        style={{ width: "100%", height: 212, background: "black", borderRadius: 8 }}
        src={"/api/templates/preview?" + new URLSearchParams({ dir: root, id: t.id })}
      />
      <strong>{t.name}</strong>
      <small>
        {t.compName} · {t.width} × {t.height}
      </small>
      <small className="row">
        <LockKeyhole size={14} />
        {local("排版与缓动已锁定", "Layout and easing locked")}
      </small>
      <details>
        <summary style={{ cursor: "pointer" }}>
          {local("可替换内容", "Editable content")} · {t.slots.length}
        </summary>
        <div style={{ maxHeight: 280, overflowY: "auto" }}>
          {t.slots.map((s) => (
            <label key={s.id} style={{ display: "grid", gap: 4, marginBlock: 8 }}>
              <small>
                {labels[s.type]} · {s.layerName} {s.type !== "image" && "≤ " + s.maxChars}
              </small>
              <input
                style={{ width: "100%" }}
                value={slots[s.id]}
                maxLength={s.maxChars}
                placeholder={
                  s.type === "image" ? local("留空保留原图", "Leave blank to keep original") : undefined
                }
                onChange={(e) => setSlots({ ...slots, [s.id]: e.target.value })}
              />
            </label>
          ))}
        </div>
      </details>
      <label className="row spread">
        {local("对齐时长（秒）", "Duration (seconds)")}
        <input
          style={{ width: 90 }}
          type="number"
          min="0.001"
          step="any"
          value={duration}
          onChange={(e) => setDuration(e.target.value)}
        />
      </label>
      <label className="row spread">
        {local("品牌色板", "Brand palette")}
        <select value={palette} onChange={(e) => setPalette(e.target.value)}>
          {t.allowedBrandPalettes.map((p) => (
            <option key={p} value={p}>
              {labels[p]}
            </option>
          ))}
        </select>
      </label>
      {invalid && (
        <small role="alert">
          {local(
            "请检查时长、字数和图片路径。金融数字和免责声明须保留原文。",
            "Check duration, length and image paths. Preserve financial figures and disclaimers.",
          )}
        </small>
      )}
      <button
        onClick={() => {
          try {
            add(makeShot(t, slots, Number(duration), palette));
            setInvalid(false);
          } catch {
            setInvalid(true);
          }
        }}
      >
        <Plus size={15} />
        {local("加入右侧分镜篮", "Add to storyboard")}
      </button>
    </article>
  );
}
