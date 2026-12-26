import type { AspectRatioHint, MediaKind } from "./types.js";

export const VIDEO_EXTENSIONS = new Set<string>([".mp4", ".mov", ".mkv"]);
export const IMAGE_EXTENSIONS = new Set<string>([".png", ".jpg", ".jpeg", ".webp"]);

export const SUPPORTED_MEDIA_EXTENSIONS = new Set<string>([
  ...VIDEO_EXTENSIONS,
  ...IMAGE_EXTENSIONS,
]);

export function classifyMediaExtension(ext: string): MediaKind | null {
  const lower = ext.toLowerCase();
  if (VIDEO_EXTENSIONS.has(lower)) return "video";
  if (IMAGE_EXTENSIONS.has(lower)) return "image";
  return null;
}

export function normalizeRelativePath(input: string): string {
  return input
    .replace(/\\/g, "/")
    .replace(/^\.\/+/, "")
    .replace(/^\/+/, "")
    .replace(/\/+/g, "/");
}

/**
 * Built-in creator lexicon prioritized for finance/insurance explainers and AI creator workflows.
 * Sorted by descending length at runtime for deterministic longest-match segmentation.
 */
const RAW_ZH_LEXICON: readonly string[] = [
  // Finance / Insurance / Hong Kong / Medical / Family
  "商务谈判",
  "维多利亚港",
  "摩天大楼",
  "养老社区",
  "银行金库",
  "基准测试",
  "数据中心",
  "家庭聚餐",
  "医院走廊",
  "港险理赔",
  "分红演示",
  "会议室",
  "写字楼",
  "咖啡厅",
  "救护车",
  "手术室",
  "急诊室",
  "体检中心",
  "香港中环",
  "陆家嘴",
  "华尔街",
  "交易所",
  "笔记本",
  "浏览器",
  "工作流",
  "命令行",
  "大模型",
  "智能体",
  "机器人",
  "冷色调",
  "暖色调",
  "高级感",
  "慢动作",
  "画中画",
  "医院",
  "病房",
  "急诊",
  "诊所",
  "手术",
  "医生",
  "护士",
  "医药",
  "医疗",
  "健康",
  "体检",
  "重疾",
  "康复",
  "港险",
  "保险",
  "保单",
  "理赔",
  "分红",
  "储蓄",
  "复利",
  "收益",
  "理财",
  "财富",
  "资产",
  "合同",
  "签字",
  "签署",
  "签约",
  "商务",
  "谈判",
  "会议",
  "握手",
  "合作",
  "客户",
  "香港",
  "中环",
  "金融",
  "银行",
  "现金",
  "钞票",
  "港币",
  "美元",
  "股市",
  "大盘",
  "图表",
  "家庭",
  "亲子",
  "夫妻",
  "孩子",
  "教育",
  "留学",
  "大学",
  "养老",
  "退休",
  "老人",
  "房产",
  "豪宅",
  "焦虑",
  "压力",
  "加班",
  "办公室",
  "职场",
  "城市",
  "夜景",
  "航拍",
  "车流",
  "人群",
  "走廊",
  "大厅",
  // AI / Tech / Product Screen Recording
  "算力",
  "服务器",
  "机房",
  "芯片",
  "显卡",
  "代码",
  "编程",
  "开发",
  "终端",
  "录屏",
  "屏幕",
  "界面",
  "评测",
  "跑分",
  "对比",
  "参数",
  "手机",
  "网页",
  "桌面",
  "键盘",
  "科技",
  "未来",
  "开源",
  "模型",
  // Framing / Style
  "竖屏",
  "横屏",
  "方形",
  "空镜",
  "特写",
  "分屏",
  "延时",
  "字幕",
  "水印",
];

const ZH_LEXICON_SORTED: readonly string[] = [...new Set(RAW_ZH_LEXICON)].sort(
  (a, b) => b.length - a.length,
);

const ZH_STOP_TERMS = new Set<string>([
  "的",
  "了",
  "和",
  "与",
  "在",
  "中",
  "上",
  "下",
  "里",
  "场景",
  "画面",
  "素材",
  "片段",
  "视频",
  "图片",
  "照片",
  "镜头",
  "背景",
  "相关",
  "需要",
  "一段",
  "一个",
  "优先",
]);

const EN_STOP_WORDS = new Set<string>([
  "the",
  "and",
  "for",
  "with",
  "from",
  "clip",
  "video",
  "footage",
  "asset",
  "file",
  "copy",
  "final",
  "new",
  "raw",
  "edit",
  "v1",
  "v2",
  "v3",
  "hd",
  "fhd",
  "uhd",
  "mov",
  "mp4",
  "mkv",
  "png",
  "jpg",
  "jpeg",
  "webp",
  "img",
  "vid",
  "dsc",
  "mvi",
  "scene",
  "shot",
]);

/**
 * Bidirectional / hypernym semantic expansions for fast zero-LLM recall.
 */
const SEMANTIC_EXPANSIONS: Record<string, readonly string[]> = {
  // Medical / Hospital / Claims
  医院: ["医疗", "理赔", "健康"],
  病房: ["医院", "医疗", "理赔", "重疾"],
  急诊: ["医院", "医疗", "理赔", "重疾"],
  急诊室: ["急诊", "医院", "医疗", "理赔"],
  诊所: ["医院", "医疗", "健康"],
  手术: ["医院", "医疗", "重疾", "理赔"],
  手术室: ["手术", "医院", "医疗", "重疾"],
  医生: ["医院", "医疗", "健康"],
  护士: ["医院", "医疗"],
  救护车: ["医院", "急诊", "医疗", "理赔"],
  医院走廊: ["医院", "走廊", "医疗", "空镜"],
  医疗: ["医院", "健康", "理赔"],
  重疾: ["医疗", "医院", "保险", "理赔"],

  // Finance / Insurance / Business
  港险: ["保险", "香港", "金融", "理财"],
  港险理赔: ["港险", "保险", "理赔", "医疗", "香港"],
  保险: ["保单", "理赔", "保障", "金融"],
  保单: ["保险", "港险", "合同", "理赔"],
  理赔: ["保险", "港险", "医疗", "医院"],
  分红: ["港险", "保险", "收益", "理财"],
  储蓄: ["理财", "财富", "金融", "养老"],
  复利: ["收益", "理财", "金融", "图表"],
  收益: ["理财", "金融", "财富", "图表"],
  香港: ["港险", "中环", "金融", "城市"],
  中环: ["香港", "港险", "金融", "写字楼"],
  香港中环: ["香港", "中环", "港险", "金融", "写字楼"],
  维多利亚港: ["香港", "港险", "城市", "夜景", "航拍"],
  商务谈判: ["商务", "谈判", "会议室", "合作", "签字"],
  谈判: ["商务", "会议室", "合作"],
  会议室: ["商务", "谈判", "会议", "办公室"],
  会议: ["商务", "会议室", "办公室"],
  握手: ["商务", "合作", "谈判", "签字"],
  签字: ["合同", "保单", "商务", "合作"],
  签署: ["签字", "合同", "保单", "商务"],
  签约: ["签字", "合同", "商务", "合作"],
  合同: ["保单", "签字", "商务", "法律"],
  写字楼: ["金融", "商务", "办公室", "城市"],
  摩天大楼: ["写字楼", "金融", "城市", "香港"],
  金融: ["银行", "理财", "财富", "写字楼"],
  银行: ["金融", "财富", "现金", "理财"],
  现金: ["钞票", "财富", "金融", "理财"],
  钞票: ["现金", "财富", "金融"],
  股市: ["金融", "图表", "收益", "理财"],
  k线: ["股市", "图表", "金融", "收益"],

  // Family / Retirement / Education
  家庭: ["亲子", "保障", "生活"],
  家庭聚餐: ["家庭", "亲子", "暖色调"],
  亲子: ["家庭", "孩子", "教育"],
  孩子: ["家庭", "亲子", "教育"],
  教育: ["留学", "大学", "孩子", "家庭"],
  留学: ["教育", "大学", "金融", "储蓄"],
  养老: ["退休", "老人", "储蓄", "保障"],
  养老社区: ["养老", "退休", "老人", "医疗"],
  退休: ["养老", "老人", "储蓄", "理财"],
  老人: ["养老", "退休", "家庭", "医疗"],

  // AI / Tech / Creator Workflows
  ai: ["大模型", "科技", "算力", "智能体"],
  大模型: ["ai", "算力", "科技", "模型"],
  智能体: ["ai", "工作流", "大模型", "科技"],
  agent: ["ai", "智能体", "工作流", "大模型"],
  算力: ["数据中心", "服务器", "机房", "gpu", "ai", "科技"],
  数据中心: ["算力", "服务器", "机房", "ai", "科技"],
  服务器: ["数据中心", "算力", "机房", "科技"],
  机房: ["服务器", "数据中心", "算力", "科技"],
  芯片: ["gpu", "算力", "科技", "硬件"],
  gpu: ["芯片", "算力", "数据中心", "ai"],
  代码: ["编程", "开发", "终端", "科技"],
  编程: ["代码", "开发", "终端", "科技"],
  终端: ["代码", "编程", "命令行", "录屏"],
  命令行: ["终端", "代码", "编程"],
  录屏: ["屏幕", "界面", "演示", "网页", "手机"],
  跑分: ["基准测试", "评测", "对比", "图表"],
  基准测试: ["跑分", "评测", "对比", "ai"],
  评测: ["对比", "跑分", "参数", "录屏"],
  工作流: ["ai", "智能体", "录屏", "效率"],
  手机: ["录屏", "竖屏", "界面", "移动端"],
  网页: ["浏览器", "录屏", "界面"],
  浏览器: ["网页", "录屏", "界面"],
  机器人: ["ai", "科技", "未来"],

  // English -> Chinese semantic bridges
  hospital: ["医院", "医疗", "理赔"],
  ward: ["病房", "医院", "医疗", "理赔"],
  clinic: ["诊所", "医院", "医疗"],
  medical: ["医疗", "医院", "健康", "理赔"],
  emergency: ["急诊", "医院", "医疗"],
  insurance: ["保险", "港险", "保单", "理赔"],
  claim: ["理赔", "保险", "保单"],
  policy: ["保单", "保险", "合同"],
  business: ["商务", "写字楼", "金融"],
  negotiation: ["谈判", "商务", "商务谈判", "会议室"],
  meeting: ["会议室", "会议", "商务", "谈判"],
  handshake: ["握手", "商务", "合作", "签字"],
  contract: ["合同", "签字", "保单", "商务"],
  signing: ["签字", "签署", "合同", "商务"],
  finance: ["金融", "理财", "财富", "银行"],
  hongkong: ["香港", "港险", "中环", "金融"],
  central: ["中环", "香港", "金融", "写字楼"],
  skyscraper: ["摩天大楼", "写字楼", "金融", "城市"],
  office: ["办公室", "写字楼", "商务"],
  family: ["家庭", "亲子", "保障"],
  retirement: ["退休", "养老", "老人"],
  elderly: ["老人", "养老", "退休"],
  education: ["教育", "留学", "孩子"],
  server: ["服务器", "机房", "数据中心", "算力"],
  datacenter: ["数据中心", "服务器", "算力", "ai"],
  compute: ["算力", "数据中心", "gpu", "ai"],
  chip: ["芯片", "gpu", "算力", "科技"],
  code: ["代码", "编程", "终端"],
  coding: ["编程", "代码", "开发", "终端"],
  terminal: ["终端", "命令行", "代码", "录屏"],
  screen: ["屏幕", "录屏", "界面"],
  recording: ["录屏", "屏幕"],
  workflow: ["工作流", "ai", "智能体"],
  benchmark: ["基准测试", "跑分", "评测", "对比"],
  mobile: ["手机", "竖屏", "录屏"],
  phone: ["手机", "竖屏", "录屏"],
  web: ["网页", "浏览器", "录屏"],
  browser: ["浏览器", "网页", "录屏"],
  city: ["城市", "夜景", "写字楼"],
  night: ["夜景", "城市"],
  aerial: ["航拍", "城市", "空镜"],
  drone: ["航拍", "城市", "空镜"],
};

export const DOMAIN_BOOST_TAGS: Record<string, readonly string[]> = {
  "finance-insurance": [
    "金融",
    "保险",
    "港险",
    "保单",
    "理赔",
    "医院",
    "医疗",
    "香港",
    "中环",
    "商务",
    "谈判",
    "签字",
    "合同",
    "养老",
    "家庭",
    "写字楼",
    "财富",
  ],
  "ai-creator": [
    "ai",
    "大模型",
    "算力",
    "数据中心",
    "服务器",
    "芯片",
    "gpu",
    "代码",
    "终端",
    "录屏",
    "工作流",
    "评测",
    "跑分",
    "基准测试",
    "手机",
    "网页",
    "科技",
  ],
};

function isPureNoiseToken(token: string): boolean {
  if (!token) return true;
  if (/^\d+$/.test(token)) return true;
  if (/^0*\d+[a-z]?$/i.test(token) && token.toLowerCase() !== "4k" && token.toLowerCase() !== "8k") {
    return true;
  }
  if (/^(img|vid|clip|shot|dsc|mvi|mov|rec|cam)\d+$/i.test(token)) return true;
  return false;
}

/**
 * Segment a continuous Chinese (CJK) span using dictionary hits + compound fallback.
 */
function segmentChineseSpan(span: string): string[] {
  const hits: string[] = [];
  const covered = new Array<boolean>(span.length).fill(false);

  // Pass 1: find all known lexicon terms inside the span (longest first)
  for (const term of ZH_LEXICON_SORTED) {
    let idx = span.indexOf(term);
    while (idx !== -1) {
      if (!ZH_STOP_TERMS.has(term)) {
        hits.push(term);
      }
      for (let i = idx; i < idx + term.length; i++) {
        covered[i] = true;
      }
      idx = span.indexOf(term, idx + 1);
    }
  }

  // Pass 2: collect uncovered CJK fragments so unknown user folder/file names still match
  let buf = "";
  const flushBuf = () => {
    if (buf.length >= 2 && !ZH_STOP_TERMS.has(buf)) {
      hits.push(buf);
    }
    buf = "";
  };
  for (let i = 0; i < span.length; i++) {
    if (!covered[i]) {
      buf += span[i];
    } else {
      flushBuf();
    }
  }
  flushBuf();

  // If the entire span is short and not a stop term, preserve it as a direct token when no exact hit matched it
  if (span.length >= 2 && span.length <= 6 && !ZH_STOP_TERMS.has(span) && !hits.includes(span)) {
    // Only keep whole span if it doesn't contain stop terms like "场景" at the end
    const endsWithStop = [...ZH_STOP_TERMS].some((s) => s.length >= 2 && span.endsWith(s));
    if (!endsWithStop && hits.length === 0) {
      hits.push(span);
    }
  }

  return hits;
}

/**
 * Extract clean bilingual tokens from any free-form text, path segment, or filename.
 */
export function extractRawTokensFromText(text: string): string[] {
  const tokens: string[] = [];
  const seen = new Set<string>();
  const push = (t: string) => {
    const cleaned = t.trim().toLowerCase();
    if (!cleaned || isPureNoiseToken(cleaned)) return;
    if (EN_STOP_WORDS.has(cleaned) || ZH_STOP_TERMS.has(cleaned)) return;
    if (!seen.has(cleaned)) {
      seen.add(cleaned);
      tokens.push(cleaned);
    }
  };

  // Split camelCase ASCII words first (e.g. "HospitalWard" -> "Hospital Ward")
  const splitCamel = text.replace(/([a-z])([A-Z])/g, "$1 $2");
  // Split on path separators, punctuation, whitespace
  const chunks = splitCamel.split(/[/\\_\-\s.,;:!?()[\]{}【】（）《》"'|]+/);

  for (const rawChunk of chunks) {
    if (!rawChunk) continue;
    // Extract contiguous CJK sequences and ASCII/alphanumeric sequences separately
    const parts = rawChunk.match(/[\u4e00-\u9fff]+|[a-zA-Z0-9]+/g);
    if (!parts) continue;

    for (const part of parts) {
      if (/^[\u4e00-\u9fff]+$/.test(part)) {
        const zhTokens = segmentChineseSpan(part);
        for (const z of zhTokens) push(z);
      } else {
        // Handle tokens like "k线" handled below or pure ASCII like "9x16", "4k", "hospital"
        const lower = part.toLowerCase();
        if (lower.length >= 2) {
          push(lower);
        }
      }
    }

    // Special mixed pattern like "K线" / "k线"
    if (/k线/i.test(rawChunk)) {
      push("k线");
    }
  }

  return tokens;
}

/**
 * Expand raw tokens with deterministic semantic synonyms / hypernyms.
 */
export function expandSemanticTags(rawTokens: readonly string[]): string[] {
  const tags: string[] = [];
  const seen = new Set<string>();
  const add = (t: string) => {
    const norm = t.trim().toLowerCase();
    if (!norm || seen.has(norm)) return;
    seen.add(norm);
    tags.push(norm);
  };

  for (const token of rawTokens) {
    add(token);
  }
  for (const token of rawTokens) {
    const expanded = SEMANTIC_EXPANSIONS[token];
    if (expanded) {
      for (const syn of expanded) {
        add(syn);
      }
    }
  }

  return tags;
}

/**
 * Extract directory segments, raw tokens, semantic tags, and aspect ratio hint from a relative media path.
 */
export function extractPathSemantics(relativePath: string): {
  directorySegments: string[];
  fileName: string;
  rawTokens: string[];
  tags: string[];
  inferredAspectRatio: AspectRatioHint;
} {
  const normalized = normalizeRelativePath(relativePath);
  const segments = normalized.split("/").filter(Boolean);
  const fileName = segments.length > 0 ? segments[segments.length - 1]! : normalized;
  const directorySegments = segments.slice(0, -1);
  const dotIdx = fileName.lastIndexOf(".");
  const stem = dotIdx > 0 ? fileName.slice(0, dotIdx) : fileName;

  const rawTokens: string[] = [];
  const seen = new Set<string>();
  const appendTokens = (src: string) => {
    for (const tok of extractRawTokensFromText(src)) {
      if (!seen.has(tok)) {
        seen.add(tok);
        rawTokens.push(tok);
      }
    }
  };

  for (const dir of directorySegments) {
    appendTokens(dir);
  }
  appendTokens(stem);

  const tags = expandSemanticTags(rawTokens);
  const inferredAspectRatio = inferAspectRatioFromText(normalized);

  return {
    directorySegments,
    fileName,
    rawTokens,
    tags,
    inferredAspectRatio,
  };
}

export function inferAspectRatioFromText(text: string): AspectRatioHint {
  const lower = text.toLowerCase();
  if (
    /(?:^|[^0-9])(9[:x_-]16|1080[:x_-]1920|720[:x_-]1280|2160[:x_-]3840)(?:[^0-9]|$)/.test(lower) ||
    /(竖屏|竖版|vertical|portrait|reels|shorts)/.test(lower)
  ) {
    return "9:16";
  }
  if (
    /(?:^|[^0-9])(16[:x_-]9|1920[:x_-]1080|1280[:x_-]720|3840[:x_-]2160)(?:[^0-9]|$)/.test(lower) ||
    /(横屏|横版|landscape|horizontal|widescreen)/.test(lower)
  ) {
    return "16:9";
  }
  if (/(?:^|[^0-9])(4[:x_-]5)(?:[^0-9]|$)/.test(lower)) {
    return "4:5";
  }
  if (/(?:^|[^0-9])(1[:x_-]1|1080[:x_-]1080)(?:[^0-9]|$)/.test(lower) || /(方形|正方形|square)/.test(lower)) {
    return "1:1";
  }
  return "unknown";
}

export function classifyAspectRatioDimensions(width?: number, height?: number): AspectRatioHint {
  if (!width || !height || width <= 0 || height <= 0) return "unknown";
  const ratio = width / height;
  if (ratio <= 0.65) return "9:16";
  if (ratio > 0.65 && ratio <= 0.9) return "4:5";
  if (ratio > 0.9 && ratio <= 1.15) return "1:1";
  if (ratio >= 1.5) return "16:9";
  return ratio < 1 ? "9:16" : "16:9";
}
