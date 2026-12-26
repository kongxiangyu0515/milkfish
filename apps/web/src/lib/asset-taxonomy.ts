import { effectGroup, groupsFor, type AssetDomain, type AssetLibrary, type EffectRegistryEntry,
  type PacingRecipe, type PaletteSpec } from "@milkfish/schema";

export const PAGE_SIZE = 24;
export const INTENT_LABELS = {
  hook: { zh: "开场钩子", en: "Hook" }, impact: { zh: "重击", en: "Impact" },
  metric: { zh: "指标", en: "Metric" }, overview: { zh: "概览", en: "Overview" },
  analogy: { zh: "类比", en: "Analogy" }, explain: { zh: "讲解", en: "Explain" },
  evidence: { zh: "证据", en: "Evidence" }, summary: { zh: "总结", en: "Summary" },
  quote: { zh: "引语", en: "Quote" }, list: { zh: "清单", en: "List" },
  transition: { zh: "转场", en: "Transition" }, focus: { zh: "聚焦", en: "Focus" },
  compare: { zh: "对比", en: "Compare" },
} satisfies Record<PacingRecipe["rules"][number]["intent"], { zh: string; en: string }>;

export const STYLE_TREE: Record<AssetDomain, Record<string, string[]>> = {
  effects: {
    口播与结构: ["presenter", "titles", "structure"],
    数据与财经: ["metrics", "finance", "compare", "insurance", "analogy"],
    录屏与智能工具: ["screen", "ai"],
    转场与接切: ["wipe", "cut"],
  },
  typography: {
    震撼金句: ["impact-hook", "impact-alert", "impact-verdict", "impact-headline"],
    数字金额: ["numeric-money", "numeric-compare", "numeric-metric"],
    文档证据: ["evidence-highlight", "evidence-source"],
    情绪互动: ["emotion-quote", "emotion-roast"],
    结构信息: ["infographic-steps", "infographic-compare"],
    章节导航: ["navigation-all"],
  },
  stickers: { 风格分类: ["st-impact", "st-evidence-frame", "st-navigation", "st-emotion",
    "st-evidence-mark", "st-numeric", "st-infographic"] },
  palettes: { 风格分类: ["wireframe", "light-editorial", "light-lifestyle", "dark-finance", "dark-tech"] },
  recipes: { 风格分类: ["rcp-finance", "rcp-tech", "rcp-knowledge", "rcp-life"] },
};

export type CatalogItem = AssetLibrary["typography" | "stickers" | "recipes"][number]
  | PaletteSpec | EffectRegistryEntry["spec"];

const effectGroups = new Set(groupsFor("effects").map(g => g.id));

// Specific topics take precedence over broad family defaults. Each path returns exactly one leaf.
export function styleOf(item: CatalogItem): string {
  const n = item.nameZh;
  if ("timing" in item) {
    const group = effectGroup(item);
    if (!group || !effectGroups.has(group)) throw new Error("Unknown effect group: " + item.id);
    return group;
  }
  if ("mode" in item) {
    if (item.mode === "wireframe") return "wireframe";
    if (item.mode === "dark") return /金融|暗夜琥珀|指标|港险|华尔街|法律|黑金|珠宝/.test(n) ? "dark-finance" : "dark-tech";
    return /黑白|纸|社论|财富|仪表|知识|经济|报刊|办公|财经|金纸|地产|历史|瑞士|华尔街|人文|法律/.test(n)
      ? "light-editorial" : "light-lifestyle";
  }
  if ("rules" in item) {
    if (/财富|保险|商业|财经|年报|房产|年度|社论/.test(n)) return "rcp-finance";
    if (/智能|产品|界面|科技|汽车|工具|录屏|规格|好物|指标/.test(n)) return "rcp-tech";
    return /探店|心理|快剪|亲子/.test(n) ? "rcp-life" : "rcp-knowledge";
  }
  if ("vector" in item) {
    if (item.family !== "evidence") return "st-" + item.family;
    return ["ring", "arrow"].includes(item.vector.shape) ? "st-evidence-mark" : "st-evidence-frame";
  }
  switch (item.family) {
    case "impact":
      if (/警|避|风险|红线|免责|底线|禁忌|亏损|告急|提醒|劝阻|条款|合规|谣言|豁免/.test(n)) return "impact-alert";
      if (/结论|反转|判定|总结|转折|值得|真相|推荐|回扣|冠军|榜|前三名|点评|揭晓|对比|观点|破局|排名/.test(n)) return "impact-verdict";
      return /钩子|发问|提问|悬|首|开场|震|暴击|炸|重锤|前三秒|面试|冲击|爆|亮相|必点|卖点|痛点|亮点|强|揭秘|标题/.test(n)
        ? "impact-hook" : "impact-headline";
    case "numeric":
      if (/价格|薪|成本|预算|月供|到手|费率|收益|利率|税|现金|免赔|保费|金额|促销|亿/.test(n)) return "numeric-money";
      return /对比|对照|翻倍|横评|涨|跌|跑分|差|打分|短板|占比|增速|下降|毛利/.test(n)
        ? "numeric-compare" : "numeric-metric";
    case "emotion":
      return /气泡|吐槽|弹|双人对话|标签|内心|笑声|角标|贴片|萌|崩溃|零食|提问|检查|反转|恍然|话术|便签|破防/.test(n)
        ? "emotion-roast" : "emotion-quote";
    case "evidence":
      return /原文|原句|引用|引述|档案|法条|合同|条款|来源|溯源|免责|署名|出处|注脚|说明|展签|铭牌|截稿|引语|政策|记录/.test(n)
        ? "evidence-source" : "evidence-highlight";
    case "infographic":
      return /步骤|要点|清单|流程|编号|速查|命令|时间线|工序|作息|勾选|提纲|速记|图解/.test(n)
        ? "infographic-steps" : "infographic-compare";
    case "navigation": return "navigation-all";
  }
}

const scenes = {
  "hook-3s": [/^(titles|impact-hook|st-impact)$/, /开场|钩子|首发|爆款|hook/i],
  "data-finance": [/^(metrics|finance|insurance|numeric-.*|st-numeric|light-editorial|dark-finance|rcp-finance)$/],
  "quote-highlight": [/^(presenter|impact-verdict|evidence-highlight|emotion-quote)$/, /金句|重点|荧光/],
  "compare-breakdown": [/^(compare|structure|analogy|infographic-.*|numeric-compare|rcp-knowledge)$/],
  "alert-evidence": [/^(impact-alert|evidence-source|st-evidence-.*)$/, /避坑|警告|风险|条款|证据|来源/],
  "emotion-sticker": [/^(emotion-roast|st-emotion)$/, /情绪|吐槽|弹幕|气泡|互动|共鸣/],
  "transition-cut": [/^(wipe|cut|st-navigation)$/, /转场|切镜|过场/],
  "outro-chapter": [/^(structure|navigation-all|st-navigation)$/, /章节|片尾|关注|引导|收尾/],
  "vertical-picks": [/^(screen|ai|rcp-tech|rcp-life)$/, /\bai\b|评测|录屏|代码|数码|探店|房产|职场/i],
} satisfies Record<string, [RegExp, RegExp?]>;

export type Scene = "featured" | keyof typeof scenes;
export const SCENES = ["featured", ...Object.keys(scenes)] as Scene[];

export function scenesOf(style: string, tags: string[]) {
  const text = tags.join(" ");
  return SCENES.filter(id => id === "featured" || scenes[id][0].test(style) || scenes[id][1]?.test(text));
}

const picks = new Set(["ft6-subtitle-bold-punch", "st6-comment-bubble-mark",
  "rcp2-ai-review", "insurance-talk", "ai-monochrome"]);

function priority(id: string) {
  if (picks.has(id)) return 0;
  return /^(ft|st|rcp|v)[4-9]/.test(id) ? 2 : 1;
}

// Interleave styles on the first page, then resume stable core/ref order.
export function featuredFirst<T extends { id: string; ref: string; style: string }>(rows: T[]) {
  const sorted = [...rows].sort((a, b) => priority(a.id) - priority(b.id) || a.ref.localeCompare(b.ref));
  const seen = new Set<string>();
  const featured = new Set<T>();
  for (const row of sorted) {
    if (!seen.has(row.style) || picks.has(row.id)) featured.add(row);
    seen.add(row.style);
  }
  return [...featured, ...sorted.filter(row => !featured.has(row))];
}
