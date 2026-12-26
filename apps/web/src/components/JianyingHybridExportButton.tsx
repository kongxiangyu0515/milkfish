"use client";

import React, { useState } from "react";
import type { StoryboardSpec } from "@milkfish/schema";
import type { ExternalBoard } from "../../../../scripts/render/v7-ae-engine/gallery-contract";
import type { exportHybridDraft } from "@milkfish/jianying-cua";
import { useI18n } from "../lib/i18n";
import { Modal } from "./Shared";

type Result = Awaited<ReturnType<typeof exportHybridDraft>>;
const pastedPath = (value: FormDataEntryValue | null) =>
  typeof value === "string" ? value.trim().replace(/^"([^"]+)"$/, "$1") : "";

export function JianyingHybridExportButton({ board }: { board: StoryboardSpec & ExternalBoard }) {
  const { local } = useI18n();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<Result>();
  const title = local("导出剪映混合双轨草稿", "Export hybrid CapCut draft");
  const messages: Record<string, string> = {
    INVALID_TEMPLATE: local("模板或索引已变更，请重新入库并选择模板。", "Re-import and select the template again."),
    UNVERIFIED_FACT: local(
      "文案未通过核验，请检查原句、数字和否定词。",
      "Check the source wording, numbers and negations.",
    ),
    INVALID_TIMELINE: local(
      "请检查分镜时段、模板绑定和字幕重叠。",
      "Check shot ranges, template bindings and caption overlaps.",
    ),
    EMPTY_DRAFT: local("请添加原片、字幕、标题或模板。", "Add a video, captions, a title or a template."),
    INVALID_MEDIA: local("无法读取原片，请检查路径和视频格式。", "Check the source file path and format."),
    SHORT_VIDEO: local("原片短于分镜所需时长。", "The source is too short for this timeline."),
    SHORT_TEMPLATE: local("模板时长不足，请缩短分镜。", "The template is too short. Shorten the shot."),
    BUSY: local("渲染引擎忙，请稍后重试。", "The renderer is busy. Try again later."),
    RENDER_FAILED: local(
      "透明渲染失败，请检查本机引擎、字体、合成和槽位。",
      "Check After Effects, fonts, composition and slots.",
    ),
    DESTINATION_UNAVAILABLE: local(
      "目标已存在或无法写入，请更换项目名或目录。",
      "Destination unavailable. Choose another name or folder.",
    ),
    INVALID_PATH: local(
      "请使用仓库外的本机绝对路径，并检查项目名与文件扩展名。",
      "Use absolute local paths outside the repository. Check names and extensions.",
    ),
  };
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setPending(true);
    setError("");
    setResult(undefined);
    try {
      const file = form.get("file");
      const storyboard = file instanceof File && file.name ? JSON.parse(await file.text()) : board;
      const response = await fetch("/api/jianying-draft/export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          storyboard,
          projectName: form.get("name"),
          outputDir: pastedPath(form.get("dir")),
          sourceVideoPath: pastedPath(form.get("source")) || undefined,
          renderAe: form.has("render"),
        }),
      });
      const value = await response.json();
      if (response.ok) setResult(value);
      else
        setError(
          messages[value.code] ?? local("请检查分镜单与本机目录。", "Check the storyboard and local folder."),
        );
    } catch {
      setError(
        local("无法读取分镜单或连接本机服务。", "Could not read the storyboard or reach the local server."),
      );
    } finally {
      setPending(false);
    }
  }
  return (
    <>
      <button
        id="export-jianying"
        type="button"
        aria-haspopup="dialog"
        onClick={() => {
          setOpen(true);
          setResult(undefined);
          setError("");
        }}
      >
        {title}
      </button>
      {open && (
        <Modal
          title={title}
          close={() => {
            if (!pending) setOpen(false);
          }}
        >
          <form onSubmit={submit} style={{ display: "grid", gap: 12 }}>
            {!!board.externalAep?.length && <small>{local(
              "使用分镜篮时，外部模板按加入顺序接在常规分镜之后。",
              "Basket templates follow the regular shots in the order added.",
            )}</small>}
            <label>
              {local("项目名", "Project name")}
              <input required name="name" defaultValue={board.title} />
            </label>
            <label>
              {local("本机输出目录", "Local output folder")}
              <input required name="dir" placeholder={local("D:\\剪映草稿", "D:\\milkfish-drafts")} />
            </label>
            <label>
              {local("口播原片路径（选填）", "Source video path (optional)")}
              <input name="source" />
            </label>
            <label>
              {local(
                "载入带模板绑定的分镜单（留空使用分镜篮）",
                "Load a storyboard with template bindings (defaults to basket)",
              )}
              <input type="file" name="file" accept=".json,application/json" />
            </label>
            <label>
              <input type="checkbox" name="render" />{" "}
              {local("用本机引擎渲染透明模板", "Render transparent templates with local After Effects")}
            </label>
            <small>
              {local(
                "未勾选时，模板仅生成占位记录，无法直接播放。",
                "Unchecked templates produce placeholder references only.",
              )}
            </small>
            <button className="primary" disabled={pending}>
              {pending ? local("正在生成，请稍候…", "Exporting…") : title}
            </button>
          </form>
          {error && <p role="alert">{error}</p>}
          {result && (
            <section role="status" style={{ overflowWrap: "anywhere" }}>
              <h3>
                {result.manifest.dryRun
                  ? local("已生成占位草稿", "Placeholder draft saved")
                  : local("草稿已保存", "Draft saved")}
              </h3>
              <p>{result.draftDir}</p>
              {(["main", "subtitles", "titles", "ae"] as const).map((key, i) => (
                <p key={key}>
                  {local(
                    ["口播", "字幕", "标题", "透明模板"][i]!,
                    ["Video", "Captions", "Titles", "Templates"][i]!,
                  )}
                  {" · "}
                  {result.summary[key].count}
                  {local(" 段", " clips")} · {result.summary[key].durationUs / 1e6}
                  {local(" 秒", " s")}
                </p>
              ))}
              <a
                download="milkfish-track-manifest.json"
                href={
                  "data:application/json;charset=utf-8," +
                  encodeURIComponent(JSON.stringify(result.manifest, null, 2))
                }
              >
                {local("下载轨道清单", "Download track manifest")}
              </a>
            </section>
          )}
        </Modal>
      )}
    </>
  );
}
