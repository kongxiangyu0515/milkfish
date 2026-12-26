import React, { useEffect, useRef, useState } from "react";
import { copyAnnotation, toggleFavorite, useAssetPrefs } from "../lib/asset-prefs";
import type { Asset } from "../lib/asset-search";
import { useI18n } from "../lib/i18n";
import { tCat } from "../lib/messages-catalog";

export function AssetCardActions({ asset, timing }: { asset: Asset; timing?: string }) {
  const { lang } = useI18n();
  const favorite = useAssetPrefs().favorites.includes(asset.key);
  const [feedback, setFeedback] = useState("");
  const timer = useRef<number>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  async function copy() {
    try {
      await copyAnnotation(asset, lang);
      setFeedback("已复制");
    } catch { setFeedback("复制失败"); }
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setFeedback(""), 1800);
  }
  return <div className="catalogActions">
    <div><code>{asset.ref}</code>{timing && <small>{timing}</small>}</div>
    <button onClick={copy} aria-live="polite" aria-label={tCat(feedback || "一键复制写稿标注", lang)}
      title={tCat("一键复制写稿标注", lang)}>{tCat(feedback || "复制标注", lang)}</button>
    <button aria-pressed={favorite} aria-label={tCat(favorite ? "取消收藏" : "收藏", lang)}
      title={tCat(favorite ? "取消收藏" : "收藏", lang)}
      onClick={() => toggleFavorite(asset.key)}>{favorite ? "★" : "☆"}</button>
  </div>;
}
