import type { AssetDomain, TargetToolId } from "@milkfish/schema";
import type { Lang } from "./i18n";
import { ASSET_EN } from "./catalog-assets-en";

export const DOMAIN_LABELS: Record<Lang, Record<AssetDomain, string>> = {
  zh: {
    effects: "动效",
    typography: "花字",
    stickers: "贴图与标注",
    palettes: "色板",
    recipes: "节奏模板",
  },
  en: {
    effects: "Effects",
    typography: "Typography",
    stickers: "Stickers",
    palettes: "Palettes",
    recipes: "Recipes",
  },
};

export const EDITOR_LABELS: Record<Lang, Record<TargetToolId, string>> = {
  zh: {
    jianying: "剪映",
    "after-effects": "After Effects",
    remotion: "Remotion",
    chatcut: "Chatcut",
  },
  en: {
    jianying: "CapCut",
    "after-effects": "After Effects",
    remotion: "Remotion",
    chatcut: "Chatcut",
  },
};

export const STRETCH_MODE_LABELS: Record<Lang, Record<"hold" | "scale" | "loop", string>> = {
  zh: {
    hold: "定格",
    scale: "缩放",
    loop: "循环",
  },
  en: {
    hold: "hold",
    scale: "scale",
    loop: "loop",
  },
};

export const STRETCH_MODE_NOTES_ZH: Record<"hold" | "scale" | "loop", string> = {
  hold: "调整时长时，入场与退场保持固定节奏，仅延长停留阶段。",
  scale: "调整时长时，入场、停留与退场按比例同步缩放。",
  loop: "拉长时长时，核心动效在停留阶段循环播放。",
};

export const PALETTE_MODE_LABELS: Record<Lang, Record<"all" | "wireframe" | "light" | "dark", string>> = {
  zh: {
    all: "全部",
    wireframe: "白膜",
    light: "浅色",
    dark: "深色",
  },
  en: {
    all: "All",
    wireframe: "Wireframe",
    light: "Light",
    dark: "Dark",
  },
};

export const PHASE_LABELS: Record<Lang, Record<"enter" | "hold" | "exit", string>> = {
  zh: {
    enter: "入场",
    hold: "停留",
    exit: "退场",
  },
  en: {
    enter: "Enter",
    hold: "Hold",
    exit: "Exit",
  },
};

export const COMMAND_KIND_LABELS: Record<Lang, Record<"effect" | "palette" | "template", string>> = {
  zh: {
    effect: "动效",
    palette: "配色",
    template: "模板",
  },
  en: {
    effect: "Effect",
    palette: "Palette",
    template: "Template",
  },
};

const GROUP_EN: Record<string, { name: string; description: string }> = {
  presenter: { name: "Presenter & Quotes", description: "Introduce speakers, quotes, and evidence" },
  titles: { name: "Titles & Captions", description: "Hook attention and guide reading" },
  structure: { name: "Chapters & Recaps", description: "Structure steps, progress, and takeaways" },
  metrics: { name: "Metrics & Charts", description: "Explain numbers, trends, and breakdowns" },
  finance: { name: "Finance & Macro", description: "Unpack markets, policy, and thresholds" },
  insurance: { name: "Insurance & Yield", description: "Show projected returns, totals, and payback" },
  analogy: { name: "Concepts & Analogies", description: "Explain terms with everyday metaphors" },
  compare: { name: "Specs & Compare", description: "Compare products, budgets, and claims" },
  screen: { name: "Screen & Callouts", description: "Spotlight UI controls and screen actions" },
  ai: { name: "AI & Code", description: "Showcase prompts, agents, benchmarks, and diffs" },
  wipe: { name: "Wipe Transitions", description: "Sweep shapes to reveal the next shot" },
  cut: { name: "Motion Cuts", description: "Connect scenes with motion, flash, or anchors" },
  headline: { name: "Impact Headlines", description: "Bold typography for key statements" },
  caption: { name: "Quotes & Captions", description: "Serif styling with generous whitespace" },
  pointer: { name: "Pointers", description: "Direct focus to on-screen evidence" },
  focus: { name: "Highlights", description: "Frame and circle key regions" },
  light: { name: "Light", description: "Best for bright scenes" },
  dark: { name: "Dark", description: "Best for dark backdrops" },
  wireframe: { name: "Wireframe", description: "Neutral tones for inspecting motion" },
  explain: { name: "Explainer Pacing", description: "Assign visual beats by narrative intent" },
  demo: { name: "Demo Pacing", description: "Sequence shots by hands-on walkthrough" },
};

export function groupName(group: { id: string; nameZh: string }, lang: Lang): string {
  return lang === "en" ? GROUP_EN[group.id]?.name ?? group.id : group.nameZh;
}

export function groupDescription(group: { id: string; descriptionZh: string }, lang: Lang): string {
  return lang === "en" ? GROUP_EN[group.id]?.description ?? "" : group.descriptionZh;
}

export function assetName(
  item: { id: string; name?: string; nameZh: string },
  lang: Lang,
  domain: AssetDomain,
): string {
  if (lang === "zh") return item.nameZh;
  if (item.name) return item.name;
  return ASSET_EN[domain + ":" + item.id]?.name ?? item.id;
}

export function assetDescription(
  item: { id: string; description?: string; descriptionZh: string },
  lang: Lang,
  domain: AssetDomain,
): string {
  if (lang === "zh") return item.descriptionZh;
  if (item.description) return item.description;
  return ASSET_EN[domain + ":" + item.id]?.description ?? "";
}
