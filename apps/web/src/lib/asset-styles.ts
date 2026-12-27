import type { AssetDirection } from "@milkfish/schema";
import type { CatalogItem } from "./asset-taxonomy";
import type { Lang } from "./i18n";

type SfxHint = AssetDirection["sfxHint"];

export const STYLE_ELEMENT_IDS = [
  "editorial-paper",
  "finance-noir",
  "variety-pop",
  "marker-sketch",
  "cyber-hud",
  "retro-archive",
  "social-ui",
  "minimal-clean",
] as const;

export type StyleElementId = (typeof STYLE_ELEMENT_IDS)[number];

export interface StyleElementSpec {
  id: StyleElementId;
  glyph: string;
  nameZh: string;
  nameEn: string;
  shortZh: string;
  shortEn: string;
  taglineZh: string;
  taglineEn: string;
  defaultPaletteId: string;
  motionProfile: "editorial-paper" | "punch-kpi" | "crisp-sticker" | "steady-data" | "calm-risk";
  sfxAffinity: SfxHint;
  shotcraftTheme: "editorial-paper" | "slate-pro" | "ink-warm";
  jianyingHintZh: string;
  jianyingHintEn: string;
  dontRuleZh: string;
  dontRuleEn: string;
}

export const STYLE_ELEMENTS: readonly StyleElementSpec[] = [
  {
    id: "editorial-paper", glyph: "◈",
    nameZh: "暖纸杂志", nameEn: "Warm Editorial", shortZh: "暖纸杂志", shortEn: "Editorial",
    taglineZh: "暖纸、衬线标题与细线分栏", taglineEn: "Warm paper, serif headlines and fine rules",
    defaultPaletteId: "editorial-cream", motionProfile: "editorial-paper",
    sfxAffinity: "ding", shotcraftTheme: "editorial-paper",
    jianyingHintZh: "暖纸衬线层次与细线留白", jianyingHintEn: "Layer serif type on warm paper with fine rules and open margins.",
    dontRuleZh: "禁用霓虹发光与花哨彩字", dontRuleEn: "Avoid neon glows and multicolored lettering.",
  },
  {
    id: "finance-noir", glyph: "◆",
    nameZh: "黑金金融", nameEn: "Finance Noir", shortZh: "黑金金融", shortEn: "Finance",
    taglineZh: "曜石底与金色等宽数字", taglineEn: "Gold figures on obsidian",
    defaultPaletteId: "obsidian-kpi-pro", motionProfile: "punch-kpi",
    sfxAffinity: "impact-boom", shotcraftTheme: "ink-warm",
    jianyingHintZh: "深曜石卡面配等宽金字数字", jianyingHintEn: "Set gold monospaced figures on dark obsidian cards.",
    dontRuleZh: "风险句须克制且禁用编造数据", dontRuleEn: "Keep risk statements restrained and never invent data.",
  },
  {
    id: "variety-pop", glyph: "✦",
    nameZh: "综艺高能", nameEn: "Variety Pop", shortZh: "综艺高能", shortEn: "Pop",
    taglineZh: "重击大字与弹幕节奏", taglineEn: "Bold type and punchy live comments",
    defaultPaletteId: "creator-pop", motionProfile: "crisp-sticker",
    sfxAffinity: "impact-boom", shotcraftTheme: "ink-warm",
    jianyingHintZh: "高对比重击字与弹幕爆点", jianyingHintEn: "Pair high-contrast impact type with bursts of live comments.",
    dontRuleZh: "每句仅保留 1 个高光锚点忌满屏糊字", dontRuleEn: "Limit each line to one highlight and avoid crowding.",
  },
  {
    id: "marker-sketch", glyph: "✎",
    nameZh: "手绘荧光", nameEn: "Marker Sketch", shortZh: "手绘荧光", shortEn: "Sketch",
    taglineZh: "荧光笔触与折角便签", taglineEn: "Highlighter strokes and folded notes",
    defaultPaletteId: "freeform-wealth-canvas", motionProfile: "editorial-paper",
    sfxAffinity: "whoosh", shotcraftTheme: "editorial-paper",
    jianyingHintZh: "荧光笔涂抹、红圈与便签折角", jianyingHintEn: "Use marker strokes, red circles and folded sticky notes.",
    dontRuleZh: "保持白板呼吸留白忌堆重阴影", dontRuleEn: "Leave space on the board and avoid heavy shadows.",
  },
  {
    id: "cyber-hud", glyph: "⬡",
    nameZh: "赛博极客", nameEn: "Cyber Tech", shortZh: "赛博极客", shortEn: "Cyber",
    taglineZh: "等宽终端字与精细标尺", taglineEn: "Terminal type and precise scales",
    defaultPaletteId: "cyber-graphite", motionProfile: "steady-data",
    sfxAffinity: "ding", shotcraftTheme: "slate-pro",
    jianyingHintZh: "终端等宽字、差异高亮与清晰标尺", jianyingHintEn: "Highlight changes with monospaced type and clear scales.",
    dontRuleZh: "禁用紫粉廉价外发光与全屏毛玻璃", dontRuleEn: "Avoid purple or pink glows and full-screen frosted glass.",
  },
  {
    id: "retro-archive", glyph: "▣",
    nameZh: "复古档案", nameEn: "Retro Archive", shortZh: "复古档案", shortEn: "Archive",
    taglineZh: "报刊剪影、胶片与印章", taglineEn: "Press clippings, film and stamps",
    defaultPaletteId: "pal2-retro-magazine", motionProfile: "punch-kpi",
    sfxAffinity: "impact-boom", shotcraftTheme: "editorial-paper",
    jianyingHintZh: "报刊剪报、胶片时间码与朱砂印章落款", jianyingHintEn: "Combine news clippings, film timecodes and red seals.",
    dontRuleZh: "禁用高饱和电光荧光色", dontRuleEn: "Avoid saturated neon colors.",
  },
  {
    id: "social-ui", glyph: "◫",
    nameZh: "社媒卡片", nameEn: "Social Card", shortZh: "社媒卡片", shortEn: "Social",
    taglineZh: "手机通知与对话气泡", taglineEn: "Mobile alerts and chat bubbles",
    defaultPaletteId: "pal3-xiaohongshu-cream-apricot", motionProfile: "crisp-sticker",
    sfxAffinity: "pop", shotcraftTheme: "editorial-paper",
    jianyingHintZh: "手机通知、对话气泡与好物卡片质感", jianyingHintEn: "Use phone notifications, chat bubbles and product cards.",
    dontRuleZh: "保持口语轻快感并避开平台底栏安全区", dontRuleEn: "Keep the tone conversational and clear the bottom navigation area.",
  },
  {
    id: "minimal-clean", glyph: "○",
    nameZh: "极简留白", nameEn: "Minimal Clean", shortZh: "极简留白", shortEn: "Minimal",
    taglineZh: "瑞士网格与疏朗留白", taglineEn: "Swiss grids and generous space",
    defaultPaletteId: "wireframe-neutral", motionProfile: "calm-risk",
    sfxAffinity: "whoosh", shotcraftTheme: "slate-pro",
    jianyingHintZh: "瑞士极简网格、清晰步进与克制留白", jianyingHintEn: "Use a Swiss grid with clear steps and restrained spacing.",
    dontRuleZh: "严禁多余装饰纹样与重阴影", dontRuleEn: "Avoid extra patterns and heavy shadows.",
  },
];

export const STYLE_ELEMENT_MAP: Readonly<Record<StyleElementId, StyleElementSpec>> =
  Object.fromEntries(STYLE_ELEMENTS.map(style => [style.id, style])) as Record<StyleElementId, StyleElementSpec>;

export function formatStyleDirective(styleId: StyleElementId, lang: Lang): string {
  const style = STYLE_ELEMENT_MAP[styleId];
  const name = lang === "zh" ? style.nameZh : style.nameEn;
  const label = lang === "zh" ? "整片风格: " : "Video Style: ";
  const fields = [name, "style:" + styleId, "palette:" + style.defaultPaletteId,
    "motion:" + style.motionProfile, "shotcraft:" + style.shotcraftTheme];
  // Long palette IDs can exhaust the 119-character budget. Preserve every ID and the full name.
  const full = "[" + label + fields.join(" | ") + "]";
  if (full.length < 120) return full;
  const compact = fields.join("|");
  return "[" + (label.length + compact.length + 2 < 120 ? label : "") + compact + "]";
}

// First match wins within each domain. Use source fields so locale and search aliases cannot change the classification.
export function styleElementOf(item: CatalogItem): StyleElementId {
  const name = item.nameZh;
  if ("mode" in item) {
    if (item.mode === "wireframe" || /蓝图灰|极简北欧|瑞士极简|雪松灰|洁净蓝|清爽对比|薄荷仪表|森绿陶土|海盐蓝|清新教育/.test(name)) return "minimal-clean";
    if (/活力紫黄|电光柠黄|电竞紫电|赛车竞速|硬核科普灰橙|清新果茶柠檬|晚秋枫叶橙/.test(name)) return "variety-pop";
    if (/无界财富白板|抹茶纸刊|苔藓绿办公|暖阳书房|健康轻食牛油果/.test(name)) return "marker-sketch";
    if (/金融|黑金|曜石|港险|华尔街墨绿|深蓝冷静|法律|珠宝|暗夜琥珀(?!电影)/.test(name) ||
        (item.mode === "dark" && /finance|obsidian|blackgold|legal|wallstreet/.test(item.tags.join(" ")))) return "finance-noir";
    if (/赛博|极客|黑绿|翡翠|电蓝|钛|钴蓝图纸|ai 黑白/i.test([name, ...item.tags].join(" "))) return "cyber-hud";
    if (/复古|胶片|纪录|古籍|牛皮纸|敦煌|故宫|新中式|江南|黑胶|电影|人文|春节|中秋/.test(name)) return "retro-archive";
    if (/小红书|奶油|柔粉|母婴|育儿|播客|暮紫|咖啡馆/.test(name)) return "social-ui";
    return "editorial-paper";
  }
  if ("rules" in item) {
    if (/曜石|保险|宏观|年报|财经|房产|商业案例|金融/.test(name) && !/无界财富白板|人物传记/.test(name)) return "finance-noir";
    if (/无界财富白板|拆书|笔记|思维模型|干货步骤/.test(name)) return "marker-sketch";
    if (/智能|科技|软件|录屏|界面|效率工具|汽车|产品规格/.test(name)) return "cyber-hud";
    if (/历史|人物传记|时间轴/.test(name)) return "retro-archive";
    if (/探店|好物|电商|美食|播客|亲子|心理/.test(name)) return "social-ui";
    if (/爆款|热点|快评|快剪|避坑/.test(name)) return "variety-pop";
    if (/社论|书评|观点|来源|法律|年度|医疗/.test(name)) return "editorial-paper";
    return "minimal-clean";
  }
  if ("timing" in item) {
    const text = [item.id, name, item.name, item.summaryZh, ...item.tags].join(" ");
    if (/荧光|手绘|黑板|便签|撕纸|圈选|批注|白板|思维导图|清单勾选/i.test(text) && !/价格锚点/.test(text)) return "marker-sketch";
    if (/复古|报刊|胶片|电影|遮幅|邮戳|印章|档案|古籍|历史|水墨|黑胶|快门|小票/i.test(text)) return "retro-archive";
    if (/小红书|朋友圈|手机|通知|评论|直播间|点赞|订阅|热搜|好物|开箱|门店|评分|价格锚点|电商|播客|声波|地图打卡|对话气泡|推文|上滑/i.test(text)) return "social-ui";
    if (/弹幕|吐槽|高能|预警|爆点|撞色|倒计时|红蓝|对垒|领奖台|反转|避坑|误区|拍桌|重击|震撼|暴击|快闪|轮播翻转|色块|问号弹跳|PK/i.test(text)) return "variety-pop";
    if (/scene-ai|scene-screen|赛博|极客|霓虹|故障|代码|终端|光标|网页|快捷键|智能体|知识图谱|跑分|算力|模型|激光|雷达|像素|扫描线|架构|磨砂|上下文容量|输入输出|技能树|规格对照/i.test(text)) return "cyber-hud";
    if (/scene-finance|scene-insurance|财经|金融|宏观|财报|利率|资金|保单|回本|费率|收益|现金|分红|估值|K线|瀑布|散点|仪表|柱状|折线|面积图|环形|温度计|剪刀差|核心数字|涨跌|通胀|定价|漏斗|留存|商业飞轮|产业链|占比|指标|蝴蝶对比|销量/i.test(text)) return "finance-noir";
    if (/杂志|暖纸|社论|引语|金句|出处|权威|词典|履历|讲者|访谈|摘录|类比|人物|三栏|画中画|深度思考|书评|法条|翻页|标题|字幕|结论|冰山|维恩|金字塔|里程碑|跑马灯|铭牌/i.test(text)) return "editorial-paper";
    return "minimal-clean";
  }
  const text = [item.id, name, item.descriptionZh, item.scenario, ...item.tags].join(" ");
  if ("fontRole" in item) {
    const { decoration } = item.textStyle;
    if (["highlight", "circle", "torn"].includes(decoration) || /荧光|手绘|便签|笔记|圈选/.test(text)) return "marker-sketch";
    if (decoration === "stamp" || /复古|报刊|档案|古人|历史|印章|题跋|非遗|书摘|法条|展签|票根|胶片|明信片|国风/.test(text)) return "retro-archive";
    if (decoration === "alert" || decoration === "strike" || /弹幕|吐槽|综艺|笑声|崩溃|高能|爆点|反转|真香|热搜|避坑|红线|警报|秒杀|震撼|开场|悬念/.test(text)) return "variety-pop";
    if (/代码|终端|命令|快捷键|录屏|跑分|算力|提示词|科技|数码|续航|充电|芯片|工作流|磨砂玻璃|赛博|智能|参数|规格|版本更新/.test(text)) return "cyber-hud";
    if (decoration === "bubble" || /小红书|评论区|气泡|好物|探店|开箱|种草|价格|促销|折扣|下单|闭眼入|好评|萌宠|亲子|打卡|双人对话|关注|订阅|三连|生活/.test(text)) return "social-ui";
    if (item.family === "numeric" || /黑金|财报|营收|毛利|利率|收益|现金价值|月供|保费|费率|薪|预算|成本|房价|涨跌|金融|指标|免责|条款|合规|保单|税/.test(text)) return "finance-noir";
    if (item.fontRole === "editorial" || decoration === "quote" || /杂志|专栏|社论|旁白|引语|金句|出处|注脚|播客|访谈|书评|深度|观点|结论|复盘|原理|权威/.test(text)) return "editorial-paper";
  } else {
    if (/手绘|荧光|涂鸦|笔记|回形针|批注|便签|圈选|下划线|双笔|红圈|套索|划重点|错题|撕纸/.test(text)) return "marker-sketch";
    if (/印章|火漆|报纸|剪报|折角|博物馆|展品|画廊|铭牌|非遗|祥云|匠心|胶片|相机|取景框|卷轴|档案|法槌|邮票|明信片|登机牌|书签/.test(text)) return "retro-archive";
    if (/高能|红牌|预警|警示|避雷|惊叹|拍桌|爆款|火苗|热搜|吃瓜|反转|闪电|灵魂拷问|红黑榜|暴击|热卖|燃脂|雷区|弹幕/.test(text)) return "variety-pop";
    if (/拆机|螺丝刀|电量|续航|速度表|提示词|思维导图|终端|代码|科技|像素|雷达|光标|准星|扫描|工具|参数|键盘|快捷键|版本|火箭|细节特写/.test(text)) return "cyber-hud";
    if (/评论|气泡|关注|收藏|好物|价格|优惠|书桌|耳机|播客|探店|打卡|指南针|坐标|幕后|点赞|三连|星级|猫爪|礼盒|开箱|回购|麦克风|招牌/.test(text)) return "social-ui";
    if (item.family === "numeric" || /审计|财务|计算器|涨跌|金融|财富|收益|免责|权威|认证|奖杯|勋章|榜单|红章|风险|钱袋|公式|商业飞轮|官方|皇冠|性价比|决策/.test(text)) return "finance-noir";
    if (/放大镜|括号|聚焦|聚光|材质|细节|深度复盘|展板|专栏|书评|引语|编辑|职场|报头|引用|校对|锦囊|灵感|灯泡|治愈|干货/.test(text)) return "editorial-paper";
  }
  return "minimal-clean";
}
