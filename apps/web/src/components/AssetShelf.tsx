import { appendKit, blankPresenter } from "../lib/starter-kits";
import { englishCaption } from "../lib/preview-samples";
import { useI18n } from "../lib/i18n";
import { sfxShortLabel } from "../lib/sfx-labels";
import React, { useState } from "react";
import { OverlayArt } from "@milkfish/catalog";
import { REGISTRY } from "@milkfish/catalog/registry";
import type { AssetDomain, PaletteSpec, StoryboardSpec } from "@milkfish/schema";
import { assetDescription, assetName } from "../lib/catalog-i18n";

import { galleryResults, type Asset } from "../lib/asset-search";
import { INTENT_LABELS, PAGE_SIZE, STYLE_TREE } from "../lib/asset-taxonomy";
import { catalogLabel, tCat } from "../lib/messages-catalog";
import { AssetCardActions } from "./AssetCardActions";

export interface ShelfContext {
  scriptEditor: ReturnType<typeof import("../lib/useWorkbench").useWorkbench>["scriptEditor"];
  board: StoryboardSpec;
  setBoard: (next: StoryboardSpec) => void;
  palette: PaletteSpec;
}

export function StyleTree({ domain, rows, selected, choose }: {
  domain: AssetDomain;
  rows: Asset[];
  selected: string;
  choose: (style: string) => void;
}) {
  const { lang } = useI18n();
  const counts = new Map<string, number>();
  for (const row of rows) counts.set(row.style, (counts.get(row.style) ?? 0) + 1);
  return <nav className="assetGroups catalogTree" aria-label={tCat("风格分类", lang)}>
    <button aria-pressed={!selected} onClick={() => choose("")}>{tCat("全部", lang)} <code>{rows.length}</code></button>
    {Object.entries(STYLE_TREE[domain]).map(([family, ids]) =>
      <details key={family} open>
        <summary>{tCat(family, lang)}</summary>
        {ids.map(id => <button key={id} data-style={id} aria-pressed={selected === id}
          onClick={() => choose(id === selected ? "" : id)}>
          {catalogLabel(id, lang)} <code>{counts.get(id) ?? 0}</code>
        </button>)}
      </details>)}
  </nav>;
}

export function AssetShelf({ domain, category, query, ...context }: ShelfContext & {
  domain: Exclude<AssetDomain, "effects">;
  category: string;
  query: string;
}) {
  const [choice, setChoice] = useState<{ domain: AssetDomain; category: string; style: string }>();
  const style = choice?.domain === domain && choice.category === category ? choice.style : category;
  const rows = galleryResults(query).filter(row => row.domain === domain);
  const results = rows.filter(({ style: id, item }) => !style || style === id ||
    ("mode" in item ? item.mode : "group" in item && item.group) === style);
  return <div className="catalogLayout">
    <StyleTree {...{ domain, rows }} selected={style} choose={value => setChoice({ domain, category, style: value })} />
    <CatalogPage pageKey={JSON.stringify([domain, style, query])} {...context} domain={domain} results={results} />
  </div>;
}

export function CatalogPage({ results, pageKey, domain, renderEffect, board, setBoard, palette, scriptEditor, clear }: ShelfContext & {
  domain?: AssetDomain;
  pageKey: string;
  results: Asset[];
  renderEffect?: (row: Extract<Asset, { domain: "effects" }>) => React.ReactNode;
  clear?: () => void;
}) {
  // Changing a filter resets pagination but preserves the selected shot and draft overlay.
  const [page, setPage] = useState({ pageKey, limit: PAGE_SIZE });
  const limit = page.pageKey === pageKey ? page.limit : PAGE_SIZE;
  if (page.pageKey !== pageKey) setPage({ pageKey, limit });
  const setLimit = (next: number) => setPage({ pageKey, limit: next });
  const visible = results.slice(0, limit);
  const remaining = results.length - visible.length;
  const show = (id: AssetDomain) => domain === id || (!domain && visible.some(row => row.domain === id));
  const { tr, lang, local } = useI18n();
  const { script, changeScript, applyRecipe, status, report } = scriptEditor;
  const [selected, select] = useState("");
  const [label, edit] = useState("");
  const shot = board.shots.find(s => s.shotId === selected) ?? board.shots[0];
  function bind(item: Extract<Asset, { domain: "typography" | "stickers" }>["item"]) {
    const { id } = item;
    const kind = "fontRole" in item ? "typographyId" : "stickerId";
    const target = shot ?? blankPresenter(board);
    let sfxHint = shot?.sfxHint;
    const overlay = { ...shot?.overlay };
    if (overlay[kind] === id && !(kind === "typographyId" && label.trim() && label.trim() !== overlay.text)) {
      delete overlay[kind];
      if (kind === "typographyId") delete overlay.text;
    } else {
      overlay[kind] = id;
      sfxHint ??= item.sfxHint;
      if ("fontRole" in item) {
        overlay.text = label.trim() || (lang === "en" ? englishCaption(item) : undefined);
      }
    }
    setBoard({ ...board, shots: (shot ? board.shots : [target]).map(s => s !== target ? s : {
      ...s, sfxHint, overlay: overlay.typographyId || overlay.stickerId ? overlay : undefined,
    }) });
  }
  return <div className="catalogResults">
    {show("recipes") && <div className="scriptEntry">
      <label htmlFor="timed-script">{tr("逐句批注 · 起止毫秒、意图、文稿，双斜线后填显示内容")}</label>
      <textarea id="timed-script" rows={7} value={script} onChange={e => { changeScript(e.target.value); report(""); }} />
      <small>{tr("默认是虚构的保险口播示例。选择下方模板编排，替换后可撤销。")}</small>
      {status && <p role="status">{status}</p>}
    </div>}
    {(show("typography") || show("stickers")) && <div className="row assetTarget">
      {shot ? <>
        <select aria-label={tr("应用到分镜")} value={shot.shotId} onChange={e => select(e.target.value)}>
          {board.shots.map((s, i) => {
            const spec = REGISTRY.effects.find(e => e.spec.id === s.effectId)?.spec;
            const effectTitle = spec ? local(spec.nameZh, spec.name) : s.effectId;
            return (
              <option key={s.shotId} value={s.shotId}>
                {local(`第 ${i + 1} 镜 · ${effectTitle}`, `Shot ${i + 1} · ${effectTitle}`)}
              </option>
            );
          })}
        </select>
        {show("typography") && <input aria-label={tr("花字内容")} maxLength={18} value={label}
          onChange={e => edit(e.target.value)} placeholder={tr("输入短句，留空使用样文")} />}
        <small>{tr("在分镜连播中查看叠加效果")}</small>
      </> : <>
        <button onClick={() => setBoard(appendKit(board, lang))}>
          {local("载入财经/知识示例快速体验", "Try a finance storyboard")}
        </button>
        {visible.some(row => row.domain === "typography" || row.domain === "stickers") &&
          <button className="tint" onClick={() => {
            const first = visible.find(row => row.domain === "typography" || row.domain === "stickers")!;
            bind(first.item);
          }}>{local("新建空白口播镜并绑定", "Bind to a new presenter shot")}</button>}
      </>}
    </div>}
    {!results.length && <div className="empty">{tr("没有匹配项")}
      {clear && <button onClick={clear}>{tr("清空筛选")}</button>}
    </div>}
    <div className="gallery">
      {visible.map(row => {
        if (row.domain === "effects") return renderEffect?.(row);
        const { item, domain } = row;
        const kind = "fontRole" in item ? "typographyId" : "stickerId";
        const active = shot?.overlay?.[kind] === item.id;
        return <article key={row.key} data-asset-id={item.id} className="info">
          <h3>{assetName(item, lang, domain)}</h3>
          <span className="catalogDescription">{assetDescription(item, lang, domain)}</span>
          <AssetCardActions asset={row} timing={"sfxHint" in item ? "♪ " + sfxShortLabel(item.sfxHint, lang) : undefined} />
          {"mode" in item ? <>
            <div className="row">{Object.entries(item.tokens).slice(0, 10).map(([name, color]) =>
              <span key={name} title={name} className="assetColor" style={{ background: color }} />)}</div>
            <button aria-pressed={palette.id === item.id} onClick={() => setBoard({ ...board, paletteId: item.id })}>
              {palette.id === item.id ? tr("当前色板") : tr("应用色板")}
            </button>
          </> : "rules" in item ? <>
            <button onClick={() => applyRecipe(item.id)}>{tr("编排并替换分镜")}</button>
            {item.rules.map(rule => {
              const spec = REGISTRY.effects.find(e => e.spec.id === rule.binding.effectId)?.spec;
              return (
                <span className="catalogRule" key={rule.intent}>
                  {INTENT_LABELS[rule.intent][lang]} → {spec ? local(spec.nameZh, spec.name) : rule.binding.effectId}
                </span>
              );
            })}
          </> : <>
            <div className="assetArt"><OverlayArt sample palette={palette} locale={lang}
              sampleOverride={lang === "en" && "fontRole" in item ? englishCaption(item) : undefined}
              ariaLabel={"vector" in item ? assetName(item, lang, "stickers") : undefined}
              overlay={"fontRole" in item ? { typography: item, text: label.trim() || undefined } : { sticker: item }} /></div>
            <button aria-pressed={active} onClick={() => bind(item)}>
              {!shot ? local("新建口播镜并应用", "Apply to new shot") : !active ? tr("应用到分镜") : kind === "typographyId" && label.trim() && label.trim() !== shot?.overlay?.text
                ? tr("更新短句") : tr("移除样式")}
            </button>
          </>}
        </article>;
      })}
    </div>
    {results.length > 0 && <div className="catalogPager">
      <span role="status">{tCat("已显示", lang)} {visible.length} / {results.length}</span>
      {remaining > 0 && <>
        <button onClick={() => setLimit(limit + PAGE_SIZE)}>
          {tCat("加载更多", lang)} (+{Math.min(remaining, PAGE_SIZE)})
        </button>
        {results.length <= 60 && <button onClick={() => setLimit(results.length)}>
          {tCat("显示本类全部", lang)}
        </button>}
      </>}
    </div>}
  </div>;
}
