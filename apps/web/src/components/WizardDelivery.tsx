"use client";
import { useI18n } from "../lib/i18n";
import React, { useEffect, useState } from "react";
import type { StoryboardSpec } from "@milkfish/schema";
import type { VisualKitIconId } from "@milkfish/visual-kit";

export async function requestJson(url: string, payload?: object, signal?: AbortSignal) {
  const response = await fetch(url, {
    signal, cache: "no-store",
    ...(payload && { method: "POST", ...(payload instanceof FormData ? { body: payload } :
      { headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) }) }),
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result) throw Object.assign(
    Error(result?.error ?? "本机服务暂不可用，请重新启动工作台后重试"), { status: response.status });
  return result;
}

type Job = { jobId: string; status: "queued" | "rendering" | "done" | "error"; progress: number; stage: string };
export function pollRenderStatus(
  url: string,
  update: (job: Job) => void,
  failed: (message: string, expired: boolean) => void,
  lang: "zh" | "en" = "zh",
) {
  const controller = new AbortController();
  let failures = 0;
  let timer: ReturnType<typeof setTimeout>;
  async function poll() {
    try {
      const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(10_000)]);
      const job: Job = await requestJson(url, undefined, signal);
      if (controller.signal.aborted) return;
      failures = 0;
      update(job);
      if (job.status === "done" || job.status === "error") return;
    } catch (error) {
      if (controller.signal.aborted) return;
      if ((error as { status?: number }).status === 404) {
        return failed(lang === "en" ? "Render job missing or expired" : "任务不存在或已过期", true);
      }
      if (++failures > 3) {
        return failed(
          lang === "en" ? "Unable to fetch render progress. Reconnect to retry." : "暂时无法获取渲染进度，请重新连接",
          false,
        );
      }
    }
    timer = setTimeout(poll, 850 * 2 ** failures);
  }
  timer = setTimeout(poll, 850);
  return () => { clearTimeout(timer); controller.abort(); };
}

export function RenderProgress({ job }: { job: Job }) {
  const { tr, lang, local, nameOf } = useI18n();
  return job.status === "error" ? <p role="alert">{job.stage}</p> : <div role="status">
    <progress value={job.progress} max={100} aria-label={tr("渲染进度")} />
    {job.stage} · {job.progress}%
  </div>;
}

export function RenderDelivery({ board, file, icons, durationMs, disabled, autoTrimSilence = true, onToggleAutoTrim }: {
  board: StoryboardSpec; file?: File; icons: Record<string, VisualKitIconId>; durationMs?: number; disabled: boolean;
  autoTrimSilence?: boolean; onToggleAutoTrim?: (next: boolean) => void;
}) {
  const { tr, lang, local, nameOf } = useI18n();
  const [test, setTest] = useState(!file);
  const [job, setJob] = useState<Job>();
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const busy = sending || job?.status === "queued" || job?.status === "rendering";
  const endpoint = "/api/render/mp4";
  const url = endpoint + "?jobId=" + job?.jobId;

  useEffect(() => {
    setTest(!file);
  }, [file]);

  const polling = !!job && busy && !error;
  useEffect(() => {
    if (!polling) return;
    return pollRenderStatus(url, setJob, (message, expired) => {
      setError(message);
      if (expired) setJob(undefined);
    }, lang);
  }, [polling, url, lang]);

  async function start() {
    setSending(true);
    setJob(undefined);
    setError("");
    try {
      const data = {
        storyboard: board,
        aspectRatio: board.aspectRatio,
        icons,
        durationMs: test ? durationMs : undefined,
        preset: test ? "test-portrait" : "source",
        autoTrimSilence: !test && autoTrimSilence,
        minSilenceMs: 600,
      };
      if (test) setJob(await requestJson(endpoint, data));
      else if (file) {
        const form = new FormData();
        form.set("request", JSON.stringify(data));
        form.set("video", file);
        setJob(await requestJson(endpoint, form));
      }
    } catch (e) { setError((e as Error).message); }
    finally { setSending(false); }
  }

  return <div className="wizRender">
    <label className="wizCheckRow">
      <input type="checkbox" checked={test} disabled={busy} onChange={e => setTest(e.target.checked)} />
      {tr("使用测试人像底片试渲染")}
    </label>
    <small>{test ? tr("使用动态插画人像，无口播原声") : file ? tr("将原片传给本机渲染器 ·") + " " + file.name : tr("请回第一步选择本机原片")}</small>
    {onToggleAutoTrim && (
      <label className="wizCheckRow">
        <input
          type="checkbox"
          data-testid="render-trim-silence-toggle"
          checked={autoTrimSilence}
          disabled={busy || test}
          onChange={e => onToggleAutoTrim(e.target.checked)}
        />
        {tr("自动去停顿（剪除 >0.6 秒静音气口并同步对齐字幕）")}
      </label>
    )}
    <button type="button" className="primary" data-testid="render-start"
      disabled={disabled || busy || (!test && !file)} onClick={start}>
      {sending ? tr("正在提交…") : busy ? tr("本机渲染中…") : tr("一键生成 MP4 成片")}
    </button>
    {job && <RenderProgress job={job} />}
    {error && job && busy && <button type="button" onClick={() => setError("")}>{tr("重新连接渲染任务")}</button>}
    {error && <p role="alert">{error}</p>}
    {job?.status === "done" && <>
      <video controls playsInline preload="metadata" src={url + "&download=1&inline=1"} />
      <a href={url + "&download=1"} download="milkfish.mp4">{tr("下载 MP4 成片")}</a>
      <small>{tr("本机最多保留 5 个任务，成片最长保留一小时，请及时下载。")}</small>
    </>}
  </div>;
}

export function JianyingDelivery({ board, onDownload }: {
  board: StoryboardSpec; onDownload: (json: string) => void;
}) {
  const { tr, lang, local, nameOf } = useI18n();
  const [result, setResult] = useState<{ plan: object; steps: { title: string }[] }>();
  const [error, setError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    setError("");
    setResult(undefined);
    requestJson("/api/jianying/plan", { storyboard: board, draftTitle: board.title }, controller.signal)
      .then(setResult).catch(e => { if (!controller.signal.aborted) setError(e.message); });
    return () => controller.abort();
  }, [board]);
  return <>
    <h2>{tr("剪映装配预演")}</h2>
    <p>{tr("仅模拟动作，不操作桌面。原片和叠加片段使用示例路径，实际装配前需替换并核对素材。")}</p>
    {error ? <p role="alert">{error}</p> : result ? <>
      <details className="wizAdvancedDrawer">
        <summary>{tr("安全预演通过 · 查看")} {result.steps.length} {tr("步")}</summary>
        <ol>{result.steps.map((step, i) => <li key={i}>{step.title}</li>)}</ol>
      </details>
      <button type="button" onClick={() => onDownload(JSON.stringify(result.plan, null, 2))}>{tr("保存剪映装配方案")}</button>
    </> : <p>{tr("正在预演…")}</p>}
  </>;
}
