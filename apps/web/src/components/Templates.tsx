import { useI18n } from "../lib/i18n";
import React, { useState } from "react";
import { PanelsTopLeft } from "lucide-react";
import { REGISTRY } from "@milkfish/catalog/registry";
import type { StoryboardSpec, StoryboardTemplate } from "@milkfish/schema";
import { applyTemplate, errorMessage } from "../lib/storyboard";
import { filterTemplates, TEMPLATE_VERTICALS, templateVerticalLabel } from "../lib/templates";
import { Modal } from "./Shared";

export function Templates({ board, load }: {
  board: StoryboardSpec;
  load: (next: StoryboardSpec) => void;
}) {
  const { tr, lang, local } = useI18n();
  const [open, show] = useState(false);
  const [error, warn] = useState("");
  const [vertical, setVertical] = useState<StoryboardTemplate["vertical"] | "">("");
  const [query, setQuery] = useState("");
  const matches = open ? filterTemplates(REGISTRY.templates, { vertical, query }) : [];
  function resetFilters() {
    setVertical("");
    setQuery("");
    warn("");
  }
  function choose(template: StoryboardTemplate, mode: "replace" | "append") {
    try {
      load(applyTemplate(template, mode, board));
      show(false);
    } catch (e) {
      warn(local(template.nameZh, template.name) + " · " + errorMessage(e, lang));
    }
  }
  return (
    <>
      <button
        data-testid="open-templates"
        aria-haspopup="dialog"
        onClick={() => { resetFilters(); show(true); }}
      >
        <PanelsTopLeft size={15} /> {tr("场景套餐")}
      </button>
      {open && (
        <Modal title={tr("场景套餐")} close={() => show(false)}>
          <p>{tr("替换会重建分镜篮。追加会保留当前画幅、帧率和配色。")}</p>
          <div className="row templateSearch">
            <input
              type="search"
              aria-label={tr("搜索套餐")}
              placeholder={tr("搜索名称、动效或画幅")}
              value={query}
              onChange={e => { setQuery(e.target.value); warn(""); }}
            />
            <code role="status" aria-live="polite">{matches.length} / {REGISTRY.templates.length} {tr("套餐")}</code>
          </div>
          <div className="row templateFilters" role="group" aria-label={tr("场景分类")}>
            {TEMPLATE_VERTICALS.map(({ value }) => (
              <button key={value} aria-pressed={vertical === value}
                onClick={() => { setVertical(value); warn(""); }}>
                {templateVerticalLabel(value, lang)}
              </button>
            ))}
          </div>
          {!matches.length && (
            <div className="empty">
              <h3>{tr("没有匹配的套餐")}</h3>
              <button data-testid="template-reset" onClick={resetFilters}>{tr("重置筛选")}</button>
            </div>
          )}
          {matches.map((t) => (
            <div key={t.id} className="template">
              <h3>{local(t.nameZh, t.name)}</h3>
              <p>{local(t.descriptionZh, t.description)}</p>
              <div className="row">
                <code>
                  {local(
                    `${t.shots.length} 镜 · ${t.recommendedAspectRatio}`,
                    `${t.shots.length} shots · ${t.recommendedAspectRatio}`,
                  )}
                </code>
                <button data-testid="template-replace" onClick={() => choose(t, "replace")}>{tr("替换")}</button>
                <button data-testid="template-append" className="tint" onClick={() => choose(t, "append")}>{tr("追加")}</button>
              </div>
            </div>
          ))}
          {error && <p role="alert" className="templateError">{error}</p>}
        </Modal>
      )}
    </>
  );
}
