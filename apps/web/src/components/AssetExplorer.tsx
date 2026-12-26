"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { getEffectModule } from "@milkfish/catalog";
import { AssetDomainSchema, type AssetDomain, type EffectRegistryEntry, type PaletteSpec,
  type StoryboardSpec } from "@milkfish/schema";
import { ScriptAnnotator } from "./ScriptAnnotator";
import { ASSETS, ASSET_BY_KEY, galleryResults } from "../lib/asset-search";
import { englishSample } from "../lib/preview-samples";
import { useAssetPrefs } from "../lib/asset-prefs";
import { SCENES, type Scene } from "../lib/asset-taxonomy";
import { STRETCH_MODE_LABELS } from "../lib/catalog-i18n";
import { useI18n } from "../lib/i18n";
import { catalogLabel, tCat } from "../lib/messages-catalog";
import { appendKit, starterKits } from "../lib/starter-kits";
import { formatScriptAnnotation } from "../lib/asset-refs";
import { ActionFeedback, CopyButton } from "./Shared";
import { AssetCardActions } from "./AssetCardActions";
import { CatalogPage, StyleTree, type ShelfContext } from "./AssetShelf";
import "../app/catalog-explorer.css";

export interface AssetExplorerProps extends ShelfContext {
  domain?: AssetDomain;
  setDomain?: (domain: AssetDomain) => void;
  query?: string;
  search?: (value: string) => void;
  entry?: EffectRegistryEntry;
  inspect: (entry: EffectRegistryEntry) => void;
  add: (entry: EffectRegistryEntry) => void;
  playing?: boolean;
  play?: (value: boolean) => void;
  showCommands?: (value: boolean) => void;
  tools?: React.ReactNode;
  onPreviewSequence?: () => void;
  onOpenBasket?: () => void;
}

type View = "library" | "favorites" | "recent";
const domains = AssetDomainSchema.options;
const counts = new Map(domains.map(id => [id, ASSETS.filter(row => row.domain === id).length]));

export function AssetExplorer(props: AssetExplorerProps) {
  const { tr, lang, local } = useI18n();
  const { board, entry, palette, playing, play, showCommands, tools } = props;
  const [ownDomain, selectDomain] = useState<AssetDomain>("effects");
  const [ownQuery, setQuery] = useState("");
  const domain = props.domain ?? ownDomain;
  const query = props.query ?? ownQuery;
  const [view, setView] = useState<View>("library");
  const [scene, setScene] = useState<Scene>("featured");
  const [style, setStyle] = useState("");
  const [stylesOpen, toggleStyles] = useState(false);
  const [matchOpen, toggleMatch] = useState(false);
  const { favorites, recent } = useAssetPrefs();
  const searching = !!query.trim();
  const aggregate = view !== "library" || searching;
  const matches = useMemo(() => galleryResults(query), [query]);
  const rows = matches.filter(row => {
    if (!aggregate && row.domain !== domain) return false;
    if (row.domain !== "effects") return true;
    return row.item.supportedAspectRatios.includes(board.aspectRatio) &&
      (!board.targetTool || !!row.effect.adapters[board.targetTool]);
  });
  const keys = view === "favorites" ? favorites : recent.map(copy => copy.key);
  const annotations = view === "library" ? "" : keys.flatMap(key => {
    const row = ASSET_BY_KEY.get(key);
    return row ? [formatScriptAnnotation(row.domain, row.id, local(row.nameZh, row.nameEn), lang)] : [];
  }).join("\n");
  const available = new Set(rows.map(row => row.key));
  const filtered = view === "library" ? rows.filter(row => row.scenes.includes(scene))
    : keys.flatMap(key => available.has(key) ? [ASSET_BY_KEY.get(key)!] : []);
  const results = aggregate || !style ? filtered : filtered.filter(row => row.style === style);

  function search(value: string) {
    setQuery(value);
    props.search?.(value);
    setScene("featured");
    setStyle("");
  }
  function switchView(next: View) {
    setView(next === view ? "library" : next);
    search("");
  }
  function changeDomain(id: AssetDomain) {
    selectDomain(id);
    props.setDomain?.(id);
    switchView("library");
  }

  return <div className="catalogExplorer">
    <div className="filters catalogFilters">
      <nav className="catalogStrip" aria-label={tr("资产类型")}>
        {domains.map(id => <button key={id} data-domain={id} aria-pressed={!aggregate && domain === id}
          onClick={() => changeDomain(id)}>{catalogLabel(id, lang)} <code>{counts.get(id)}</code></button>)}
        <button aria-pressed={view === "favorites"} onClick={() => switchView("favorites")}>
          ★ {tCat("我的收藏", lang)} <code>{favorites.length}</code>
        </button>
        <button aria-pressed={view === "recent"} onClick={() => switchView("recent")}>
          ◷ {tCat("最近复制", lang)} <code>{recent.length}</code>
        </button>
      </nav>
      <div className="catalogTools">
        <input type="search" value={query} onChange={e => search(e.target.value)}
          placeholder={tCat("搜索全库、标签或编号", lang)} aria-label={tCat("搜索全库、标签或编号", lang)} />
        <button className="matchToggle" aria-expanded={matchOpen} onClick={() => toggleMatch(!matchOpen)}>
          {local("口播稿配效", "Script Annotator")}
        </button>
        {tools}
        {showCommands && <button data-testid="open-command-palette" aria-haspopup="dialog"
          aria-keyshortcuts="Control+k Meta+k /" onClick={() => showCommands(true)}>
          {tr("快速查找")} <kbd>/</kbd>
        </button>}
        {play && (aggregate || domain === "effects") && <button onClick={() => play(!playing)}>
          {playing ? tr("全部暂停") : tr("全部播放")}
        </button>}
      </div>
    </div>
    <ScriptAnnotator open={matchOpen} board={board} setBoard={props.setBoard} add={props.add}
      onOpenBasket={props.onOpenBasket} locate={row => {
        changeDomain(row.domain);
        search(row.ref);
        toggleMatch(false);
        requestAnimationFrame(() => document.querySelector<HTMLElement>(".catalogResults article button")?.focus());
      }} />
    {view === "library" && <div className="sceneRow">
      {!aggregate && <button className="styleToggle" aria-expanded={stylesOpen} onClick={() => toggleStyles(!stylesOpen)}>
        {style ? catalogLabel(style, lang) : tCat("筛选风格", lang)} {stylesOpen ? "▴" : "▾"}
      </button>}
      <nav className="catalogStrip catalogScenes" aria-label={tCat("创作场景", lang)}>
        {SCENES.map(id => <button key={id} data-scene={id} aria-pressed={scene === id}
          onClick={() => { setScene(scene === id ? "featured" : id); setStyle(""); }}>
          {catalogLabel(id, lang)} <code>{rows.filter(row => row.scenes.includes(id)).length}</code>
        </button>)}
      </nav>
    </div>}
    {annotations && <div className="catalogBatch">
      <ActionFeedback key={view}>
        <CopyButton label={local("一键复制全部标注清单", "Copy all annotations")} value={annotations}
          subject={local("标注清单", "Annotations")} />
      </ActionFeedback>
    </div>}
    {!aggregate && domain === "effects" && scene === "featured" && !style &&
      <div className="catalogStrip starterKits">
        {starterKits.map(kit => <button key={kit.id} onClick={() => {
          props.setBoard(appendKit(board, lang, kit));
          props.onPreviewSequence?.();
        }}>{kit[lang]}</button>)}
      </div>}
    <div className={aggregate ? "catalogAggregate" : "catalogLayout"} data-styles-open={stylesOpen}>
      {!aggregate && <StyleTree domain={domain} rows={filtered} selected={style} choose={id => { setStyle(id); toggleStyles(false); }} />}
      <CatalogPage pageKey={JSON.stringify([view, domain, query, scene, style, board.aspectRatio, board.targetTool])}
        {...props} domain={aggregate ? undefined : domain} results={results}
        clear={() => {
          switchView("library");
          if (!aggregate && domain === "effects" && board.targetTool) props.setBoard({ ...board, targetTool: undefined });
        }}
        renderEffect={row => <EffectCard key={row.key} entry={row.effect}
          count={board.shots.filter(shot => shot.effectId === row.id).length}
          palette={palette} aspectRatio={board.aspectRatio} playing={!!playing && !entry}
          selected={entry?.spec.id === row.id} inspect={() => props.inspect(row.effect)}
          add={() => props.add(row.effect)} />}
      />
    </div>
  </div>;
}

function EffectCard({
  entry: { spec: s },
  palette,
  aspectRatio,
  playing,
  selected,
  count,
  inspect,
  add,
}: {
  entry: EffectRegistryEntry;
  palette: PaletteSpec;
  aspectRatio: StoryboardSpec["aspectRatio"];
  playing: boolean;
  selected: boolean;
  count: number;
  inspect: () => void;
  add: () => void;
}) {
  const { tr, lang, local } = useI18n();
  const [hover, setHover] = useState(false);
  const durationMs = s.timing.defaultDurationMs;
  const [time, setTime] = useState(0);
  const active = playing || hover;
  const [added, flash] = useState(false);
  const timer = useRef<number>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  useEffect(() => {
    if (!active) return;
    let frame = 0;
    const start = performance.now();
    function draw(now: number) {
      const elapsed = Math.max(0, now - start);
      if (!playing && elapsed >= durationMs) {
        setHover(false);
        return;
      }
      setTime(elapsed % durationMs);
      frame = requestAnimationFrame(draw);
    }
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [active, durationMs, playing]);
  const { Preview } = getEffectModule(s.id)!;
  const sample = useMemo(() => lang === "en" ? englishSample(s.defaultParams) : s.defaultParams,
    [lang, s.defaultParams]);
  return (
    <article data-asset-id={s.id} data-selected={selected}>
      <button
        onPointerEnter={(e) => {
          if (
            e.pointerType === "mouse" &&
            !matchMedia("(prefers-reduced-motion: reduce)").matches
          )
            setHover(true);
        }}
        onPointerLeave={() => setHover(false)}
        className="preview"
        style={{ aspectRatio: aspectRatio.replace(":", "/") }}
        aria-label={local(s.nameZh, s.name)}
        onClick={inspect}
      >
        <Preview
          timeMs={active ? time : durationMs * 0.45}
          durationMs={durationMs}
          palette={palette}
          aspectRatio={aspectRatio}
          locale={lang}
          params={sample}
          timing={s.timing}
        />
        <span className="hoverHint" aria-hidden>▶ {local("悬停预览", "Hover")}</span>
        {count > 0 && (
          <span className="badge">
            {tr("已在分镜")} <code>×{count}</code>
          </span>
        )}
      </button>
      <div className="info">
        <div className="row spread cardHead">
          <h3 title={local(s.nameZh, s.name)}>{local(s.nameZh, s.name)}</h3>
        </div>
        <AssetCardActions asset={ASSET_BY_KEY.get("effects:" + s.id)!}
          timing={durationMs + " ms · " + STRETCH_MODE_LABELS[lang][s.timing.stretchMode]} />
        <div className="row actions">
          <button onClick={inspect}>
            {tr("调参")}
          </button>
          <button
            aria-live="polite"
            className={added ? "confirmed" : "tint"}
            onClick={() => {
              add();
              flash(true);
              window.clearTimeout(timer.current);
              timer.current = window.setTimeout(() => flash(false), 1200);
            }}
          >
            {added ? (
              <>
                {tr("已加入")} ✓
              </>
            ) : (
              <>
                + {tr("分镜")}
              </>
            )}
          </button>
        </div>
      </div>
    </article>
  );
}
