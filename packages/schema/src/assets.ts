import { z } from "zod";
import { id, text } from "./common";
import { PALETTE_TOKEN_KEYS } from "./palette";

export const AssetDomainSchema = z.enum(["effects", "typography", "stickers", "palettes", "recipes"]);
export type AssetDomain = z.infer<typeof AssetDomainSchema>;
export const DOMAIN_NAMES = { effects: "动效", typography: "花字", stickers: "贴图与标注", palettes: "色板", recipes: "节奏模板" } satisfies Record<AssetDomain, string>;
const GroupSchema = z.object({
  domain: AssetDomainSchema, id, nameZh: text, icon: text, descriptionZh: text,
  weight: z.number().int().positive(), tags: z.array(text).min(1),
}).strict();
export const TAXONOMY = z.array(GroupSchema).parse([
  {"domain": "effects", "id": "presenter", "nameZh": "人物与访谈", "icon": "Mic", "descriptionZh": "交代人物身份、引言与论据", "weight": 10, "tags": ["口播", "访谈"]},
  {"domain": "effects", "id": "titles", "nameZh": "标题与字幕", "icon": "Type", "descriptionZh": "抓住开场注意力、引导跟读", "weight": 20, "tags": ["字幕", "开场"]},
  {"domain": "effects", "id": "structure", "nameZh": "章节与总结", "icon": "List", "descriptionZh": "梳理步骤、进度与要点", "weight": 30, "tags": ["结构", "清单"]},
  {"domain": "effects", "id": "metrics", "nameZh": "数字与占比", "icon": "ChartPie", "descriptionZh": "解释指标、趋势与构成", "weight": 40, "tags": ["图表", "数据"]},
  {"domain": "effects", "id": "finance", "nameZh": "财经与宏观", "icon": "TrendingUp", "descriptionZh": "拆解行情、政策与指标阈值", "weight": 50, "tags": ["金融", "经济"]},
  {"domain": "effects", "id": "insurance", "nameZh": "保险与收益", "icon": "Calculator", "descriptionZh": "逐项展示预期、累计收益与回本年份", "weight": 52, "tags": ["保险", "收益"]},
  {"domain": "effects", "id": "analogy", "nameZh": "概念与类比", "icon": "Columns", "descriptionZh": "用生活比喻和风险标签解释术语", "weight": 54, "tags": ["比喻", "拆解"]},
  {"domain": "effects", "id": "compare", "nameZh": "评测与对比", "icon": "Columns", "descriptionZh": "比较产品、预算和观点", "weight": 60, "tags": ["选购", "对照"]},
  {"domain": "effects", "id": "screen", "nameZh": "录屏与标注", "icon": "MousePointer", "descriptionZh": "指示屏幕操作与关键信息", "weight": 70, "tags": ["教程", "聚焦"]},
  {"domain": "effects", "id": "ai", "nameZh": "AI与代码", "icon": "Bot", "descriptionZh": "展示生成、协作、跑分和代码差异", "weight": 80, "tags": ["编程", "智能体"]},
  {"domain": "effects", "id": "wipe", "nameZh": "遮罩转场", "icon": "Layers", "descriptionZh": "用形状遮挡并揭开下一镜", "weight": 90, "tags": ["擦除", "遮罩"]},
  {"domain": "effects", "id": "cut", "nameZh": "镜头接切", "icon": "Camera", "descriptionZh": "用运动、闪光或锚点匹配镜头", "weight": 100, "tags": ["运镜", "切换"]},
  {"domain": "typography", "id": "headline", "nameZh": "爆点标题", "icon": "Type", "descriptionZh": "用高字重突出主张", "weight": 10, "tags": ["标题", "重点"]},
  {"domain": "typography", "id": "caption", "nameZh": "引言与旁白", "icon": "Quote", "descriptionZh": "用衬线字和留白区分引语", "weight": 20, "tags": ["引言", "旁白"]},
  {"domain": "stickers", "id": "pointer", "nameZh": "方向指引", "icon": "Move", "descriptionZh": "指向画面证据", "weight": 10, "tags": ["指向", "箭头"]},
  {"domain": "stickers", "id": "focus", "nameZh": "圈画强调", "icon": "Circle", "descriptionZh": "框定关键区域", "weight": 20, "tags": ["圈选", "强调"]},
  {"domain": "palettes", "id": "light", "nameZh": "浅色", "icon": "Sun", "descriptionZh": "适合明亮画面", "weight": 10, "tags": ["浅色", "日间"]},
  {"domain": "palettes", "id": "dark", "nameZh": "深色", "icon": "Moon", "descriptionZh": "适合暗色背景", "weight": 20, "tags": ["深色", "夜间"]},
  {"domain": "palettes", "id": "wireframe", "nameZh": "白膜", "icon": "Grid", "descriptionZh": "用中性色检查结构", "weight": 30, "tags": ["白膜", "中性"]},
  {"domain": "recipes", "id": "explain", "nameZh": "讲解节奏", "icon": "Book", "descriptionZh": "按段落意图分配重点", "weight": 10, "tags": ["讲解", "文稿"]},
  {"domain": "recipes", "id": "demo", "nameZh": "演示节奏", "icon": "Monitor", "descriptionZh": "按操作顺序组织画面", "weight": 20, "tags": ["演示", "教程"]},
]);
export function groupsFor(domain: AssetDomain) {
  return TAXONOMY.filter(g => g.domain === domain).sort((a,b) => a.weight - b.weight);
}
export function effectGroup(spec: { tags: string[] }) {
  return spec.tags.find(t => t.startsWith("scene-"))?.slice(6);
}

// 创作者写稿的一级分类（6 大类），花字/贴纸资产的选型词典入口。
export const FANCY_FAMILY_KEYS = ["impact", "numeric", "emotion", "evidence", "infographic", "navigation"] as const;
export const FancyFamilySchema = z.enum(FANCY_FAMILY_KEYS);
export const FANCY_FAMILIES = [
  { id: "impact", nameZh: "震撼金句花字", icon: "Zap", descriptionZh: "开场断言、重磅结论与金句记忆点", weight: 10 },
  { id: "numeric", nameZh: "数字金额对比花字", icon: "Hash", descriptionZh: "金额、百分比、涨跌与价格对比", weight: 20 },
  { id: "emotion", nameZh: "情绪标签贴纸花字", icon: "Tag", descriptionZh: "情绪吐槽、眉标分类与贴片便签", weight: 30 },
  { id: "evidence", nameZh: "文档原文新闻高亮", icon: "ScanSearch", descriptionZh: "圈选证据、荧光划重点与原文摘录", weight: 40 },
  { id: "infographic", nameZh: "数据结构流程信息图", icon: "ChartColumn", descriptionZh: "柱状、趋势、时间轴与层级拆解", weight: 50 },
  { id: "navigation", nameZh: "章节转场导航", icon: "Map", descriptionZh: "进度条、章节卡与转场切镜", weight: 60 },
] as const;
export function fancyFamily(id: string) {
  return FANCY_FAMILIES.find(f => f.id === id);
}

// 旧批次花字/贴纸只写视觉字段，缺选型词典字段。注册表构建时用标签与描述确定性补齐，
// 让全部批次共享同一套「一级分类 / 适用场景 / 推荐停留 / 拟音 / 参数槽位」口径。
export const FANCY_FAMILY_KEYWORDS: Record<(typeof FANCY_FAMILY_KEYS)[number], string[]> = {
  impact: ["断言", "警告", "冲击", "反转", "结论", "惊讶", "悬念", "避坑", "爆款"],
  numeric: ["数字", "金额", "价格", "百分比", "涨跌", "收益", "利率", "费率", "成本", "计数", "股价", "利润", "估值", "倍数", "预算", "税费", "差价", "年限"],
  emotion: ["情绪", "吐槽", "标签", "眉标", "便签", "手写", "弹幕", "气泡", "表情", "心声", "撕纸", "对白", "内耗", "引语", "金句", "鸡汤"],
  evidence: ["文档", "原文", "引用", "出处", "证据", "高亮", "划重点", "圈选", "截图", "新闻", "来源", "条款", "法规", "批注", "竞品", "样张"],
  infographic: ["图表", "结构", "流程", "层级", "时间轴", "对比", "清单", "步骤", "信息图", "柱状", "折线", "环图", "漏斗", "矩阵", "框架", "占比", "趋势", "数据"],
  navigation: ["章节", "导航", "转场", "片头", "片尾", "过场", "进度", "下一集", "关注", "订阅", "引导", "切换", "预告", "回顾"],
};
const FAMILY_PRIORITY = ["numeric", "evidence", "infographic", "navigation", "emotion", "impact"] as const;
const FAMILY_SFX = {
  impact: "impact-boom", numeric: "ding", emotion: "pop",
  evidence: "whoosh", infographic: "pop", navigation: "whoosh",
} as const;

export type FancyFamilyKey = (typeof FANCY_FAMILY_KEYS)[number];
export type AssetDirection = {
  family: FancyFamilyKey;
  scenario: string;
  sfxHint: (typeof FAMILY_SFX)[FancyFamilyKey];
  recommendedDurationMs: number;
  slots: Record<string, string>;
};

export function deriveFamily(tags: string[], descriptionZh = ""): FancyFamilyKey {
  const scored = FAMILY_PRIORITY.map(family => ({
    family,
    score: FANCY_FAMILY_KEYWORDS[family].reduce((total, word) =>
      total + (tags.some(tag => tag.includes(word)) ? 2 : 0) + (descriptionZh.includes(word) ? 1 : 0), 0),
  }));
  const best = [...scored].sort((a, b) => b.score - a.score)[0]!;
  return best.score > 0 ? best.family : "impact";
}

/** Fill the creator-facing direction fields for assets authored before the schema extension. */
export function withAssetDirection<T extends { tags: string[]; descriptionZh: string }>(
  item: T, domain: "typography" | "stickers",
): T & AssetDirection {
  const family = (item as { family?: FancyFamilyKey }).family ?? deriveFamily(item.tags, item.descriptionZh);
  const slots = (item as { slots?: Record<string, string> }).slots ?? (domain === "typography"
    ? { text: "短句 ≤18 字（标题类 ≤12 字）", color: "取 accent / highlight / danger 等语义 token" }
    : { vector: "按主体边缘选择方向与旋转，保持安全边距" });
  const topical = item.tags.filter(tag => /[\u4e00-\u9fff]/.test(tag) && !/[:|]/.test(tag)).slice(0, 3).join("、");
  return {
    ...item,
    family,
    scenario: (item as { scenario?: string }).scenario ?? (topical || "通用") + "类镜头",
    sfxHint: (item as { sfxHint?: AssetDirection["sfxHint"] }).sfxHint ?? FAMILY_SFX[family],
    recommendedDurationMs: (item as { recommendedDurationMs?: number }).recommendedDurationMs
      ?? (domain === "typography" ? 2400 : 1800),
    slots,
  };
}

const token = z.enum(PALETTE_TOKEN_KEYS);
// 花字/贴纸作为选型词典，每条都带一级分类、适用场景、推荐停留时长、配对拟音与参数槽位。
const assetDirection = {
  family: FancyFamilySchema,
  scenario: text,
  sfxHint: z.enum(["impact-boom", "pop", "whoosh", "ding"]),
  recommendedDurationMs: z.number().int().positive(),
  slots: z.record(text),
};
const metadata = (domain: AssetDomain) => ({
  id, nameZh: text, descriptionZh: text, tags: z.array(text).min(1),
  group: id.refine(key => groupsFor(domain).some(g => g.id === key), "Invalid asset group"),
});
export const FontRoleSchema = z.enum(["display", "editorial", "sans"]);
export const TextStyleSchema = z.object({
  fill: token, background: token, accent: token, weight: z.number().int().min(100).max(900),
  fontSize: z.number().min(20).max(60), tracking: z.number().min(-1).max(5),
  enter: z.enum(["pop", "rise", "fade", "shake", "stamp", "type", "bounce"]),
  hold: z.literal("steady"), exit: z.enum(["fade", "drop", "stamp"]),
  decoration: z.enum(["stripe", "underline", "quote", "stamp", "torn", "highlight",
    "outline", "duotone", "circle", "tag", "strike", "bubble", "alert"]),
}).strict();
export const TypographySchema = z.object({
  ...metadata("typography"), ...assetDirection, fontRole: FontRoleSchema, textStyle: TextStyleSchema,
  sample: text.max(18),
}).strict();
export const VectorSchema = z.object({
  shape: z.enum(["arrow", "ring", "corners", "frame", "flag"]), stroke: token, highlight: token,
  thickness: z.number().min(2).max(14), rotation: z.number().min(-180).max(180),
  scale: z.number().min(0.5).max(1.15),
}).strict();
export const StickerSchema = z.object({ ...metadata("stickers"), ...assetDirection, vector: VectorSchema }).strict();
const anchor = z.enum(["lower-third", "beside-right"]).optional();
export const OverlaySchema = z.object({
  anchor,
  typographyId: id.optional(), stickerId: id.optional(), text: text.max(18).optional(),
}).strict().refine(o => !!o.typographyId || (!!o.stickerId && !o.text), "Invalid overlay binding");
export const directionFields = {
  sfxHint: z.enum(["impact-boom", "pop", "whoosh", "ding"]).optional(),
  layoutMode: z.enum(["overlay", "pip-br", "pip-bl", "split", "full-card"]).optional(),
};
export const BindingSchema = z.object({ ...directionFields, effectId: id, params: z.record(z.unknown()).optional(), overlay: OverlaySchema.optional() }).strict();
export const BeatIntentSchema = z.enum(["impact", "metric", "overview", "analogy", "hook", "explain", "evidence", "summary", "quote", "list", "transition", "focus", "compare"]);
export const PacingRecipeSchema = z.object({
  ...metadata("recipes"), rules: z.array(z.object({
    intent: BeatIntentSchema, binding: BindingSchema,
  }).strict()).min(1).refine(r => new Set(r.map(x => x.intent)).size === r.length, "Duplicate intent"),
}).strict();
export const EditorialRoleSchema = BeatIntentSchema.or(z.enum([
  "analysis", "demo", "emphasis", "progress", "speaker", "subtitle", "pointer",
]));
export const SemanticIndexEntrySchema = z.object({
  id, domain: z.enum(["effects", "typography", "stickers"]),
  intentTags: z.array(text).min(1), editorialRoles: z.array(EditorialRoleSchema).min(1),
  recommendedDurationMs: z.number().int().positive(),
  defaultSlot: z.enum(["canvas", "upper-right", "lower-third", "top", "center"]),
  safeArea: z.number().min(0).max(0.45).describe("Minimum normalized inset per edge"),
  paramHints: z.record(text),
}).strict();
export type SemanticIndexEntry = z.infer<typeof SemanticIndexEntrySchema>;
export const AssetLibrarySchema = z.object({
  semanticIndex: z.array(SemanticIndexEntrySchema),
  taxonomy: z.array(GroupSchema), typography: z.array(TypographySchema),
  stickers: z.array(StickerSchema), recipes: z.array(PacingRecipeSchema),
}).strict();
export const ResolvedOverlaySchema = z.object({
  anchor,
  typography: TypographySchema.optional(), sticker: StickerSchema.optional(), text: text.max(18).optional(),
}).strict();
export type Overlay = z.infer<typeof OverlaySchema>;
export type AssetLibrary = z.infer<typeof AssetLibrarySchema>;
export type ResolvedOverlay = z.infer<typeof ResolvedOverlaySchema>;
export type PacingRecipe = z.infer<typeof PacingRecipeSchema>;
export function resolveOverlay(o: Overlay, assets?: AssetLibrary): ResolvedOverlay {
  const typography = assets?.typography.find(t => t.id === o.typographyId);
  const sticker = assets?.stickers.find(s => s.id === o.stickerId);
  if (o.typographyId && !typography) throw Error("Unknown typography " + o.typographyId);
  if (o.stickerId && !sticker) throw Error("Unknown sticker " + o.stickerId);
  return { typography, sticker, anchor: o.anchor, text: o.text ?? typography?.sample };
}
