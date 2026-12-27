"use client";

import React, { useEffect, useMemo, useState } from "react";
import type { Asset } from "../lib/asset-search";
import { formatStyleDirective } from "../lib/asset-styles";
import { formatScriptAnnotation } from "../lib/asset-refs";
import { useI18n } from "../lib/i18n";
import { catalogLabel, tCat } from "../lib/messages-catalog";
import { lineExamples } from "../lib/script-line-matcher";
import { beatSfx, buildShotsFromAnnotations, formatAnnotatedScript, planScriptAnnotations,
  scriptExample, selectedAssets, type ScriptBeat } from "../lib/script-storyboard";
import { compileForPreview } from "../lib/storyboard";
import type { AssetExplorerProps } from "./AssetExplorer";
import { AssetCardActions } from "./AssetCardActions";
import { StyleBadge, StyleChips, type StyleSelection } from "./AssetShelf";
import { ActionFeedback, CopyButton } from "./Shared";
import "../app/script-annotator.css";

type Props = Pick<AssetExplorerProps, "board" | "setBoard" | "add" | "onOpenBasket"> & Partial<StyleSelection> & {
  open: boolean;
  locate: (row: Asset) => void;
  initialScript?: string;
};

type Change = Partial<Pick<ScriptBeat, "mode" | "choice">> & { removed?: boolean };

function quantity(n: number, noun: string) {
  return n + " " + noun + (n === 1 ? "" : "s");
}

export function ScriptAnnotator({ board, setBoard, add, locate, onOpenBasket, open, initialScript = "",
  styleDna = "", onStyleChange }: Props) {
  const { lang, local, tr } = useI18n();
  // Store example indices separately from user text so only presets change language.
  const [source, setSource] = useState<string | number>(initialScript);
  const [changes, setChanges] = useState<Record<number, Change>>({});
  const [loaded, setLoaded] = useState<number | null>(null);
  useEffect(() => {
    if (loaded === null) return;
    const timer = window.setTimeout(() => setLoaded(null), 4000);
    return () => window.clearTimeout(timer);
  }, [loaded]);
  const script = typeof source === "string" ? source :
    source === lineExamples.length ? scriptExample[lang] : tCat(lineExamples[source]!, lang);
  const { aspectRatio, targetTool } = board;
  const plan = useMemo(() => planScriptAnnotations(script, lang, { aspectRatio, targetTool, styleDna }),
    [script, lang, aspectRatio, targetTool, styleDna]);
  if (!open) return null;
  const beats = plan.beats.filter(beat => !changes[beat.index]?.removed)
    .map(beat => ({ ...beat, ...changes[beat.index] }));
  const count = beats.filter(beat => beat.mode === "matched").length;
  const clean = beats.length - count;
  const single = plan.beats.length === 1 ? beats[0] : undefined;
  const placeholder = local("输入一句口播，或粘贴整篇口播稿", "Type a line or paste your full script");
  const swap = local("换一套", "Swap");
  const displayName = (row: Asset) => local(row.nameZh.replace(/\bAI\s*/g, "人工智能"), row.nameEn);

  function reset(next: string | number) {
    setSource(next);
    setChanges({});
    setLoaded(null);
  }

  function edit({ index }: ScriptBeat, change: Change) {
    setLoaded(null);
    setChanges(prev => ({ ...prev, [index]: { ...prev[index], ...change } }));
  }

  function load(mode: "append" | "replace") {
    try {
      const next = { ...board, shots: buildShotsFromAnnotations(beats, board, lang, mode) };
      compileForPreview(next);
      setBoard(next);
    } catch {
      setLoaded(0);
      return;
    }
    setLoaded(count);
    onOpenBasket?.();
  }

  return <section className="lineMatcher" aria-label={local("口播稿配效", "Script Annotator")}>
    <textarea autoFocus rows={3} value={script} placeholder={placeholder} aria-label={placeholder}
      onChange={event => reset(event.target.value)} />
    <div className="lineExamples">
      <span>{tCat("试填示例", lang)}</span>
      {lineExamples.map((example, i) =>
        <button key={example} aria-pressed={source === i} onClick={() => reset(i)}>{tCat(example, lang)}</button>)}
      <button className="tint" aria-pressed={source === lineExamples.length} onClick={() => reset(lineExamples.length)}>
        {local("整篇口播示例（6 句）", "Full script example (6 lines)")}
      </button>
    </div>
    {onStyleChange && <StyleChips styleDna={styleDna} onStyleChange={onStyleChange} />}
    {plan.truncated && <p role="status">{local("已截取前 12 句，建议分段编排",
      "Showing the first 12 lines. Split longer scripts into sections.")}</p>}
    {single && single.mode === "matched" ? <>
      <div className="lineSummary">
        <p aria-live="polite">{single.candidates.reason}</p>
        <ActionFeedback key={script + single.choice + styleDna + lang}>
          <CopyButton label={tCat("一键复制这 3 条标注", lang)} subject={local("标注清单", "Annotations")}
            value={(styleDna ? formatStyleDirective(styleDna, lang) + "\n" : "") +
              selectedAssets(single).map(row =>
                formatScriptAnnotation(row.domain, row.id, local(row.nameZh, row.nameEn), lang)).join("\n")} />
        </ActionFeedback>
        <button onClick={() => edit(single, { choice: single.choice + 1 })}>{swap}</button>
      </div>
      <div className="lineCards">
        {selectedAssets(single).map(row => <div key={row.key} data-match={row.domain}>
          <small>{catalogLabel(row.domain, lang)}</small>
          <div className="row spread cardHead">
            <h3>{displayName(row)}</h3>
            <StyleBadge id={row.styleDna} />
          </div>
          <AssetCardActions asset={row} />
          <div className="row">
            <button onClick={() => locate(row)}>{tCat("查看素材", lang)}</button>
            {row.domain === "effects" && <button className="tint" onClick={() => add(row.effect)}>+ {tr("分镜")}</button>}
          </div>
        </div>)}
      </div>
    </> : plan.beats.length > 0 && <>
      <div className="lineSummary">
        <p aria-live="polite">{local(`共 ${beats.length} 句 · 配效 ${count} 镜 · 留白 ${clean} 句`,
          [quantity(beats.length, "line"), quantity(count, "visual shot"), quantity(clean, "clean beat")].join(" · "))}</p>
        <ActionFeedback key={script + styleDna + lang}>
          <CopyButton label={local("复制带标注口播稿", "Copy Annotated Script")}
            value={formatAnnotatedScript(beats, lang, styleDna)} />
        </ActionFeedback>
        <button className="tint" disabled={!count} onClick={() => load("append")}>
          {board.shots.length ? local(`追加到末尾（${count} 镜）`, `Append to Storyboard (${quantity(count, "shot")})`)
            : local(`装入分镜篮（${count} 镜）`, `Load to Storyboard (${quantity(count, "shot")})`)}
        </button>
        {!!board.shots.length && <button disabled={!count} onClick={() => load("replace")}>
          {local("替换当前分镜", "Replace storyboard")}
        </button>}
      </div>
      {loaded !== null && <p role="status">{loaded
        ? local(`已装入 ${loaded} 镜（可撤销）`, `Loaded ${quantity(loaded, "shot")} (Ctrl+Z to undo)`)
        : local("无法装入，请检查分镜参数和画幅。", "Could not load. Check shot parameters and aspect ratio.")}</p>}
      <ol className="scriptBeats">
        {beats.map(beat => <li key={beat.index} data-mode={beat.mode}>
          <div className="beatHeader">
            <p>{beat.text}</p>
            {beat.mode === "matched" ? <>
              <small>♪ {beatSfx(beat, lang)}</small>
              <button onClick={() => edit(beat, { choice: beat.choice + 1 })}>{swap}</button>
              <button onClick={() => edit(beat, { mode: "clean" })}>{local("改为留白", "Keep clean")}</button>
            </> : <>
              <small>{local("留白 · 保持真人画面", "Clean · Presenter frame")}</small>
              <button disabled={!beat.candidates.effects.length} onClick={() => edit(beat, { mode: "matched" })}>
                {local("＋ 为此句配效", "+ Match effects")}
              </button>
            </>}
            <button aria-label={local("移除", "Remove")} onClick={() => edit(beat, { removed: true })}>×</button>
          </div>
          {beat.mode === "matched" && <div className="beatAssets">
            {selectedAssets(beat).map(row => <button key={row.key} title={tCat("查看素材", lang)}
              onClick={() => locate(row)}><code>{row.ref}</code> {displayName(row)}
              <StyleBadge id={row.styleDna} />
            </button>)}
          </div>}
        </li>)}
      </ol>
      <button disabled={!Object.keys(changes).length} onClick={() => reset(source)}>{local("重置全部", "Reset")}</button>
    </>}
  </section>;
}
