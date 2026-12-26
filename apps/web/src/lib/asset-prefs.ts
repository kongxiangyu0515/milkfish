import { useSyncExternalStore } from "react";
import type { Asset } from "./asset-search";
import { ASSET_REFS, formatScriptAnnotation } from "./asset-refs";
import type { Lang } from "./i18n";

const favoritesKey = "milkfish.favorites.v1";
const recentKey = "milkfish.recentCopies.v1";

type RecentCopy = Pick<Asset, "key" | "ref" | "domain" | "nameZh" | "nameEn"> & {
  annotation: string;
  copiedAt: number;
};
type Preferences = { favorites: string[]; recent: RecentCopy[] };
const empty: Preferences = { favorites: [], recent: [] };
let snapshot: Preferences | undefined;
const listeners = new Set<() => void>();

function read(key: string): unknown[] {
  try {
    const items = JSON.parse(localStorage.getItem(key) ?? "[]");
    return Array.isArray(items) ? items : [];
  } catch { return []; }
}

function validKey(key: unknown): key is string {
  return typeof key === "string" && Object.hasOwn(ASSET_REFS, key);
}

function validCopy(value: unknown): value is RecentCopy {
  if (!value || typeof value !== "object") return false;
  const copy = value as Partial<RecentCopy>;
  return validKey(copy.key) && ASSET_REFS[copy.key] === copy.ref &&
    copy.key.startsWith(copy.domain + ":") && typeof copy.copiedAt === "number" &&
    [copy.annotation, copy.nameZh, copy.nameEn].every(field => typeof field === "string");
}

export function getAssetPrefs(): Preferences {
  return snapshot ??= {
    favorites: [...new Set(read(favoritesKey).filter(validKey))].slice(0, 200),
    recent: read(recentKey).filter(validCopy).slice(0, 12),
  };
}

function save(change: Partial<Preferences>) {
  snapshot = { ...getAssetPrefs(), ...change };
  try {
    if (change.favorites) localStorage.setItem(favoritesKey, JSON.stringify(change.favorites));
    if (change.recent) localStorage.setItem(recentKey, JSON.stringify(change.recent));
  } catch { /* Keep in-memory preferences when storage is disabled or full. */ }
  listeners.forEach(listener => listener());
}

export function toggleFavorite(key: string) {
  if (!validKey(key)) return;
  const { favorites } = getAssetPrefs();
  save({ favorites: favorites.includes(key)
    ? favorites.filter(k => k !== key) : [key, ...favorites].slice(0, 200) });
}

export async function copyAnnotation({ key, domain, id, ref, nameZh, nameEn }: Asset, lang: Lang) {
  const annotation = formatScriptAnnotation(domain, id, lang === "zh" ? nameZh : nameEn, lang);
  await navigator.clipboard.writeText(annotation);
  const copy = { key, domain, ref, nameZh, nameEn, annotation, copiedAt: Date.now() };
  save({ recent: [copy, ...getAssetPrefs().recent.filter(c => c.key !== key)].slice(0, 12) });
}

function refresh(event: StorageEvent) {
  if (event.key && event.key !== favoritesKey && event.key !== recentKey) return;
  snapshot = undefined;
  listeners.forEach(listener => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", refresh);
  return () => {
    listeners.delete(listener);
    if (!listeners.size) window.removeEventListener("storage", refresh);
  };
}

export function useAssetPrefs() {
  return useSyncExternalStore(subscribe, getAssetPrefs, () => empty);
}
