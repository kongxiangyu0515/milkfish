"use client";
import { appendKit } from "../lib/starter-kits";
import { useI18n } from "../lib/i18n";
import { canUndo, canRedo } from "../lib/history";
import type { ExternalBoard } from "../../../../scripts/render/v7-ae-engine/gallery-contract";
import React, { useEffect, useState, useRef } from "react";
import {
  Fish,
  Cable,
  Sparkles,
  LayoutGrid,
} from "lucide-react";
import { REGISTRY as r } from "@milkfish/catalog/registry";
import { AspectRatioSchema, type AssetDomain, type TargetToolId } from "@milkfish/schema";
import { EDITOR_LABELS } from "../lib/catalog-i18n";
import { getAssetRef } from "../lib/asset-refs";
import { AssetExplorer } from "./AssetExplorer";
import CompanionBanner from "./CompanionBanner";
import WorkflowRibbon from "./WorkflowRibbon";
import { Connect } from "./Shared";
import EffectInspector from "./EffectInspector";
import StoryboardBasket from "./StoryboardBasket";
import { ExternalAepGallery, withExternalShot } from "./ExternalAepGallery";
import { useWorkbench } from "../lib/useWorkbench";
import { CommandPalette } from "./CommandPalette";

import {
  applyTemplate, setShotPalette,
} from "../lib/storyboard";
import { Templates } from "./Templates";
import PaletteBar from "./PaletteBar";
import Wizard from "./Wizard";
import { AeStudio } from "./AeStudio";
import { MasterPicker, StudioProvider } from "./StudioMasters";
import {
  durationLimit,
} from "../lib/studio";

export type WorkbenchMode = "wizard" | "library";

export default function Workbench({
  initialMode = "library",
}: {
  initialMode?: WorkbenchMode;
} = {}) {
  const { tr, lang, setLang, local } = useI18n();
  const { history, board, announcement, setBoard, navigate, domain, setDomain, query, search,
    playing, play, connect, show, entry, inspect, error, warn, editing, setEditing, ripple, setRipple,
    timingLocked, current, commands, showCommands, loadTemplate, close, basketPanel, setBasketPanel,
    expanded, expand, palette, add, scriptEditor, rotation, selectMaster } = useWorkbench();
  const [mode, setMode] = useState<WorkbenchMode>(initialMode);
  const [external, setExternal] = useState(false);
  const [catalogVersion, resetCatalog] = useState(0);
  const [mobileTools, toggleTools] = useState(false);
  const [offerExample, setOfferExample] = useState(false);
  const advanced = useRef<HTMLDetailsElement>(null);
  function focusTarget(selector: string) {
    requestAnimationFrame(() => {
      const target = document.querySelector<HTMLElement>(selector);
      target?.scrollIntoView({ block: "center" });
      target?.focus({ preventScroll: true });
    });
  }
  function openCatalog(next: AssetDomain, ref = "") {
    setMode("library");
    setDomain(next);
    search(ref);
    // Reset local scene, style and collection filters even within the same domain.
    resetCatalog(value => value + 1);
    expand(false);
    focusTarget(ref ? ".gallery article button" : "#timed-script");
  }
  function openDeck(exportDraft = false) {
    setMode("library");
    expand(true);
    const emptyExport = exportDraft && !board.shots.length && !(board as ExternalBoard).externalAep?.length;
    setOfferExample(emptyExport);
    focusTarget(emptyExport ? "#load-export-example" : exportDraft ? "#export-jianying" : "[data-testid=board-title-input]");
  }
  useEffect(() => {
    function dismiss(event: Event) {
      const menu = advanced.current;
      if (!menu?.open) return;
      if (event instanceof KeyboardEvent) {
        if (event.key !== "Escape" || menu.querySelector("dialog[open]")) return;
        menu.querySelector("summary")?.focus();
      } else if (menu.contains(event.target as Node)) return;
      menu.open = false;
    }
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("keydown", dismiss);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("keydown", dismiss);
    };
  }, []);
  const narration = useRef("");
  useEffect(() => {
    const param = new URLSearchParams(location.search).get("mode");
    if (param === "wizard" || param === "library") {
      setMode(param);
    }
  }, []);
  useEffect(() => {
    if (typeof document === "undefined") return;
    document.title =
      mode === "wizard"
        ? local("一键出片向导 · Milkfish", "Quick Studio · Milkfish")
        : local("Milkfish · 可视化动效分镜工作台", "Milkfish · Motion Preset Workbench");
  }, [lang, local, mode]);
  const reopenShot = (index: number) => {
    setEditing(index);
    inspect(
      r.effects.find((e) => e.spec.id === board.shots[index]!.effectId),
    );
  };
  return (
    <StudioProvider board={board} rotation={rotation} selectMaster={selectMaster}>
      <header className="row spread">
        <div className="row brandCluster">
          <span className="brand">
            <Fish size={28} />
            Milkfish
          </span>
          <div className="modeSwitch" role="tablist" aria-label={tr("工作模式切换")}>
            <button
              type="button"
              role="tab"
              aria-selected={mode === "wizard"}
              data-testid="mode-switch-wizard"
              className={mode === "wizard" ? "active" : ""}
              onClick={() => setMode("wizard")}
            >
              <Sparkles size={14} />
              {tr("出片向导（实验）")}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === "library"}
              data-testid="mode-switch-library"
              className={mode === "library" ? "active" : ""}
              onClick={() => setMode("library")}
            >
              <LayoutGrid size={14} />
              {tr("动效分镜库")}
            </button>
          </div>
        </div>
        <div className="toolbar row" data-tools-open={mobileTools}>
          <button className="mobileTools" aria-expanded={mobileTools} onClick={() => toggleTools(!mobileTools)}>
            {local("工具", "Tools")} {mobileTools ? "▴" : "▾"}
          </button>
          {mode === "library" && (
            <>
              <PaletteBar
                palette={palette}
                change={(paletteId) => setBoard({ ...board, paletteId })}
              />{" "}
              <div className="segments">
                {AspectRatioSchema.options.map((aspectRatio) => (
                  <button
                    key={aspectRatio}
                    aria-pressed={board.aspectRatio === aspectRatio}
                    onClick={() => setBoard({ ...board, aspectRatio })}
                  >
                    {aspectRatio}
                  </button>
                ))}
              </div>
            </>
          )}
          <details className="advancedTools" ref={advanced}>
            <summary>{tr("高级工具")}</summary>
            <div className="advancedPanel">
              {mode === "library" && <label>{tr("目标编辑器")}
                <select
                  aria-label={tr("目标编辑器")}
                  value={board.targetTool ?? ""}
                  onChange={(e) =>
                    setBoard({
                      ...board,
                      targetTool: (e.target.value as TargetToolId) || undefined,
                    })
                  }
                >
                  <option value="">{tr("通用")}</option>
                  {Object.entries(EDITOR_LABELS[lang]).map(([id, label]) => (
                    <option key={id} value={id}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>}
              <AeStudio lang={lang} currentScript={() => mode === "wizard" ? narration.current :
                board.shots.map(shot => shot.notes).filter(Boolean).join("\n")} />
              {mode === "library" && <button aria-pressed={external} onClick={() => {
                setExternal(!external);
                if (advanced.current) advanced.current.open = false;
                if (!external) focusTarget("#externalToggle");
              }}>{tr("外部商业模板库")}</button>}
            </div>
          </details>
          <div className="langSwitch" role="group" aria-label={tr("语言切换")} data-testid="lang-switch">
            <button
              type="button"
              data-testid="lang-zh"
              aria-pressed={lang === "zh"}
              onClick={() => setLang("zh")}
            >
              {local("中文", "ZH")}
            </button>
            <button
              type="button"
              data-testid="lang-en"
              aria-pressed={lang === "en"}
              onClick={() => setLang("en")}
            >
              EN
            </button>
          </div>
          <button
            className={mode === "wizard" ? "wizSubtleMcpBtn" : "primary"}
            onClick={() => show(true)}
          >
            <Cable size={15} />
            {mode === "wizard" ? tr("AI / MCP 接入") : tr("连接 AI / MCP")}
          </button>
        </div>
      </header>
      <div className="toolExtras" data-tools-open={mobileTools}>
        <CompanionBanner />
        {mode === "library" && <details className="masterDrawer">
          <summary>{tr("商业母版")}</summary>
          <MasterPicker />
        </details>}
      </div>
      {mode === "wizard" ? (
        <Wizard
          narration={narration}
          board={board}
          setBoard={setBoard}
          onUndo={canUndo(history) ? () => navigate("undo") : undefined}
          onRedo={canRedo(history) ? () => navigate("redo") : undefined}
          onOpenInspector={reopenShot}
          onSwitchToLibrary={() => setMode("library")}
        />
      ) : (
        <>
          <WorkflowRibbon
            onFocusSearch={() => { expand(false); focusTarget(".catalogTools input"); }}
            onOpenDeck={() => openDeck()}
            onPreviewFirst={() => {
              const id = document.querySelector(".gallery .preview")?.closest("article")?.dataset.assetId;
              inspect(entry ?? r.effects.find(e => e.spec.id === id) ?? r.effects[0]);
            }}
            onOpenMcp={() => show(true)}
          />
          {error && (
            <button role="alert" onClick={() => warn("")}>
              {error} ×
            </button>
          )}
          {timingLocked && (
            <p role="alert">
              {tr("分镜时间重叠或未按时间排序，已保留原始时间。波纹、调时、排序、复制分镜和单镜配色已停用，仍可复制、分享和导出 JSON。")}
            </p>
          )}
          <main>
            <section aria-label={tr("动效库")}>
              {external && <>
                <button id="externalToggle" onClick={() => setExternal(false)}>{tr("收起外部模板")}</button>
                <ExternalAepGallery add={shot => {
                  setBoard(previous => withExternalShot(previous, shot));
                  expand(true);
                }} />
              </>}
              <AssetExplorer key={catalogVersion}
                onOpenBasket={() => expand(true)}
                onPreviewSequence={() => setBasketPanel("sequence")}
                {...{ board, setBoard, palette, scriptEditor, add, inspect, domain, setDomain,
                  query, search, entry, play, showCommands }}
                playing={playing && !connect && !basketPanel && !commands}
                tools={<Templates board={board} load={loadTemplate} />}
              />
            </section>
            <StoryboardBasket
              panel={basketPanel}
              onLoadExample={offerExample ? () => {
                setBoard(appendKit(board, lang));
                setOfferExample(false);
                focusTarget("#export-jianying");
              } : undefined}
              show={setBasketPanel}
              board={board}
              setBoard={setBoard}
              onUndo={canUndo(history) ? () => navigate("undo") : undefined}
              onRedo={canRedo(history) ? () => navigate("redo") : undefined}
              announcement={
                announcement &&
                local(
                  `${announcement} · 剩余可撤销 ${history.past.length} 步`,
                  `${announcement} · ${history.past.length} undo steps left`,
                )
              }
              expanded={expanded}
              expand={expand}
              timingLocked={timingLocked}
              ripple={!timingLocked && ripple}
              setRipple={setRipple}
              reopen={reopenShot}
            />
          </main>
        </>
      )}
      {commands && (
        <CommandPalette
          close={() => showCommands(false)}
          onAsset={asset => openCatalog(asset.domain, asset.ref)}
          run={(command, mode) => {
            if (command.kind === "effect") inspect(command.effect);
            else if (command.kind === "palette") {
              setBoard({ ...board, paletteId: command.item.id });
              openCatalog("palettes", getAssetRef("palettes", command.item.id));
            }
            else loadTemplate(applyTemplate(command.item, mode, board));
          }}
        />
      )}
      {connect && <Connect close={() => show(false)}
        onOpenRecipes={() => openCatalog("recipes")} onOpenExport={() => openDeck(true)} />}
      {entry && (
        <EffectInspector
          entry={entry}
          palette={
            r.palettes.find((p) => p.id === current?.paletteOverrideId) ??
            palette
          }
          changePalette={(id) => {
            if (editing !== undefined)
              setBoard(setShotPalette(board, editing, id));
            else setBoard({ ...board, paletteId: id });
          }}
          shot={current}
          timingLocked={!!current && timingLocked}
          limit={
            editing === undefined || timingLocked
              ? entry.spec.timing.maxDurationMs
              : durationLimit(
                  board.shots,
                  editing,
                  entry.spec.timing.maxDurationMs,
                  ripple,
                )
          }
          board={board}
          close={close}
          add={(duration, params) => add(entry, duration, params)}
        />
      )}
    </StudioProvider>
  );
}
