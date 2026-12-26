import { ASSETS, searchAssets } from "./asset-search";
import { REGISTRY } from "@milkfish/catalog/registry";

const commands = [
  ...REGISTRY.effects.map((effect) => ({
    kind: "effect" as const, label: "动效", item: effect.spec, effect,
    keywords: [effect.spec.category, ...effect.spec.tags, ...effect.spec.useCases],
  })),
  ...REGISTRY.palettes.map((item) => ({
    kind: "palette" as const, label: "配色", item,
    keywords: [item.mode, ...item.tags],
  })),
  ...REGISTRY.templates.map((item) => ({
    kind: "template" as const, label: "模板", item,
    keywords: [item.vertical, item.description, item.descriptionZh],
  })),
];

export type Command = (typeof commands)[number];

const byKey = new Map(commands.map(command => [command.kind + "s:" + command.item.id, command]));
const extra = ASSETS.flatMap(asset => {
  if (asset.domain === "effects" || asset.domain === "palettes") return [];
  return [{ kind: "asset" as const, asset, item: { ...asset.item, name: asset.nameEn } }];
});
export type SearchCommand = Command | typeof extra[number];
const lookup = new Map<string, SearchCommand>(byKey);
for (const command of extra) lookup.set(command.asset.key, command);

export function searchCommands(input: string): SearchCommand[] {
  // Keep the original launch list for shortcut users. Search spans every domain.
  if (!input.trim()) return commands;
  return searchAssets(input).map(({ row }) => lookup.get(row.key)!);
}

export function commandShortcut(e: Pick<KeyboardEvent,
  "key" | "target" | "ctrlKey" | "metaKey" | "altKey" | "shiftKey" |
  "isComposing" | "repeat" | "defaultPrevented"
>) {
  if (e.defaultPrevented || e.repeat || e.isComposing || e.altKey || e.shiftKey) return false;
  if (e.target instanceof Element && (
    e.target.closest("input, textarea, select, [role=textbox], dialog") ||
    (e.target instanceof HTMLElement && e.target.isContentEditable)
  )) return false;
  return e.ctrlKey || e.metaKey ? e.key.toLowerCase() === "k" : e.key === "/";
}

export function commandNavigation(key: string, current: number, count: number) {
  if (key === "Escape") return "close";
  if (!count) return;
  if (key === "Enter") return "choose";
  if (key === "ArrowUp") return (current + count - 1) % count;
  if (key === "ArrowDown") return (current + 1) % count;
}
