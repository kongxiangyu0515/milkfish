import { REGISTRY } from "@milkfish/catalog/registry";
import type { AssetDomain } from "@milkfish/schema";
import { getAssetRef } from "./asset-refs";
import { STYLE_ELEMENT_MAP, styleElementOf } from "./asset-styles";
import { featuredFirst, INTENT_LABELS, scenesOf, styleOf, STYLE_TREE, type CatalogItem } from "./asset-taxonomy";
import { assetDescription, assetName } from "./catalog-i18n";
import { catalogLabel, tCat } from "./messages-catalog";

function compact(value: string) {
  return value.normalize("NFKC").toLowerCase().replace(/[\s_-]+/g, "");
}

function fields(id: string, nameZh: string, nameEn: string, metadata: string[]) {
  return { id, nameZh, nameEn, names: [id, nameZh, nameEn].map(compact),
    tags: metadata.map(compact).join("\n") };
}

function indexAsset<D extends AssetDomain, T extends CatalogItem>(domain: D, item: T) {
  const style = styleOf(item);
  const styleDna = styleElementOf(item);
  const visual = STYLE_ELEMENT_MAP[styleDna];
  // Keep gallery aliases separate from the script matcher's original tag scores.
  const searchText = [visual.nameZh, visual.nameEn].map(compact).join("\n");
  const family = Object.entries(STYLE_TREE[domain]).find(([, ids]) => ids.includes(style))?.[0] ?? "";
  const scenes = scenesOf(style, item.tags);
  const ref = getAssetRef(domain, item.id);
  const metadata = [
    ...item.tags, family, tCat(family, "en"),
    ...("timing" in item ? [item.summaryZh, item.summary] : [item.descriptionZh, assetDescription(item, "en", domain)]),
    ...[domain, style, ...scenes].flatMap(id => [id, catalogLabel(id, "zh"), catalogLabel(id, "en")]),
  ];
  if ("timing" in item) metadata.push(item.category, ...item.useCases);
  if ("mode" in item) metadata.push(item.mode);
  if ("group" in item) metadata.push(item.group);
  if ("scenario" in item) metadata.push(item.scenario, item.sfxHint, item.family,
    "vector" in item ? item.vector.shape : item.textStyle.decoration);
  if ("rules" in item) for (const { intent } of item.rules) metadata.push(intent, INTENT_LABELS[intent].zh);
  // Common script vocabulary often differs from the label on the card.
  const keywords = [item.nameZh, ...metadata].join(" ");
  if (/风险|警示|预警|警报|避坑/.test(keywords)) metadata.push("警告", "warning");
  if (/金融|理财|利率|保险|亏损|股市|财报/.test(keywords)) metadata.push("财经", "finance");
  return { domain, item, key: domain + ":" + item.id, style, styleDna, searchText, scenes, ref, code: compact(ref),
    ...fields(item.id, item.nameZh, assetName(item, "en", domain), metadata) };
}

export const ASSETS = [
  ...REGISTRY.effects.map(effect => ({ ...indexAsset("effects", effect.spec), effect })),
  ...REGISTRY.palettes.map(item => indexAsset("palettes", item)),
  ...(REGISTRY.assets?.typography ?? []).map(item => indexAsset("typography", item)),
  ...(REGISTRY.assets?.stickers ?? []).map(item => indexAsset("stickers", item)),
  ...(REGISTRY.assets?.recipes ?? []).map(item => indexAsset("recipes", item)),
];
export type Asset = typeof ASSETS[number];
export const ASSET_BY_KEY = new Map(ASSETS.map(row => [row.key, row]));
export const FEATURED = featuredFirst(ASSETS);

const index = [
  ...ASSETS,
  ...REGISTRY.templates.map(item => ({
    domain: "templates" as const, key: "templates:" + item.id, item, code: "", ref: "",
    ...fields(item.id, item.nameZh, item.name, ["场景套餐", "模板", "template", item.vertical,
      item.description, item.descriptionZh]),
  })),
];
type Entry = typeof index[number];

export function assetTermRank(row: Entry, term: string, fuzzy = true) {
  if (row.code === term) return 0;
  if (row.names.includes(term)) return 1;
  if (row.code.startsWith(term) || row.names.some(name => name.startsWith(term))) return 2;
  if (row.names.some(name => name.includes(term))) return 3;
  if (row.tags.includes(term)) return 4;
  if (!fuzzy) return Infinity;
  let best = Infinity;
  for (const name of row.names) {
    let cursor = 0;
    for (const char of term) {
      cursor = name.indexOf(char, cursor) + 1;
      if (!cursor) break;
    }
    if (cursor) best = Math.min(best, 5 + cursor - term.length);
  }
  return best;
}

export function searchTerms(input: string) {
  return input.normalize("NFKC").trim().split(/\s+/).map(compact).filter(Boolean);
}

export function searchAssets(input: string) {
  const terms = searchTerms(input);
  const full = terms.join("");
  const results: { row: Entry; rank: number }[] = [];
  for (const row of index) {
    let rank = 0;
    if (full && full !== row.code) {
      rank = row.names.includes(full) ? 1 : 0;
      if (!rank) for (const term of terms) {
        const aliasRank = "searchText" in row && row.searchText.includes(term) ? 4 : Infinity;
        rank = Math.max(rank, Math.min(aliasRank, assetTermRank(row, term, aliasRank === Infinity)));
        if (!Number.isFinite(rank)) break;
      }
      if (terms.length > 1 && rank === 1 && !row.names.includes(full)) rank = 2;
    }
    if (Number.isFinite(rank)) results.push({ row, rank });
  }
  return results.sort((a, b) => a.rank - b.rank);
}

export function galleryResults(query: string): Asset[] {
  if (!query.trim()) return FEATURED;
  return searchAssets(query).flatMap(({ row }) => row.domain === "templates" ? [] : [row]);
}
