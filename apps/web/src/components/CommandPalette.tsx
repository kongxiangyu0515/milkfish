import { useI18n } from "../lib/i18n";
import { useEffect, useRef, useState } from "react";
import { commandNavigation, searchCommands, type Command, type SearchCommand } from "../lib/commands";
import { COMMAND_KIND_LABELS } from "../lib/catalog-i18n";
import { errorMessage } from "../lib/storyboard";
import { catalogLabel, tCat } from "../lib/messages-catalog";
import { getAssetRef } from "../lib/asset-refs";
import { copyAnnotation } from "../lib/asset-prefs";
import type { Asset } from "../lib/asset-search";
import { Modal } from "./Shared";

export function CommandPalette({ close, run, onAsset }: {
  onAsset?: (asset: Asset) => void;
  close: () => void;
  run: (command: Command, mode: "append" | "replace") => void;
}) {
  const { tr, lang, local } = useI18n();
  const [query, search] = useState("");
  const [index, select] = useState(0);
  const [error, warn] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const results = searchCommands(query);
  const current = results[index];
  useEffect(() => { input.current?.focus(); }, []);
  useEffect(() => {
    list.current?.children[index]?.scrollIntoView({ block: "nearest" });
  }, [index, query]);

  async function choose(command: SearchCommand, mode: "append" | "replace" = "append") {
    try {
      if (command.kind === "asset") {
        if (onAsset) onAsset(command.asset);
        else await copyAnnotation(command.asset, lang);
      } else run(command, mode);
      close();
    } catch (e) {
      warn(errorMessage(e, lang));
      input.current?.focus();
    }
  }

  return (
    <Modal title={tr("快速查找")} close={close}>
      <div className="commands">
        <input
          ref={input}
          role="combobox"
          aria-label={tCat("搜索资产和场景套餐", lang)}
          placeholder={tCat("搜索资产和场景套餐", lang)}
          aria-expanded="true"
          aria-controls="commands"
          aria-activedescendant={current && "command-" + index}
          value={query}
          onChange={(e) => { search(e.target.value); select(0); warn(""); }}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing || e.ctrlKey || e.altKey || e.metaKey) return;
            const action = commandNavigation(e.key, index, results.length);
            if (action === undefined) return;
            e.preventDefault();
            if (action === "close") close();
            else if (action === "choose") {
              if (current && !e.repeat) choose(current, e.shiftKey ? "replace" : "append");
            } else {
              select(action);
              warn("");
            }
          }}
        />
        <div ref={list} role="listbox" id="commands" aria-label={tr("搜索结果")}>
          {results.map((command, i) => (
            <button
              key={command.kind === "asset" ? command.asset.key : command.kind + command.item.id}
              id={"command-" + i}
              role="option"
              tabIndex={-1}
              aria-selected={i === index}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                if (command.kind !== "template") return choose(command);
                select(i);
                warn("");
                input.current?.focus();
              }}
            >
              <small>{command.kind === "asset" ? catalogLabel(command.asset.domain, lang)
                : COMMAND_KIND_LABELS[lang][command.kind]}</small>
              {command.kind !== "template" && <code>{command.kind === "asset" ? command.asset.ref
                : getAssetRef(command.kind === "palette" ? "palettes" : "effects", command.item.id)}</code>}
              <strong>{local(command.item.nameZh, command.item.name)}</strong>
              {command.kind === "palette" && (
                <i style={{ backgroundColor: command.item.tokens.accent }} />
              )}
            </button>
          ))}
        </div>
        {!current && (
          <div className="row spread">
            {tr("没有匹配项")}
            <button onClick={() => { search(""); input.current?.focus(); }}>{tr("清空筛选")}</button>
          </div>
        )}
        {current?.kind === "template" ? (
          <div className="row commandActions">
            <button className="tint" onClick={() => choose(current)}>{tr("追加 ↵")}</button>
            <button onClick={() => choose(current, "replace")}>{tr("替换 ⇧↵")}</button>
          </div>
        ) : current?.kind === "asset" && !onAsset ? <small>{tCat("一键复制写稿标注", lang)} ↵</small>
          : <small>{tr("↑ ↓ 选择 · 回车打开 · Esc 关闭")}</small>}
        {error && <p role="alert">{error}</p>}
      </div>
    </Modal>
  );
}
