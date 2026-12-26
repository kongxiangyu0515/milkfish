import { getEffectModule } from "@milkfish/catalog";
import { REGISTRY } from "@milkfish/catalog/registry";
import {
  insuranceExample,
  parseAnnotatedScript,
  planStoryboardFromScript,
} from "@milkfish/planner";
import {
  exportStoryboardJianyingPlan,
  formatTimecode,
  type CompiledStoryboard,
  type StoryboardShot,
  type StoryboardSpec,
} from "@milkfish/schema";
import { compileForPreview, nextShotId } from "./storyboard";
import { retimeShots } from "./studio";

export type WizardDomainId =
  | "finance-insurance"
  | "ai-creator"
  | "general-explainer";

export type ScriptFormat = "srt" | "annotated" | "plain";

export type LayoutMode = NonNullable<StoryboardShot["layoutMode"]>;
export type SfxHint = NonNullable<StoryboardShot["sfxHint"]>;

export interface WizardDomain {
  id: WizardDomainId;
  nameZh: string;
  nameEn: string;
  subtitle: string;
  subtitleEn: string;
  badge: string;
  badgeEn: string;
  defaultSkinId: string;
  recipeId: string;
  exampleTitle: string;
  exampleTitleEn: string;
  exampleScript: string;
}

export interface WizardSkin {
  id: string;
  paletteId: string;
  nameZh: string;
  nameEn: string;
  tag: string;
  tagEn: string;
  description: string;
  descriptionEn: string;
}

export interface ParsedScriptSegment {
  id: string;
  startMs: number;
  endMs: number;
  text: string;
  intent?: string;
  annotation?: string;
}

export interface EditableShotField {
  key: string;
  label: string;
  kind: "text" | "number" | "list";
  value: string;
  placeholder?: string;
  maxLength?: number;
}

export const WIZARD_SKINS: readonly WizardSkin[] = [
  {
    id: "finance-black-gold",
    paletteId: "noir-amber",
    nameZh: "金融黑金",
    nameEn: "Finance Obsidian Gold",
    tag: "高质感暗底",
    tagEn: "Dark Luxury",
    description: "沉稳黑底配琥珀金高亮，适合财经、港险与宏观拆解",
    descriptionEn: "Deep obsidian backdrop with amber-gold highlights for finance and macro explainers",
  },
  {
    id: "pro-white-blue",
    paletteId: "wireframe-neutral",
    nameZh: "瓷白蓝",
    nameEn: "Porcelain Cobalt",
    tag: "专业白蓝",
    tagEn: "Clean Studio",
    description: "纯净冷白配克制钴蓝，适合专业科普、评测与白板讲解",
    descriptionEn: "Crisp ceramic white with cobalt accents for explainers, reviews, and walk-throughs",
  },
  {
    id: "editorial-warm-gold",
    paletteId: "matcha-editorial",
    nameZh: "杂志暖金",
    nameEn: "Editorial Warm Gold",
    tag: "编辑部纸感",
    tagEn: "Editorial Paper",
    description: "温润纸色配暖金与森绿，适合深度观点与人物访谈",
    descriptionEn: "Warm editorial paper with amber and pine accents for essays and interviews",
  },
  {
    id: "ai-geek-slate",
    paletteId: "cyber-graphite",
    nameZh: "AI 极客深灰",
    nameEn: "AI Cyber Graphite",
    tag: "科技对比度",
    tagEn: "Tech Contrast",
    description: "石墨深灰配青蓝电紫，适合 AI 工具评测、跑分与代码演示",
    descriptionEn: "Graphite slate with cyan and violet accents for AI benchmarks and code demos",
  },
] as const;

export const FINANCE_PLAIN_EXAMPLE = [
  "你看懂这张港险演示表了吗？先别只看表面数字！",
  "这份模拟表里，30年预期收益写着 6.49%，但很多人忽略了背后结构。",
  "我们拆开看四个关键节点：30年预期 6.49%、第20年累计 12万、第30年累计 28万、回本时间在第9年。",
  "用三个生活比喻就能听懂：保证收益像每月工资固定发，年度分红像年终奖发了就落袋，终期分红像股票会波动回撤。",
  "记住三条避坑原则：先看保证部分、再核回本年份、最后评估长期持有能力。",
].join("\n");

export const AI_CREATOR_EXAMPLE = [
  "同样写一个短视频剪辑 Agent，为什么新版速度直接快了 3 倍？",
  "实测下来，新版多智能体并行管线让单条视频出片耗时下降 68%。",
  "我们把三款主流模型拉到推理与代码两个真实任务上跑分对比，差距非常明显。",
  "整个工作流分成四步：口播拆句、自动匹配分镜、本地实时预览、一键出片交付。",
  "打开网页工作台就能直接微调布局和音效，连一行命令行都不用背。",
  "最后总结三点建议：高频口播先定视觉皮肤、关键数据用卡片呈现、定稿前打开 9:16 安全区检查。",
].join("\n");

export const GENERAL_EXPLAINER_EXAMPLE = [
  "为什么同样讲一个知识点，有的视频完播率能做到 55% 以上？",
  "核心秘诀在于每 3 到 5 秒给观众一个清晰的视觉锚点，把抽象观点变成一眼看懂的结构。",
  "误区是堆满花哨特效；事实是克制留白加精准重点词，反而更能留住注意力。",
  "按这三个步骤来做：先抛反常识问题、再用数字和对比举证、最后给三点可执行总结。",
].join("\n");

export const SRT_EXAMPLE = [
  "1",
  "00:00:00,000 --> 00:00:02,400",
  "你看懂这张港险演示表了吗？先别只看数字！",
  "",
  "2",
  "00:00:02,400 --> 00:00:05,200",
  "这份模拟表中，30年预期收益是 6.49%。",
  "",
  "3",
  "00:00:05,200 --> 00:00:10,000",
  "再看关键节点：30年预期 6.49%、第20年累计 12万、第30年累计 28万、回本时间第9年。",
  "",
  "4",
  "00:00:10,000 --> 00:00:15,800",
  "用三个比喻拆解分红：保证收益像工资固定保证，年度分红像年终奖落袋，终期分红像股票波动可回撤。",
].join("\n");

export const WIZARD_DOMAINS: readonly WizardDomain[] = [
  {
    id: "finance-insurance",
    nameZh: "金融保险口播",
    nameEn: "Finance & Insurance",
    subtitle: "收益拆解 · 回本节点 · 类比解释 · 避坑提示",
    subtitleEn: "Yield breakdown · Payback · Analogies · Risk notes",
    badge: "爆款口播",
    badgeEn: "Finance",
    defaultSkinId: "finance-black-gold",
    recipeId: "insurance-talk",
    exampleTitle: "港险分红演示表拆解",
    exampleTitleEn: "Insurance Dividend Breakdown",
    exampleScript: FINANCE_PLAIN_EXAMPLE,
  },
  {
    id: "ai-creator",
    nameZh: "AI 自媒体测评",
    nameEn: "AI & Tech Reviews",
    subtitle: "模型跑分 · 流程链路 · 界面聚光 · 三点总结",
    subtitleEn: "Benchmarks · Pipelines · UI spotlight · Takeaways",
    badge: "科技测评",
    badgeEn: "AI & Tech",
    defaultSkinId: "ai-geek-slate",
    recipeId: "screen-walk",
    exampleTitle: "AI 剪辑工作流实测",
    exampleTitleEn: "AI Editing Workflow Review",
    exampleScript: AI_CREATOR_EXAMPLE,
  },
  {
    id: "general-explainer",
    nameZh: "通用知识科普",
    nameEn: "General Explainer",
    subtitle: "开场钩子 · 误区反转 · 数据举证 · 清单总结",
    subtitleEn: "Hook · Myth vs Fact · Proof · Checklist",
    badge: "知识干货",
    badgeEn: "Explainer",
    defaultSkinId: "pro-white-blue",
    recipeId: "evidence-first",
    exampleTitle: "高完播口播结构拆解",
    exampleTitleEn: "High-Retention Video Structure",
    exampleScript: GENERAL_EXPLAINER_EXAMPLE,
  },
] as const;

export const LAYOUT_OPTIONS: readonly {
  value: LayoutMode;
  label: string;
  labelEn: string;
  short: string;
  shortEn: string;
  hint: string;
  hintEn: string;
}[] = [
  { value: "overlay", label: "画面叠层", labelEn: "Overlay", short: "叠层", shortEn: "Overlay", hint: "直接叠在原视频上方", hintEn: "Overlay directly over source video" },
  { value: "pip-br", label: "人物右下小窗", labelEn: "Host Bottom-Right", short: "人物小窗", shortEn: "PiP BR", hint: "主画面展示数据，口播人在右下角", hintEn: "Full-frame graphic with presenter bottom-right" },
  { value: "pip-bl", label: "人物左下小窗", labelEn: "Host Bottom-Left", short: "左下小窗", shortEn: "PiP BL", hint: "主画面展示数据，口播人在左下角", hintEn: "Full-frame graphic with presenter bottom-left" },
  { value: "split", label: "左右分屏", labelEn: "Split Screen", short: "左右分屏", shortEn: "Split", hint: "左侧信息卡片，右侧口播人物", hintEn: "Info card on the left, presenter on the right" },
  { value: "full-card", label: "全屏数据页", labelEn: "Full-Screen Card", short: "全屏数据页", shortEn: "Full Card", hint: "全屏切换为高级信息图表页", hintEn: "Full-screen infographic card" },
] as const;

export const SFX_OPTIONS: readonly {
  value: SfxHint | "";
  label: string;
  labelEn: string;
  badge: string;
  badgeEn: string;
}[] = [
  { value: "impact-boom", label: "重击", labelEn: "Impact", badge: "重击", badgeEn: "Impact" },
  { value: "ding", label: "叮", labelEn: "Ding", badge: "叮", badgeEn: "Ding" },
  { value: "whoosh", label: "嗖", labelEn: "Whoosh", badge: "嗖", badgeEn: "Whoosh" },
  { value: "pop", label: "啵", labelEn: "Pop", badge: "啵", badgeEn: "Pop" },
  { value: "", label: "无音效", labelEn: "None", badge: "静音", badgeEn: "Muted" },
] as const;

export function layoutLabel(mode?: LayoutMode, lang: "zh" | "en" = "zh") {
  const item = LAYOUT_OPTIONS.find((opt) => opt.value === mode);
  if (lang === "en") return item?.shortEn ?? "Overlay";
  return item?.short ?? "叠层";
}

export function sfxLabel(sfx?: SfxHint, lang: "zh" | "en" = "zh") {
  const item = SFX_OPTIONS.find((opt) => opt.value === sfx);
  if (lang === "en") return item?.badgeEn ?? "Muted";
  return item?.badge ?? "静音";
}

export function detectAspectRatioFromVideo(
  width: number,
  height: number,
): StoryboardSpec["aspectRatio"] {
  if (
    !Number.isFinite(width) ||
    !Number.isFinite(height) ||
    width <= 0 ||
    height <= 0
  ) {
    return "9:16";
  }
  const ratio = width / height;
  if (ratio < 0.82) return "9:16";
  if (ratio > 1.22) return "16:9";
  return "1:1";
}

const SRT_TIME_RE =
  /(\d{1,2}):(\d{2}):(\d{2})[,.](\d{1,3})\s*-->\s*(\d{1,2}):(\d{2}):(\d{2})[,.](\d{1,3})/;
const ANNOTATED_LINE_RE =
  /^(\d+)\s*-\s*(\d+)\s+([a-z]+)\s+(.+?)(?:\s+\/\/\s+(.+))?$/;

export function detectScriptFormat(source: string): ScriptFormat {
  const trimmed = source.trim();
  if (!trimmed) return "plain";
  if (SRT_TIME_RE.test(trimmed)) return "srt";
  const lines = trimmed
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  if (lines.length > 0 && lines.every((line) => ANNOTATED_LINE_RE.test(line))) {
    return "annotated";
  }
  return "plain";
}

function srtTimestampToMs(h: string, m: string, s: string, ms: string) {
  const paddedMs = Number(ms.padEnd(3, "0").slice(0, 3));
  return (
    ((Number(h) * 60 + Number(m)) * 60 + Number(s)) * 1000 + paddedMs
  );
}

const NAMED_HTML_ENTITIES: Record<string, string> = {
  nbsp: " ",
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  mdash: "—",
  ndash: "–",
  hellip: "…",
  times: "×",
  middot: "·",
};

/** Single-pass HTML entity decoder (immune to double-decoding). */
export function decodeHtmlEntities(input: string): string {
  return input.replace(
    /&(?:#x([0-9a-fA-F]{1,6})|#(\d{1,7})|([a-zA-Z]+));/g,
    (match, hex?: string, dec?: string, named?: string) => {
      if (hex || dec) {
        const code = hex ? parseInt(hex, 16) : parseInt(dec!, 10);
        if (
          Number.isFinite(code) &&
          code >= 0x20 &&
          code <= 0x10ffff &&
          !(code >= 0xd800 && code <= 0xdfff)
        ) {
          return code === 0xa0 ? " " : String.fromCodePoint(code);
        }
        return "";
      }
      if (named) {
        const lower = named.toLowerCase();
        if (lower in NAMED_HTML_ENTITIES) return NAMED_HTML_ENTITIES[lower]!;
      }
      return match;
    },
  );
}

/**
 * Parses standard SRT subtitles into sequential non-overlapping segments.
 * Strips inline HTML/ASS formatting tags, decodes HTML entities, and skips
 * malformed blocks (e.g. missing timecodes or zero/negative duration intervals).
 */
export function parseSrtScript(source: string): ParsedScriptSegment[] {
  const blocks = source
    .replace(/^\uFEFF/, "")
    .trim()
    .split(/\r?\n\s*\r?\n+/);
  const raw: ParsedScriptSegment[] = [];
  for (const block of blocks) {
    const lines = block
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);
    const timeIndex = lines.findIndex((line) => SRT_TIME_RE.test(line));
    if (timeIndex < 0) continue;
    const match = SRT_TIME_RE.exec(lines[timeIndex]!);
    if (!match) continue;
    const startMs = srtTimestampToMs(match[1]!, match[2]!, match[3]!, match[4]!);
    const endMs = srtTimestampToMs(match[5]!, match[6]!, match[7]!, match[8]!);
    const text = decodeHtmlEntities(
      lines
        .slice(timeIndex + 1)
        .join(" ")
        .replace(/\{\\[^}]*\}/g, "")
        .replace(/<[^>]+>/g, ""),
    )
      .replace(/\s+/g, " ")
      .trim();
    if (!text || endMs <= startMs) continue;
    raw.push({
      id: "srt-" + (raw.length + 1),
      startMs,
      endMs,
      text,
    });
  }
  // Normalize non-overlapping intervals cleanly
  const normalized: ParsedScriptSegment[] = [];
  let cursor = 0;
  for (const seg of raw) {
    const startMs = Math.max(cursor, seg.startMs);
    const duration = Math.max(1500, seg.endMs - seg.startMs);
    const endMs = startMs + duration;
    normalized.push({ ...seg, startMs, endMs });
    cursor = endMs;
  }
  return normalized;
}

const MAX_PLAIN_CHUNK_CHARS = 52;
const HARD_WRAP_CHARS = 48;

function hardWrapClause(clause: string): string[] {
  const trimmed = clause.trim();
  if (!trimmed) return [];
  if (trimmed.length <= MAX_PLAIN_CHUNK_CHARS) return [trimmed];

  // First try secondary punctuation (commas, colons, enumeration marks)
  const subParts = trimmed
    .split(/(?<=[，,、：:])/)
    .map((p) => p.trim())
    .filter(Boolean);
  const packed: string[] = [];
  let buf = "";
  const flushHard = (text: string) => {
    let rest = text.trim();
    while (rest.length > MAX_PLAIN_CHUNK_CHARS) {
      let cut = HARD_WRAP_CHARS;
      // Prefer whitespace boundary for Latin/space-separated text
      const lastSpace = rest.lastIndexOf(" ", HARD_WRAP_CHARS);
      if (lastSpace >= Math.floor(HARD_WRAP_CHARS * 0.55)) {
        cut = lastSpace;
      }
      const head = rest.slice(0, cut).trim();
      if (head) packed.push(head);
      rest = rest.slice(cut).trim();
    }
    if (rest) packed.push(rest);
  };

  for (const part of subParts) {
    if (part.length > MAX_PLAIN_CHUNK_CHARS) {
      if (buf) {
        packed.push(buf);
        buf = "";
      }
      flushHard(part);
    } else if (buf && (buf + part).length > MAX_PLAIN_CHUNK_CHARS) {
      packed.push(buf);
      buf = part;
    } else {
      buf += part;
    }
  }
  if (buf) packed.push(buf);
  return packed;
}

function splitPlainSentences(source: string): string[] {
  const lines = source
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  const segments: string[] = [];
  for (const line of lines) {
    if (line.length <= 56) {
      segments.push(line);
      continue;
    }
    const parts = line
      .split(/(?<=[。！？!?；;])/)
      .map((p) => p.trim())
      .filter(Boolean);
    let buffer = "";
    for (const part of parts) {
      if (part.length > MAX_PLAIN_CHUNK_CHARS) {
        if (buffer) {
          segments.push(buffer);
          buffer = "";
        }
        segments.push(...hardWrapClause(part));
      } else if (buffer && (buffer + part).length > MAX_PLAIN_CHUNK_CHARS) {
        segments.push(buffer);
        buffer = part;
      } else {
        buffer += part;
      }
    }
    if (buffer) segments.push(buffer);
  }
  return segments;
}

function estimateSpeechMs(text: string): number {
  const compact = text.replace(/\s+/g, "");
  const cjk = (compact.match(/[\u4e00-\u9fff]/g) ?? []).length;
  const nonCjkWords = text
    .replace(/[\u4e00-\u9fff]/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
  const rawMs = Math.round((cjk / 4.2 + nonCjkWords / 2.6) * 1000) + 600;
  return Math.max(2200, Math.min(7200, Math.round(rawMs / 100) * 100));
}

export function parseWizardScript(
  source: string,
  targetDurationMs?: number,
): ParsedScriptSegment[] {
  const format = detectScriptFormat(source);
  if (format === "srt") {
    return parseSrtScript(source);
  }
  if (format === "annotated") {
    return parseAnnotatedScript(source).map((beat) => ({
      id: beat.id,
      startMs: beat.startMs,
      endMs: beat.endMs,
      text: beat.text,
      intent: beat.intent,
      annotation: beat.annotation,
    }));
  }
  const sentences = splitPlainSentences(source);
  if (!sentences.length) return [];
  const durations = sentences.map(estimateSpeechMs);
  const totalEstimated = durations.reduce((sum, ms) => sum + ms, 0);
  const scale =
    targetDurationMs && targetDurationMs >= sentences.length * 1600
      ? targetDurationMs / totalEstimated
      : 1;
  let cursor = 0;
  return sentences.map((text, index) => {
    const duration = Math.max(
      1800,
      Math.min(9000, Math.round((durations[index]! * scale) / 100) * 100),
    );
    const startMs = cursor;
    const endMs = startMs + duration;
    cursor = endMs;
    return {
      id: "line-" + (index + 1),
      startMs,
      endMs,
      text,
    };
  });
}

function trimShort(text: string, max = 16): string {
  const clean = text.replace(/[。！？!?；;]+$/g, "").trim();
  return clean.length <= max ? clean : clean.slice(0, max - 1) + "…";
}

function extractNumberToken(text: string) {
  const normalized = text.replace(/−/g, "-");
  const match =
    /([+-]?\d+(?:\.\d+)?)\s*(%|万|亿|倍|年|天|小时|ms|s|x|×|元|美元|k|K)?/i.exec(
      normalized,
    );
  if (!match) return null;
  const numStr = match[1]!;
  const num = Number(numStr);
  if (!Number.isFinite(num)) return null;
  const suffix = match[2] ?? "";
  const raw = numStr + suffix;
  const decimals = numStr.includes(".")
    ? Math.min(4, numStr.split(".")[1]!.length)
    : 0;
  const hasPlus = numStr.startsWith("+");
  const negative = num < 0 || numStr.startsWith("-");
  return { num, suffix, raw, decimals, hasPlus, negative };
}

function inferKpiTrend(num: number, text = ""): "up" | "down" {
  if (num < 0) return "down";
  if (num > 0 && /下跌|下降|减少|节省|降低|回撤|亏损|缩水|负增长/.test(text)) {
    return "down";
  }
  return "up";
}

function extractClauses(text: string): string[] {
  const afterColon = text.includes("：")
    ? text.split("：").slice(1).join("：")
    : text.includes(":")
      ? text.split(":").slice(1).join(":")
      : text;
  return afterColon
    .split(/[、，,；;|]/)
    .map((part) => part.replace(/[。！？!?]+$/g, "").trim())
    .filter((part) => part.length >= 2);
}

function extractMetricPairs(text: string): string[] {
  const clauses = extractClauses(text);
  const pairs: string[] = [];
  for (const clause of clauses) {
    const m = /^(.+?)\s*(?:为|是|在|约|达|=)?\s*([第]?\d+(?:\.\d+)?(?:%|万|亿|年|倍|元|小时|天)?)$/.exec(
      clause,
    );
    if (m && m[1]!.trim().length >= 2) {
      pairs.push(`${m[1]!.trim().slice(0, 10)}=${m[2]!.trim().slice(0, 10)}`);
    } else if (clause.includes("=")) {
      pairs.push(clause.slice(0, 22));
    }
  }
  return pairs.slice(0, 4);
}

function extractAnalogyTriples(text: string): string[] {
  const clauses = extractClauses(text);
  const triples: string[] = [];
  for (const clause of clauses) {
    const m = /^(.+?)(?:像|如同|等于|就是)(.+?)(?:，|,|—|-|；|;|$)(.*)$/.exec(
      clause,
    );
    if (m) {
      const concept = m[1]!.trim().slice(0, 8);
      const rest = (m[2] ?? "").trim();
      const risk =
        /固定|保证|稳/.test(rest)
          ? "固定保证"
          : /落袋|已发/.test(rest)
            ? "发放落袋"
            : /波动|回撤|风险/.test(rest)
              ? "波动可回撤"
              : "核心特征";
      const metaphor = rest
        .replace(/固定保证|固定发|发了就落袋|会波动回撤|波动可回撤/g, "")
        .trim()
        .slice(0, 8);
      if (concept && metaphor) {
        triples.push(`${concept}=${metaphor}=${risk}`);
      }
    }
  }
  return triples.slice(0, 3);
}

interface ShotPlanDraft {
  effectId: string;
  layoutMode: LayoutMode;
  sfxHint?: SfxHint;
  params: Record<string, unknown>;
  overlay?: StoryboardShot["overlay"];
}

function validateAndBuildParams(
  effectId: string,
  candidate: Record<string, unknown>,
): Record<string, unknown> {
  const mod = getEffectModule(effectId);
  const entry = REGISTRY.effects.find((e) => e.spec.id === effectId);
  if (!mod || !entry) return candidate;
  const merged = { ...entry.spec.defaultParams, ...candidate };
  const parsed = mod.paramsSchema.safeParse(merged);
  if (parsed.success) return parsed.data as Record<string, unknown>;
  return { ...entry.spec.defaultParams };
}

function chooseShotForSegment(
  seg: ParsedScriptSegment,
  index: number,
  total: number,
  domainId: WizardDomainId,
): ShotPlanDraft {
  const text = seg.text;
  const isFirst = index === 0;
  const isLast = index === total - 1 && total >= 3;
  const clauses = extractClauses(text);
  const metricPairs = extractMetricPairs(text);
  const analogyTriples = extractAnalogyTriples(text);
  const numToken = extractNumberToken(text);

  // 1. Opening hook
  if (isFirst) {
    if (domainId === "finance-insurance") {
      const punch = text.includes("？")
        ? text.split("？")[1]?.trim() || trimShort(text, 14)
        : trimShort(text, 14);
      return {
        effectId: "host-evidence-dock",
        layoutMode: "overlay",
        sfxHint: "impact-boom",
        params: validateAndBuildParams("host-evidence-dock", {
          side: "right",
          evidenceLabel: "演示表重点",
        }),
        overlay: {
          typographyId: "impact-stripe",
          text: trimShort(punch || "先别只看数字！", 16),
          anchor: "lower-third",
        },
      };
    }
    return {
      effectId: "hook-title-card",
      layoutMode: "overlay",
      sfxHint: "impact-boom",
      params: validateAndBuildParams("hook-title-card", {
        kicker: domainId === "ai-creator" ? "AI 实测 / 01" : "核心观点 / 01",
        headline: trimShort(text, 24),
        subheadline: domainId === "ai-creator" ? "真实工作流效率拆解" : "30 秒看懂关键逻辑",
      }),
    };
  }

  // 2. Final summary / takeaway (only when clauses actually come from the user's spoken text)
  if (
    isLast &&
    clauses.length >= 2 &&
    /总结|记住|建议|原则|要点|三点|三条|最后|避坑/.test(text)
  ) {
    const items = clauses.slice(0, 3).map((item) => trimShort(item, 18));
    return {
      effectId: "three-point-takeaway",
      layoutMode: "full-card",
      sfxHint: "ding",
      params: validateAndBuildParams("three-point-takeaway", {
        heading: domainId === "finance-insurance" ? "核心要点提醒" : "核心要点总结",
        badge: "RECAP",
        items,
      }),
    };
  }

  // 3. Domain-specific high-value patterns (strictly zero fabricated numbers or analogies)
  if (domainId === "finance-insurance") {
    if (analogyTriples.length >= 2) {
      return {
        effectId: "analogy-columns",
        layoutMode: "pip-br",
        sfxHint: "whoosh",
        params: validateAndBuildParams("analogy-columns", {
          heading: "三层收益 · 生活类比",
          columns: analogyTriples,
        }),
      };
    }
    if (metricPairs.length >= 2) {
      return {
        effectId: "insurance-metrics",
        layoutMode: "full-card",
        sfxHint: "whoosh",
        params: validateAndBuildParams("insurance-metrics", {
          heading: "收益关键节点",
          metrics: metricPairs,
        }),
      };
    }
    if (numToken) {
      return {
        effectId: "host-evidence-dock",
        layoutMode: "overlay",
        sfxHint: "ding",
        params: validateAndBuildParams("host-evidence-dock", {
          side: "right",
          evidenceLabel: "演示表数据",
        }),
        overlay: {
          typographyId: "signal-line",
          text: trimShort(numToken.raw, 16),
          anchor: "beside-right",
        },
      };
    }
    // Compliance guardrail: never inject placeholder financial metrics or analogies when unparsed
    if (/节点|回本|累计|总览|比喻|拆解|分红|收益/.test(text)) {
      return {
        effectId: "keyword-callout",
        layoutMode: "overlay",
        sfxHint: "pop",
        params: validateAndBuildParams("keyword-callout", {
          leadText: "口播原句",
          keyword: trimShort(clauses[0] ?? text, 14),
          annotation: "请按实际条款补充展示数据",
          badgeText: "待核对",
        }),
      };
    }
  }

  if (domainId === "ai-creator") {
    if (/跑分|基准|模型|评测|对比|差距/.test(text) && numToken) {
      return {
        effectId: "kpi-counter-card",
        layoutMode: "pip-br",
        sfxHint: "ding",
        params: validateAndBuildParams("kpi-counter-card", {
          label: trimShort(text.replace(numToken.raw, "").replace(/[，。：:]/g, " ").trim() || "实测指标", 20),
          prefix: numToken.hasPlus && numToken.num > 0 ? "+" : "",
          startValue: 0,
          endValue: numToken.num,
          suffix: numToken.suffix,
          decimals: numToken.decimals,
          deltaText: numToken.raw,
          trend: inferKpiTrend(numToken.num, text),
        }),
      };
    }
    if (/步骤|四步|三步|工作流|流程|链路|阶段/.test(text) && clauses.length >= 2) {
      const steps = clauses.slice(0, 4).map((c) => trimShort(c, 12));
      return {
        effectId: "step-flow-cards",
        layoutMode: "pip-br",
        sfxHint: "whoosh",
        params: validateAndBuildParams("step-flow-cards", {
          heading: "自动化出片链路",
          steps,
          highlightActiveStep: true,
        }),
      };
    }
    if (/网页|界面|工作台|浏览器|按钮|操作|打开/.test(text)) {
      return {
        effectId: "browser-focus-window",
        layoutMode: "pip-br",
        sfxHint: "pop",
        params: validateAndBuildParams("browser-focus-window", {
          url: "milkfish.studio/wizard",
          label: trimShort(text, 18),
        }),
      };
    }
  }

  // 4. Cross-domain smart fallbacks
  if (/误区|其实|事实|不是.*而是|真相/.test(text)) {
    const parts = text.split(/[；;。，,]/).filter((s) => s.trim().length >= 4);
    if (parts.length >= 2) {
      return {
        effectId: "myth-vs-fact-flip",
        layoutMode: "full-card",
        sfxHint: "whoosh",
        params: validateAndBuildParams("myth-vs-fact-flip", {
          mythLabel: "常见误区",
          myth: trimShort(parts[0]!, 24),
          factLabel: "真实逻辑",
          fact: trimShort(parts[1]!, 26),
        }),
      };
    }
  }

  if (numToken) {
    const kpiPrefix = numToken.hasPlus && numToken.num > 0 ? "+" : "";
    const trend = inferKpiTrend(numToken.num, text);
    return {
      effectId: "kpi-counter-card",
      layoutMode: "pip-br",
      sfxHint: "ding",
      params: validateAndBuildParams("kpi-counter-card", {
        label: trimShort(text.replace(numToken.raw, "").replace(/[，。：:]/g, " ").trim() || "核心指标", 20),
        prefix: kpiPrefix,
        startValue: 0,
        endValue: numToken.num,
        suffix: numToken.suffix,
        decimals: numToken.decimals,
        deltaText: numToken.raw,
        trend,
      }),
    };
  }

  if (/步骤|第一步|三个步骤|流程|顺序/.test(text) && clauses.length >= 2) {
    const steps = clauses.slice(0, 4).map((c) => trimShort(c, 14));
    return {
      effectId: "step-flow-cards",
      layoutMode: "pip-br",
      sfxHint: "whoosh",
      params: validateAndBuildParams("step-flow-cards", {
        heading: "核心执行步骤",
        steps,
        highlightActiveStep: true,
      }),
    };
  }

  return {
    effectId: "keyword-callout",
    layoutMode: "overlay",
    sfxHint: "pop",
    params: validateAndBuildParams("keyword-callout", {
      leadText: "关键句",
      keyword: trimShort(clauses[0] ?? text, 14),
      annotation: trimShort(clauses[1] ?? "视觉锚点强调", 18),
      badgeText: domainId === "finance-insurance" ? "划重点" : "KEY POINT",
    }),
  };
}

export function generateWizardStoryboard(options: {
  script: string;
  domainId: WizardDomainId;
  paletteId: string;
  aspectRatio: StoryboardSpec["aspectRatio"];
  fps: number;
  title: string;
  existingBoard?: StoryboardSpec;
  lockedShotIds?: ReadonlySet<string>;
  targetVideoDurationMs?: number;
}): StoryboardSpec {
  const {
    script,
    domainId,
    paletteId,
    aspectRatio,
    fps,
    title,
    existingBoard,
    lockedShotIds,
    targetVideoDurationMs,
  } = options;
  const domain =
    WIZARD_DOMAINS.find((d) => d.id === domainId) ?? WIZARD_DOMAINS[0]!;
  const safeTitle = title.trim() || domain.exampleTitle;

  // Annotated scripts go straight through the official @milkfish/planner
  if (detectScriptFormat(script) === "annotated" && !lockedShotIds?.size) {
    const beats = parseAnnotatedScript(script);
    return planStoryboardFromScript(
      {
        beats,
        recipeId: domain.recipeId,
        settings: { title: safeTitle, aspectRatio, fps, paletteId },
      },
      REGISTRY,
    );
  }

  const segments = parseWizardScript(script, targetVideoDurationMs);
  if (!segments.length) {
    throw Error("请先输入口播文稿、SRT 字幕，或点击加载示例");
  }

  const normalizedNote = (value?: string) =>
    (value ?? "").replace(/\s+/g, " ").trim();

  // Build identity-based lock lookup (never coupled to volatile array index)
  const lockedPool = (existingBoard?.shots ?? []).filter((shot) =>
    lockedShotIds?.has(shot.shotId),
  );
  const usedLockedIds = new Set<string>();
  const lockedByBeatId = new Map<string, StoryboardShot>();
  const lockedByText = new Map<string, StoryboardShot[]>();
  for (const shot of lockedPool) {
    if (shot.beatId) lockedByBeatId.set(shot.beatId, shot);
    const norm = normalizedNote(shot.notes);
    if (norm) {
      const list = lockedByText.get(norm) ?? [];
      list.push(shot);
      lockedByText.set(norm, list);
    }
  }

  function claimLockedShot(seg: ParsedScriptSegment): {
    shot: StoryboardShot;
    matchedByBeatId: boolean;
  } | null {
    // 1. Exact beatId match (survives edits to that sentence & reordering)
    const byBeat = lockedByBeatId.get(seg.id);
    if (byBeat && !usedLockedIds.has(byBeat.shotId)) {
      usedLockedIds.add(byBeat.shotId);
      return { shot: byBeat, matchedByBeatId: true };
    }
    // 2. Exact spoken text match (survives insertions/deletions before/after)
    const norm = normalizedNote(seg.text);
    const candidates = lockedByText.get(norm);
    if (candidates) {
      const hit = candidates.find((s) => !usedLockedIds.has(s.shotId));
      if (hit) {
        usedLockedIds.add(hit.shotId);
        return { shot: hit, matchedByBeatId: false };
      }
    }
    return null;
  }

  const reservedShotIds = new Set(lockedPool.map((s) => s.shotId));
  let shotSerial = 1;
  function allocateShotId(preferred?: string): string {
    if (preferred && !reservedShotIds.has(preferred)) {
      reservedShotIds.add(preferred);
      return preferred;
    }
    let id = "shot-" + String(shotSerial++).padStart(2, "0");
    while (reservedShotIds.has(id)) {
      id = "shot-" + String(shotSerial++).padStart(2, "0");
    }
    reservedShotIds.add(id);
    return id;
  }

  // First pass: build ordered entries from parsed segments, honoring claimed locked shots
  const orderedDrafts: Array<
    | { kind: "locked"; shot: StoryboardShot; notes: string; preferredStartMs: number }
    | { kind: "generated"; seg: ParsedScriptSegment; plan: ShotPlanDraft; shotId: string }
  > = [];

  for (let index = 0; index < segments.length; index++) {
    const seg = segments[index]!;
    const claimed = claimLockedShot(seg);
    if (claimed) {
      // Preserve locked visual design & duration verbatim; refresh notes when the matched beat's text was edited
      orderedDrafts.push({
        kind: "locked",
        shot: claimed.shot,
        notes: claimed.matchedByBeatId ? seg.text : (claimed.shot.notes ?? seg.text),
        preferredStartMs: claimed.shot.startMs,
      });
      continue;
    }
    const plan = chooseShotForSegment(seg, index, segments.length, domainId);
    orderedDrafts.push({
      kind: "generated",
      seg,
      plan,
      shotId: allocateShotId("shot-" + String(index + 1).padStart(2, "0")),
    });
  }

  // Preserve any remaining locked shots (e.g., custom appended shots or shots whose original lines were removed)
  const unmatchedLocked = lockedPool.filter((s) => !usedLockedIds.has(s.shotId));
  for (const shot of unmatchedLocked) {
    const origIdx = existingBoard?.shots.findIndex((s) => s.shotId === shot.shotId) ?? orderedDrafts.length;
    const insertAt = Math.max(0, Math.min(orderedDrafts.length, origIdx));
    orderedDrafts.splice(insertAt, 0, {
      kind: "locked",
      shot,
      notes: shot.notes ?? "",
      preferredStartMs: shot.startMs,
    });
  }

  // Pack monotonic single-track timeline while preserving every locked shot's exact duration
  let cursor = 0;
  const shots: StoryboardShot[] = orderedDrafts.map((item) => {
    if (item.kind === "locked") {
      const lockedDuration = Math.max(1, item.shot.endMs - item.shot.startMs);
      const startMs = cursor;
      const endMs = startMs + lockedDuration;
      cursor = endMs;
      return {
        ...item.shot,
        notes: item.notes,
        startMs,
        endMs,
      };
    }
    const { seg, plan, shotId } = item;
    const entry = REGISTRY.effects.find((e) => e.spec.id === plan.effectId)!;
    const desiredMs = seg.endMs - seg.startMs;
    const duration = Math.max(
      entry.spec.timing.minDurationMs,
      Math.min(entry.spec.timing.maxDurationMs, desiredMs),
    );
    const startMs = Math.max(cursor, seg.startMs);
    const endMs = startMs + duration;
    cursor = endMs;
    return {
      shotId,
      beatId: seg.id,
      effectId: plan.effectId,
      startMs,
      endMs,
      notes: seg.text,
      layoutMode: plan.layoutMode,
      ...(plan.sfxHint && { sfxHint: plan.sfxHint }),
      ...(plan.overlay && { overlay: plan.overlay }),
      params: plan.params,
    };
  });

  return compileForPreview({
    title: safeTitle,
    aspectRatio,
    fps,
    paletteId,
    targetTool: existingBoard?.targetTool,
    shots,
  }).storyboard;
}

function adaptParamsForEffect(
  effectId: string,
  spokenText: string,
  previousParams?: Record<string, unknown>,
): Record<string, unknown> {
  const entry = REGISTRY.effects.find((e) => e.spec.id === effectId);
  if (!entry) return {};
  const defaults = entry.spec.defaultParams;
  const candidate: Record<string, unknown> = { ...defaults };
  const text = spokenText.trim();
  const numToken = extractNumberToken(text);
  const clauses = extractClauses(text);

  if (text) {
    if ("headline" in defaults) candidate.headline = trimShort(text, 24);
    if ("title" in defaults && typeof defaults.title === "string") {
      candidate.title = trimShort(text, 18);
    }
    if ("heading" in defaults && typeof defaults.heading === "string") {
      candidate.heading = trimShort(text, 16);
    }
    if ("quote" in defaults) candidate.quote = trimShort(text, 44);
    if ("keyword" in defaults) candidate.keyword = trimShort(clauses[0] ?? text, 14);
    if ("evidenceLabel" in defaults) {
      candidate.evidenceLabel = trimShort(clauses[0] ?? "核心证据", 14);
    }
    if ("label" in defaults && typeof defaults.label === "string") {
      candidate.label = trimShort(text, 18);
    }
    if ("endValue" in defaults && numToken) {
      candidate.endValue = numToken.num;
      if ("prefix" in defaults) {
        candidate.prefix = numToken.hasPlus && numToken.num > 0 ? "+" : "";
      }
      if ("suffix" in defaults) candidate.suffix = numToken.suffix;
      if ("decimals" in defaults) candidate.decimals = numToken.decimals;
      if ("deltaText" in defaults) candidate.deltaText = numToken.raw;
      if ("trend" in defaults) candidate.trend = inferKpiTrend(numToken.num, text);
    }
  }
  // Preserve matching keys from previous params if compatible
  if (previousParams) {
    for (const key of Object.keys(defaults)) {
      if (
        key in previousParams &&
        typeof previousParams[key] === typeof defaults[key] &&
        Array.isArray(previousParams[key]) === Array.isArray(defaults[key])
      ) {
        candidate[key] = previousParams[key];
      }
    }
  }
  return validateAndBuildParams(effectId, candidate);
}

export function replaceShotEffect(
  board: StoryboardSpec,
  index: number,
  nextEffectId: string,
): StoryboardSpec {
  const shot = board.shots[index];
  const entry = REGISTRY.effects.find((e) => e.spec.id === nextEffectId);
  if (!shot || !entry) return board;
  if (!entry.spec.supportedAspectRatios.includes(board.aspectRatio)) return board;

  const currentDuration = shot.endMs - shot.startMs;
  const clampedDuration = Math.max(
    entry.spec.timing.minDurationMs,
    Math.min(entry.spec.timing.maxDurationMs, currentDuration),
  );
  const retimed = retimeShots(
    board.shots,
    index,
    shot.startMs,
    clampedDuration,
    true,
  );
  const nextParams = adaptParamsForEffect(
    nextEffectId,
    shot.notes ?? "",
    shot.params,
  );
  const shots = retimed.map((item, i) =>
    i === index
      ? {
          ...item,
          effectId: nextEffectId,
          params: nextParams,
        }
      : item,
  );
  return compileForPreview({ ...board, shots }).storyboard;
}

export function appendWizardShot(
  board: StoryboardSpec,
  domainId: WizardDomainId,
): StoryboardSpec {
  const defaultEffectId =
    domainId === "finance-insurance"
      ? "kpi-counter-card"
      : domainId === "ai-creator"
        ? "step-flow-cards"
        : "keyword-callout";
  const entry = REGISTRY.effects.find((e) => e.spec.id === defaultEffectId)!;
  const startMs = board.shots.reduce((end, s) => Math.max(end, s.endMs), 0);
  const duration = entry.spec.timing.defaultDurationMs;
  const shot: StoryboardShot = {
    shotId: nextShotId(board.shots),
    effectId: defaultEffectId,
    startMs,
    endMs: startMs + duration,
    layoutMode: "overlay",
    sfxHint: "pop",
    notes: "补充镜头文案（可直接在卡片内修改）",
    params: { ...entry.spec.defaultParams },
  };
  return compileForPreview({ ...board, shots: [...board.shots, shot] }).storyboard;
}

const PRIORITY_TEXT_KEYS: readonly { key: string; label: string; labelEn: string }[] = [
  { key: "headline", label: "主标题", labelEn: "Headline" },
  { key: "subheadline", label: "副标题", labelEn: "Subheadline" },
  { key: "keyword", label: "高亮关键词", labelEn: "Keyword" },
  { key: "annotation", label: "补充标注", labelEn: "Annotation" },
  { key: "heading", label: "卡片标题", labelEn: "Heading" },
  { key: "title", label: "展示标题", labelEn: "Title" },
  { key: "label", label: "指标名称", labelEn: "Metric label" },
  { key: "evidenceLabel", label: "侧栏标签", labelEn: "Evidence label" },
  { key: "quote", label: "金句文案", labelEn: "Quote" },
  { key: "myth", label: "误区文案", labelEn: "Myth" },
  { key: "fact", label: "事实文案", labelEn: "Fact" },
  { key: "deltaText", label: "变化标注", labelEn: "Delta label" },
  { key: "suffix", label: "单位后缀", labelEn: "Unit suffix" },
  { key: "url", label: "网址显示", labelEn: "Display URL" },
];

const PRIORITY_NUMBER_KEYS: readonly { key: string; label: string; labelEn: string }[] = [
  { key: "endValue", label: "核心数字", labelEn: "Key value" },
  { key: "percentage", label: "占比 (%)", labelEn: "Percentage (%)" },
];

const PRIORITY_LIST_KEYS: readonly { key: string; label: string; labelEn: string; placeholder: string; placeholderEn: string }[] = [
  { key: "metrics", label: "指标列表（用 | 分隔）", labelEn: "Metrics (separate with |)", placeholder: "指标=数值 | 指标2=数值2", placeholderEn: "Metric=Value | Metric 2=Value 2" },
  { key: "columns", label: "类比列（用 | 分隔）", labelEn: "Analogy columns (separate with |)", placeholder: "概念=比喻=特征 | ...", placeholderEn: "Concept=Metaphor=Trait | ..." },
  { key: "items", label: "要点列表（用 | 分隔）", labelEn: "Key points (separate with |)", placeholder: "要点一 | 要点二 | 要点三", placeholderEn: "Point 1 | Point 2 | Point 3" },
  { key: "steps", label: "步骤列表（用 | 分隔）", labelEn: "Steps (separate with |)", placeholder: "步骤一 | 步骤二 | 步骤三", placeholderEn: "Step 1 | Step 2 | Step 3" },
];

export function getEditableShotFields(shot: StoryboardShot, lang: "zh" | "en" = "zh"): EditableShotField[] {
  const entry = REGISTRY.effects.find((e) => e.spec.id === shot.effectId);
  if (!entry) return [];
  const merged = { ...entry.spec.defaultParams, ...shot.params };
  const fields: EditableShotField[] = [];

  if (shot.overlay?.typographyId) {
    fields.push({
      key: "__overlay_text",
      label: lang === "en" ? "Caption text" : "花字短句",
      kind: "text",
      value: shot.overlay.text ?? "",
      maxLength: 18,
      placeholder: lang === "en" ? "Up to 18 chars" : "最多 18 字",
    });
  }

  for (const item of PRIORITY_NUMBER_KEYS) {
    if (typeof merged[item.key] === "number") {
      fields.push({
        key: item.key,
        label: lang === "en" ? item.labelEn : item.label,
        kind: "number",
        value: String(merged[item.key]),
      });
    }
  }

  for (const item of PRIORITY_TEXT_KEYS) {
    if (fields.length >= 4) break;
    if (typeof merged[item.key] === "string") {
      fields.push({
        key: item.key,
        label: lang === "en" ? item.labelEn : item.label,
        kind: "text",
        value: String(merged[item.key]),
      });
    }
  }

  for (const item of PRIORITY_LIST_KEYS) {
    if (fields.length >= 4) break;
    const val = merged[item.key];
    if (Array.isArray(val) && val.every((x) => typeof x === "string")) {
      fields.push({
        key: item.key,
        label: lang === "en" ? item.labelEn : item.label,
        kind: "list",
        value: val.join(" | "),
        placeholder: lang === "en" ? item.placeholderEn : item.placeholder,
      });
    }
  }

  return fields.slice(0, 4);
}

export function applyEditableShotField(
  shot: StoryboardShot,
  field: EditableShotField,
  rawValue: string,
): StoryboardShot {
  if (field.key === "__overlay_text") {
    if (!shot.overlay?.typographyId) return shot;
    const trimmed = rawValue.slice(0, 18);
    return {
      ...shot,
      overlay: {
        ...shot.overlay,
        text: trimmed || undefined,
      },
    };
  }

  const entry = REGISTRY.effects.find((e) => e.spec.id === shot.effectId);
  const mod = getEffectModule(shot.effectId);
  if (!entry || !mod) return shot;

  const current = { ...entry.spec.defaultParams, ...shot.params };
  const candidate: Record<string, unknown> = { ...current };

  if (field.kind === "number") {
    const cleaned = rawValue.trim().replace(/^−/, "-");
    if (!cleaned) return shot;
    const parsedNum = Number(cleaned);
    if (!Number.isFinite(parsedNum)) return shot;
    candidate[field.key] = parsedNum;

    // Synchronize signed KPI semantics (decimals, prefix, trend, deltaText)
    if (field.key === "endValue" && "trend" in current && "decimals" in current) {
      const decimals = cleaned.includes(".")
        ? Math.min(4, cleaned.split(".")[1]!.length)
        : 0;
      const prefix = cleaned.startsWith("+") && parsedNum > 0 ? "+" : "";
      const suffix = typeof current.suffix === "string" ? current.suffix : "";
      candidate.decimals = decimals;
      if ("prefix" in current) candidate.prefix = prefix;
      candidate.trend = parsedNum < 0 ? "down" : "up";
      if ("deltaText" in current) {
        candidate.deltaText = prefix + parsedNum.toFixed(decimals) + suffix;
      }
    }
  } else if (field.kind === "list") {
    const items = rawValue
      .split(/[|｜\n]/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (!items.length) return shot;
    candidate[field.key] = items;
  } else {
    candidate[field.key] = rawValue;
  }

  const checked = mod.paramsSchema.safeParse(candidate);
  if (!checked.success) return shot;
  return {
    ...shot,
    params: checked.data as Record<string, unknown>,
  };
}

/**
 * Safely quotes a CLI argument for POSIX shells and PowerShell/cmd pasting:
 * strips control characters, leaves strictly safe barewords unquoted, and
 * escapes \, ", `, and $ inside double quotes for everything else.
 */
export function quoteShellArg(value: string): string {
  const sanitized = value.replace(/[\r\n\0]+/g, " ").trim();
  if (!sanitized) return '""';
  if (/^[A-Za-z0-9._/@:+-]+$/.test(sanitized) && !sanitized.startsWith("-")) {
    return sanitized;
  }
  const escaped = sanitized
    .replace(/\\/g, "\\\\")
    .replace(/"/g, '\\"')
    .replace(/`/g, "\\`")
    .replace(/\$/g, "\\$");
  return `"${escaped}"`;
}

export function buildRenderCommand({
  storyboardFile = "milkfish-storyboard.json",
  videoFile = "source.mp4",
  outputFile = "final-output.mp4",
  includeAlpha = false,
}: {
  storyboardFile?: string;
  videoFile?: string;
  outputFile?: string;
  includeAlpha?: boolean;
}) {
  const parts = [
    "npm run render:mp4 --",
    "--storyboard",
    quoteShellArg(storyboardFile),
    "--video",
    quoteShellArg(videoFile),
    "--out",
    quoteShellArg(outputFile),
  ];
  if (includeAlpha) {
    parts.push("--alpha", quoteShellArg("overlay-alpha.mov"));
  }
  return parts.join(" ");
}

export interface JianyingCuaAction {
  step: number;
  shotId: string;
  timecode: string;
  startMs: number;
  endMs: number;
  action: "place_motion_overlay" | "place_full_card" | "place_pip_card";
  effectId: string;
  effectNameZh: string;
  layoutMode: LayoutMode;
  sfxHint: SfxHint | null;
  overlayText?: string;
  spokenNote?: string;
  paletteId: string;
  params: Record<string, unknown>;
}

export interface JianyingCuaPlan {
  schemaVersion: "milkfish.jianying-cua-plan.v1";
  generatedAt: string;
  safetyPolicy: {
    dryRunFirst: true;
    allowDestructive: false;
    requireConfirmationBeforeExport: true;
    preserveOriginalFootage: true;
  };
  project: {
    title: string;
    aspectRatio: StoryboardSpec["aspectRatio"];
    fps: number;
    totalDurationMs: number;
    paletteId: string;
    sourceVideoName: string | null;
  };
  actions: JianyingCuaAction[];
  jianyingTimelinePlan: ReturnType<typeof exportStoryboardJianyingPlan>;
}

export function buildJianyingCuaPlan(
  compiled: CompiledStoryboard,
  sourceVideoName?: string | null,
): JianyingCuaPlan {
  const jianyingTimelinePlan = exportStoryboardJianyingPlan(compiled);
  const actions: JianyingCuaAction[] = compiled.resolvedShots.map(
    (shot, idx) => {
      const layoutMode: LayoutMode = shot.layoutMode ?? "overlay";
      const action: JianyingCuaAction["action"] =
        layoutMode === "full-card"
          ? "place_full_card"
          : layoutMode === "overlay"
            ? "place_motion_overlay"
            : "place_pip_card";
      return {
        step: idx + 1,
        shotId: shot.shotId,
        timecode:
          formatTimecode(shot.startMs) + " - " + formatTimecode(shot.endMs),
        startMs: shot.startMs,
        endMs: shot.endMs,
        action,
        effectId: shot.effect.id,
        effectNameZh: shot.effect.nameZh,
        layoutMode,
        sfxHint: shot.sfxHint ?? null,
        ...(shot.overlay?.text && { overlayText: shot.overlay.text }),
        ...(shot.notes && { spokenNote: shot.notes }),
        paletteId: shot.palette.id,
        params: shot.mergedParams,
      };
    },
  );
  return {
    schemaVersion: "milkfish.jianying-cua-plan.v1",
    generatedAt: new Date().toISOString(),
    safetyPolicy: {
      dryRunFirst: true,
      allowDestructive: false,
      requireConfirmationBeforeExport: true,
      preserveOriginalFootage: true,
    },
    project: {
      title: compiled.storyboard.title.trim() || "未命名分镜",
      aspectRatio: compiled.storyboard.aspectRatio,
      fps: compiled.storyboard.fps,
      totalDurationMs: compiled.totalDurationMs,
      paletteId: compiled.storyboard.paletteId,
      sourceVideoName: sourceVideoName ?? null,
    },
    actions,
    jianyingTimelinePlan,
  };
}

export { insuranceExample };
