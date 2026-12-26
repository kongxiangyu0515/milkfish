import { useI18n } from "../lib/i18n";
import React, { useState, useEffect, useRef } from "react";
import {
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Shuffle,
  Check,
} from "lucide-react";
import { REGISTRY } from "@milkfish/catalog/registry";
import type { PaletteSpec } from "@milkfish/schema";
import { PALETTE_MODE_LABELS } from "../lib/catalog-i18n";
import { galleryResults } from "../lib/asset-search";
import { tCat } from "../lib/messages-catalog";
import { filterPalettes, type PaletteMode } from "../lib/studio";

const modes = ["wireframe", "light", "dark"] as const;
const { palettes } = REGISTRY;
function Swatch({ tokens: t }: PaletteSpec) {
  return (
    <span className="dots" aria-hidden>
      {[t.bg, t.inkPrimary, t.accent, t.accentAlt].map((background, i) => (
        <i key={i} style={{ background }} />
      ))}
    </span>
  );
}
export default function PaletteBar({
  palette,
  change,
}: {
  palette: PaletteSpec;
  change: (id: string) => void;
}) {
  const { tr, lang, nameOf } = useI18n();
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState<PaletteMode>("all");
  const [query, search] = useState("");
  const matches = query.trim() ? galleryResults(query).flatMap(row =>
    row.domain === "palettes" ? [row.item] : []) : palettes;
  const visible = filterPalettes(matches, filter);
  const bar = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    function dismiss(e: Event) {
      if (!bar.current?.contains(e.target as Node)) setOpen(false);
    }
    function escape(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        setOpen(false);
        trigger.current?.focus();
      }
    }
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("focusin", dismiss);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("focusin", dismiss);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);
  function cycle(step: number) {
    const index = palettes.findIndex((p) => p.id === palette.id);
    change(palettes[(index + step + palettes.length) % palettes.length]!.id);
    setOpen(false);
  }
  return (
    <div className="palette row" ref={bar}>
      <button title={tr("上一配色")} aria-label={tr("上一配色")} onClick={() => cycle(-1)}>
        <ChevronLeft />
      </button>
      <button
        ref={trigger}
        className="current"
        aria-expanded={open}
        title={nameOf(palette)}
        onClick={() => setOpen(!open)}
      >
        <Swatch {...palette} />
        <span>{nameOf(palette)}</span>
        <ChevronDown />
      </button>
      {open && (
        <div className="paletteMenu">
          <input type="search" autoFocus value={query} onChange={event => search(event.target.value)}
            placeholder={tCat("搜索色板", lang)} aria-label={tCat("搜索色板", lang)} />
          <div className="segments paletteModes" role="group" aria-label={tr("配色模式")}>
            {(["all", ...modes] as const).map((mode) => (
              <button
                key={mode}
                aria-pressed={filter === mode}
                onClick={() => setFilter(mode)}
              >
                {PALETTE_MODE_LABELS[lang][mode]} <code>{filterPalettes(matches, mode).length}</code>
              </button>
            ))}
          </div>
          {!visible.length && <small>{tr("没有匹配项")}</small>}
          {modes.map((mode) => {
            const group = filterPalettes(visible, mode);
            return (
              group.length > 0 && (
                <section key={mode}>
                  <strong>{PALETTE_MODE_LABELS[lang][mode]}</strong>
                  {group.map((p) => (
                    <button
                      key={p.id}
                      aria-pressed={palette.id === p.id}
                      onClick={() => {
                        change(p.id);
                        setOpen(false);
                        trigger.current?.focus();
                      }}
                    >
                      <Swatch {...p} />
                      <span>{nameOf(p)}</span>
                      {palette.id === p.id && <Check />}
                    </button>
                  ))}
                </section>
              )
            );
          })}
        </div>
      )}
      <button title={tr("下一配色")} aria-label={tr("下一配色")} onClick={() => cycle(1)}>
        <ChevronRight />
      </button>
      <button
        title={tr("随机配色")}
        aria-label={tr("随机配色")}
        onClick={() =>
          cycle(1 + Math.floor(Math.random() * (palettes.length - 1)))
        }
      >
        <Shuffle />
      </button>
    </div>
  );
}
