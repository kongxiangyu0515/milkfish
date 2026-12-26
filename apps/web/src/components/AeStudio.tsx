"use client";
import React, { useRef, useState } from "react";
import { Layers, X } from "lucide-react";
import { applyCues, narration, verified, type Binding, type Delivery, type Health, type Scan, type Slot } from "../lib/ae";
import type { Lang } from "../lib/i18n";

type Values = Record<string, Binding>;
const translate = (lang: Lang) => (zh: string, en: string) => lang === "zh" ? zh : en;
const pastedPath = (value: string) => value.replace(/^"([^"]+)"$/, "$1");

async function request<T>(path: string, input?: object): Promise<T> {
  const response = await fetch("/api/ae/" + path, input ? {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(input),
  } : { cache: "no-store" });
  const data = await response.json();
  if (!response.ok) throw Error(data.code);
  return data;
}

export function AeStatus({ lang, health }: { lang: Lang; health: Health }) {
  const t = translate(lang);
  return health.available && health.aerender ? <strong className="aeReady">
    AE {health.year} ({health.version}) · {health.deep ? t("深度体检通过", "Probe passed") : t("已就绪", "Ready")}
  </strong> : <p>{t("未检测到可用的本机动效软件和渲染器。请在装有 AE 的电脑上本地运行工作台，也可关闭面板，继续使用开源浏览器模式。",
    "After Effects and aerender are unavailable. Run the workbench locally on a Windows PC with both installed, or close this panel to continue in open-source browser mode.")}</p>;
}

export function SlotFields({ lang, slots, cues, values, change }: {
  lang: Lang; slots: Slot[]; cues: string[]; values: Values; change: (next: Values) => void;
}) {
  const t = translate(lang);
  return <div className="aeSlots">{slots.map(slot => {
    const { id, type, name } = slot;
    if (!slot.editable || (type !== "text" && type !== "number"))
      return <small key={id}>{name} · {slot.value} · {t("只读", "Read only")}</small>;
    const b = values[id];
    const bad = b && !verified(cues, b);
    function edit(text: string, cue: number) {
      const next = { ...values };
      if (text) next[id] = { kind: slot.type === "number" ? "number" : "text", text, cue };
      else delete next[id];
      change(next);
    }
    return <div key={id}>
      <label>{name} · {type === "number" ? t("数值", "Number") : t("文本", "Text")}
        <input value={b?.text ?? ""} placeholder={slot.value} aria-invalid={!!bad}
          onChange={e => edit(e.target.value, b?.cue ?? 0)} />
      </label>
      <label>{t("核对原句", "Source cue")}
        <select value={b?.cue ?? ""} onChange={e => {
          const cue = Number(e.target.value);
          edit(e.target.value ? cues[cue]! : "", cue);
        }}>
          <option value="">{t("沿用模板", "Keep original")}</option>
          {cues.map((line, i) => <option key={i} value={i}>{i + 1} · {line}</option>)}
        </select>
      </label>
      {bad && <small role="alert">{t("请核对原句，保留否定词、数字、单位和限定语。数值槽仅接受完整的纯数字。",
        "Match the source cue, including negations, figures, units and qualifiers. Numeric slots require a complete plain number.")}</small>}
    </div>;
  })}</div>;
}

export function AeStudio({ lang, currentScript }: { lang: Lang; currentScript: () => string }) {
  const t = translate(lang);
  const dialog = useRef<HTMLDialogElement>(null);
  const [health, setHealth] = useState<Health>();
  const [busy, setBusy] = useState<"health" | "scan" | "render">();
  const [error, setError] = useState("");
  const [path, setPath] = useState("");
  const [scan, setScan] = useState<Scan>();
  const [comp, setComp] = useState("");
  const [hide, setHide] = useState("");
  const [script, setScript] = useState("");
  const [imported, setImported] = useState("");
  const [font, setFont] = useState(true);
  const [values, setValues] = useState<Values>({});
  const [video, setVideo] = useState("");
  const [result, setResult] = useState<Delivery>();
  const cues = narration(script);
  const edits = Object.values(values);
  const valid = comp && cues.length <= 300 && edits.length > 0 && edits.every(b => verified(cues, b)) &&
    (!hide || /^[1-9]\d{0,5}(,[1-9]\d{0,5})*$/.test(hide));
  const errors: Record<string, string> = {
    INVALID_PATH: t("请检查文件格式和本机绝对路径，不能使用链接。", "Check local absolute paths and file formats. Links are unsupported."),
    BUSY: t("本机动效引擎正忙，请稍后重试。", "After Effects is busy. Try again later."),
    AE_UNAVAILABLE: t("本机渲染器不可用，请重新体检。", "Renderer unavailable. Run the probe again."),
    UNVERIFIED_FACT: t("请保留原句中的数字、限定语和否定词。", "Keep figures, qualifiers and negations from the source."),
    INSPECT_FAILED: t("扫描失败，请检查模板版本和依赖项。", "Scan failed. Check the project version and dependencies."),
    RENDER_FAILED: t("导出失败，请检查合成、字体、背景层、透明输出预设和磁盘空间。", "Export failed. Check the composition, fonts, background layers, alpha preset and free space."),
    EXPIRED: t("下载已过期，请重新导出。", "Download expired. Export again."),
  };
  async function perform(stage: NonNullable<typeof busy>, work: () => Promise<void>) {
    setBusy(stage);
    setError("");
    try { await work(); }
    catch (e) { setError(e instanceof Error ? e.message : "FAILED"); }
    finally { setBusy(undefined); }
  }
  function check(deep: boolean) {
    void perform("health", async () => {
      try { setHealth(await request<Health>("health?lang=" + lang + (deep ? "&probe=deep" : ""))); }
      catch (e) {
        if (e instanceof Error && e.message === "BUSY") throw e;
        setHealth({ available: false, aerender: false });
      }
    });
  }
  function inspect() {
    void perform("scan", async () => {
      setScan(undefined);
      setResult(undefined);
      setValues({});
      setHide("");
      const data = await request<Scan>("inspect", { templatePath: path });
      setScan(data);
      setComp(data.compositions.length === 1 ? data.compositions[0]!.name : "");
    });
  }
  function render(mode: "alpha" | "overlay") {
    void perform("render", async () => {
      setResult(undefined);
      let job = await request<Delivery>("render", {
        templatePath: path, compName: comp, bindings: values, cues, mode,
        font: font ? "HarmonyOS Sans SC Bold" : undefined,
        hide: hide ? hide.split(",").map(Number) : undefined,
        sourceVideoPath: mode === "overlay" ? video : undefined,
      });
      while (job.status === "rendering") {
        await new Promise(resolve => setTimeout(resolve, 2000));
        job = await request<Delivery>("render?jobId=" + encodeURIComponent(job.jobId));
      }
      if (!job.download) throw Error("RENDER_FAILED");
      setResult(job);
    });
  }
  const title = t("AE 商业模板与透明轨 · V7 专业版", "AE templates & alpha tracks · V7 Pro");
  return <>
    <button type="button" title={title} data-testid="ae-open" onClick={() => {
      dialog.current?.showModal();
      if (!busy) {
        if (script === imported) {
          const source = currentScript();
          setImported(source);
          setScript(source);
        }
        check(false);
      }
    }}><Layers size={15} />{t("AE 透明轨", "AE Alpha")}</button>
    <dialog className="aeStudio" ref={dialog} aria-label={title}>
      <section>
        <div className="row spread"><h2>{title}</h2>
          <button aria-label={t("关闭", "Close")} onClick={() => dialog.current?.close()}><X size={16} /></button>
        </div>
        <div className="row spread">
          {health && <AeStatus lang={lang} health={health} />}
          <button disabled={!!busy} onClick={() => check(true)}>{t("深度体检", "Run deep probe")}</button>
        </div>
        {health?.available && health.aerender && <fieldset disabled={!!busy}>
          <p>{t("仅打开可信工程。渲染使用临时副本，请为无损中间文件预留磁盘空间。",
            "Open trusted projects only. Rendering uses a temporary copy. Allow disk space for lossless intermediates.")}</p>
          <label>{t("模板绝对路径（.aep）", "Absolute template path (.aep)")}
            <input value={path} onChange={e => { setPath(pastedPath(e.target.value)); setScan(undefined); setResult(undefined); }} />
          </label>
          <button disabled={!path} onClick={inspect}>{t("扫描模板槽位", "Scan template slots")}</button>
          {scan && <>
            <label>{t("输出合成", "Output composition")}
              <select value={comp} onChange={e => { setComp(e.target.value); setHide(""); }}>
                <option value="">{t("选择合成", "Select composition")}</option>
                {scan.compositions.map(c => <option value={c.name} key={c.id}>{c.name} · {c.duration}{t(" 秒", " s")}</option>)}
              </select>
            </label>
            <label>{t("隐藏背景层序号（如 4,5，留空自动识别）", "Background layers to hide (e.g. 4,5 or blank for auto)")}
              <input value={hide} onChange={e => setHide(e.target.value.replace(/，/g, ","))} />
            </label>
            <label>{t("口播原稿 · 每行一句", "Source narration · one cue per line")}
              <textarea rows={4} value={script} onChange={e => setScript(e.target.value)} />
            </label>
            {cues.length > 300 && <small role="alert">{t("每次最多处理 300 句，请缩短原稿。", "Shorten the script to 300 cues or fewer.")}</small>}
            <div className="row">
              <button disabled={!cues.length || cues.length > 300} onClick={() => setValues(applyCues(scan.slots, cues))}>
                {t("应用当前口播文案", "Apply current narration")}</button>
              {script !== imported && <button onClick={() => {
                const source = currentScript();
                setImported(source);
                setScript(source);
              }}>{t("重新读取工作台原稿", "Reload workbench script")}</button>}
              <label><input type="checkbox" checked={font} onChange={e => setFont(e.target.checked)} />
                {t("自动中文字体 · 鸿蒙黑体粗体", "Chinese font · HarmonyOS Sans SC Bold")}</label>
            </div>
            <p>{t("选择原句后可摘取其中的文字。留空保留模板内容，至少绑定一项。",
              "Choose a cue, then edit its excerpt. Leave fields blank to keep originals. Bind at least one slot.")}</p>
            {cues.length <= 300 && <SlotFields lang={lang} slots={scan.slots} cues={cues} values={values} change={setValues} />}
            <button className="primary" disabled={!valid} onClick={() => render("alpha")}>
              {t("导出 ProRes 4444 透明动效轨（.mov）", "Export ProRes 4444 alpha track (.mov)")}</button>
            <small>{t("可拖入剪映、普瑞米尔或达芬奇时间线。", "Drag into CapCut, Premiere Pro or DaVinci Resolve.")}</small>
            <label>{t("原片绝对路径（.mp4 或 .mov）· 从首帧叠加", "Absolute source path (.mp4 or .mov) · overlay from frame one")}
              <input value={video} onChange={e => setVideo(pastedPath(e.target.value))} />
            </label>
            <button disabled={!valid || !video} onClick={() => render("overlay")}>
              {t("导出零抠像叠加成片（.mp4）", "Export overlay without keying (.mp4)")}</button>
          </>}
        </fieldset>}
        <div role="status">
          {busy === "health" && t("正在体检…", "Checking installation…")}
          {busy === "scan" && t("正在扫描模板…", "Scanning template…")}
          {busy === "render" && t("正在渲染并验证透明通道，请勿刷新页面。", "Rendering and verifying alpha. Keep this page open.")}
          {result && <a href={result.download} download>{t("下载上次导出", "Download last export")} · {Math.ceil(result.bytes! / 1048576)} MB</a>}
        </div>
        {error && <p role="alert">{errors[error] ?? t("操作失败，请检查输入和本机服务。", "Check your inputs and local server.")}</p>}
      </section>
    </dialog>
  </>;
}
