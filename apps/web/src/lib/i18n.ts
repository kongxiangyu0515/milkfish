"use client";
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { masterLabels, masterOf } from "./masters";
import { english, type MessageKey } from "./messages";

export type Lang = "zh" | "en";
export const DEFAULT_LANG: Lang = "zh";
export const LANG_STORAGE_KEY = "milkfish.lang.v1";

const EN_LOCALE_RE = /^en(?:-(?:[a-z]{2}|\d{3}))?$/;
const ZH_LOCALE_RE = /^(?:cn|zh(?:-(?:hans|hant))?(?:-(?:[a-z]{2}|\d{3}))?)$/;

type ReadableStorage = Pick<Storage, "getItem">;
type WritableStorage = Pick<Storage, "setItem">;
type StorageHost = { readonly localStorage?: Storage } | null | undefined;
type BrowserLangHost = {
  readonly location?: { readonly search?: string; readonly href?: string };
  readonly localStorage?: Storage;
  readonly history?: Pick<History, "replaceState">;
} | null | undefined;

export function parseLang(value: string | null | undefined): Lang | undefined {
  if (!value) return undefined;
  const norm = value.trim().toLowerCase();
  if (EN_LOCALE_RE.test(norm)) return "en";
  if (ZH_LOCALE_RE.test(norm)) return "zh";
  return undefined;
}

export function getSafeStorage(
  host: StorageHost = typeof window !== "undefined" ? window : undefined,
): Storage | undefined {
  try {
    return host?.localStorage;
  } catch {
    // Accessing the window.localStorage getter itself throws in sandboxed/privacy contexts.
    return undefined;
  }
}

export function resolveInitialLang(
  search?: string,
  storage?: ReadableStorage | null,
): Lang {
  if (search) {
    const params = new URLSearchParams(search);
    if (params.has("lang")) {
      return parseLang(params.get("lang")) ?? DEFAULT_LANG;
    }
  }
  try {
    const fromStorage = parseLang(storage?.getItem(LANG_STORAGE_KEY));
    if (fromStorage) return fromStorage;
  } catch {
    // Storage access can throw in privacy-restricted browser contexts.
  }
  return DEFAULT_LANG;
}

export function resolveBrowserLang(
  host: BrowserLangHost = typeof window !== "undefined" ? window : undefined,
): Lang {
  let search: string | undefined;
  try {
    search = host?.location?.search;
  } catch {
    search = undefined;
  }
  return resolveInitialLang(search, getSafeStorage(host));
}

export function persistLang(
  lang: Lang,
  storage?: WritableStorage | null,
): boolean {
  if (!storage) return false;
  try {
    storage.setItem(LANG_STORAGE_KEY, lang);
    return true;
  } catch {
    // Ignore storage write errors in restricted contexts.
    return false;
  }
}

export function applyLangSelection(
  next: Lang,
  host: BrowserLangHost = typeof window !== "undefined" ? window : undefined,
) {
  persistLang(next, getSafeStorage(host));
  try {
    const href = host?.location?.href;
    if (!href) return;
    const url = new URL(href);
    if (url.searchParams.has("lang")) {
      url.searchParams.set("lang", next);
      host?.history?.replaceState(null, "", url.toString());
    }
  } catch {
    // Ignore history/location errors in sandboxed/test environments.
  }
}

export function translate(key: MessageKey, lang: Lang): string {
  return lang === "en" ? english[key] : key;
}

export interface I18nContextValue {
  lang: Lang;
  setLang: (next: Lang) => void;
  tr: (key: MessageKey) => string;
  local: (zh: string, en: string) => string;
  nameOf: (item: { id?: string; name?: string; nameZh?: string; label?: string; labelZh?: string }) => string;
}

function createValue(lang: Lang, setLang: (next: Lang) => void): I18nContextValue {
  return {
    lang,
    setLang,
    tr: (key) => translate(key, lang),
    local: (zh, en) => (lang === "en" ? en : zh),
    nameOf: (item) => {
      const master = item.id && masterOf(item.id);
      if (master) return translate(masterLabels[master], lang);
      return lang === "en"
        ? item.name ?? item.label ?? item.nameZh ?? item.labelZh ?? ""
        : item.nameZh ?? item.labelZh ?? item.name ?? item.label ?? "";
    },
  };
}

const I18nContext = createContext<I18nContextValue>(
  createValue(DEFAULT_LANG, () => {}),
);

export function I18nProvider({
  children,
  initialLang = DEFAULT_LANG,
}: {
  children: React.ReactNode;
  initialLang?: Lang;
}) {
  const [lang, setLangState] = useState<Lang>(initialLang);

  useEffect(() => {
    const resolved = resolveBrowserLang();
    if (resolved !== lang) {
      setLangState(resolved);
    }
    // Only resolve once on mount so SSR hydration stays deterministic.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (typeof document === "undefined") return;
    document.documentElement.lang = lang === "en" ? "en" : "zh-CN";
  }, [lang]);

  const setLang = useCallback((next: Lang) => {
    setLangState(next);
    if (typeof window !== "undefined") {
      applyLangSelection(next, window);
    }
  }, []);

  const value = useMemo(() => createValue(lang, setLang), [lang, setLang]);

  return React.createElement(I18nContext.Provider, { value }, children);
}

export function useI18n(): I18nContextValue {
  return useContext(I18nContext);
}
