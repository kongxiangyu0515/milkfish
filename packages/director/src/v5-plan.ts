export type V5ContractVersion = "5.0.0";

export type RhythmTier =
  | "punch-kpi"        // 巨字 KPI 滚轮 + 印章微震 + 单次扫光
  | "steady-data"      // 表格 / 曲线 / 双栏对比：稳重弹簧 + 子元素错峰
  | "crisp-sticker"    // 关键词贴纸 / 爆字：快弹轻抖短停留
  | "editorial-paper"  // 暖宣纸剪报 / 浏览器证据窗：纸片轻落 + 荧光笔 + 放大镜
  | "calm-risk";       // 风险 / 非保证 / 否定句：平稳浮现，禁用微震/印章/爆字/兴奋音

export type MaterialVariant =
  | "paper-excerpt"     // 暖宣纸档案剪报卡
  | "browser-evidence"  // Mark 式浏览器证据窗 + 可选放大镜
  | "obsidian-glass"    // 轻玻璃顶缘描边暗卡（伪玻璃）
  | "obsidian-gold"     // 暗金胜出/高光卡
  | "scrim-hero"        // 底图直压渐层 Scrim（无外框，用于大字 KPI 换节奏）
  | "keyword-chip";     // 轻量关键词贴纸/胶囊

export type MotifKind =
  | "kpi-stamp"
  | "browser-loupe"
  | "paper-highlighter"
  | "obsidian-highlight"
  | "contrast-vs"
  | "spotlight-table"
  | "growth-milestones"
  | "metaphor-pillars"
  | "keyword-stickers";

export type CaptionSkin = "dark-pill" | "editorial-stroke";
export type PipAnchorPreset = "pip-br" | "pip-tr";

export interface ChapterSegment {
  id: string;           // e.g. "ch-01"
  index: number;        // 1-based: 1..5
  label: string;        // <= 6 汉字，如 "核心亮点" / "提领对比" / "现价回本"
  startMs: number;
  endMs: number;
}

export interface HighlightAnchor {
  word: string;         // 必须为原文精确子串
  startMs: number;      // 绝对时间轴毫秒（已含 -35ms 笔刷起笔提前量或词起点）
  durationMs: number;   // 默认 360ms
  tone: "vox-yellow" | "gold" | "coral";
}

export interface TableFocusStep {
  rowIndex: number;     // 0-based（基于清洗后的有效行）
  colIndex?: number;    // 若提供则对该单元格弹出 1.28x 放大聚焦框
  atMs: number;         // 相对 shot.startMs 的切换时刻
  loupeLabel?: string;  // <= 8 字聚焦短标
}

export interface EvidenceCardSpec {
  windowTitle: string;       // 浏览器栏标题，如 "条款摘录 · 演示口径"
  excerptLines: string[];    // 1-3 行，每行 <= 16 汉字，必须源自原稿
  loupeWord?: string;        // 1.28x 放大镜聚焦词（必须在 excerptLines 中出现）
  sourceTag: string;         // 来源/口径微标，如 "原文口径" / "风险提示"
}

export interface KeywordStickerItem {
  text: string;              // 2-6 字
  style: "klein-block" | "amber-pill" | "rough-ring";
  atMs: number;              // 相对 shot.startMs
  iconId?: string;           // 来自 @milkfish/visual-kit 图标 ID
}

export interface ShotV5Directive {
  shotId: string;            // 对应 StoryboardShot.shotId（如 "beat-xxx"）
  beatId: string;
  chapterId: string;
  rhythmTier: RhythmTier;
  materialVariant: MaterialVariant;
  motifKind: MotifKind;
  isRiskOrNegative: boolean; // true 时强制禁用兴奋印章、情绪爆字与 impact-boom/cash-chime
  allowStamp: boolean;
  pivotMs?: number;          // 绝对时间轴毫秒：双栏 VS 转折点亮时刻
  highlightAnchors?: HighlightAnchor[];
  tableFocusSteps?: TableFocusStep[];
  evidenceCard?: EvidenceCardSpec;
  keywordStickers?: KeywordStickerItem[];
  pipAnchor?: PipAnchorPreset;
  complianceNote?: string;   // 可选覆盖默认合规微标，<= 24 汉字
  verifiedNumericTokens: string[]; // 审计追踪：该镜出现的所有数字/区间/负号原词
}

export interface CaptionWordHighlight {
  text: string;              // 原子词（数字+单位不可拆）
  tier: "gold" | "alert" | "burst";
  startMs: number;           // 绝对时间轴毫秒
  endMs: number;
}

export interface CaptionBeatAnnotation {
  sentenceStartMs: number;
  sentenceEndMs: number;
  highlights: CaptionWordHighlight[]; // 普通高亮 <= 2/行；burst 全片间隔 >= 12000ms 且风险句禁用
  burstWord?: {
    text: string;            // 2-5 汉字或数字+单位
    startMs: number;
    endMs: number;
    tone: "gold" | "coral";
  };
}

export interface CameraBeat {
  startMs: number;
  endMs: number;
  scaleTo: number;           // 硬限 [1.03, 1.06]
  anchorX: number;           // 默认 0.50
  anchorY: number;           // 默认 0.38（双眼锚点）
  vignetteOpacity: number;   // 硬限 [0.16, 0.30]
}

export interface V5CommercialPlan {
  version: V5ContractVersion;
  domainPack: string;
  totalDurationMs: number;
  chapters: ChapterSegment[];
  shotDirectives: Record<string, ShotV5Directive>; // key = shotId
  captionAnnotations: CaptionBeatAnnotation[];
  cameraBeats: CameraBeat[];
  defaultComplianceText: string;
  metrics: {
    cleanTalkingHeadRatio: number; // 目标 >= 0.30
    burstCount: number;            // 目标 <= Math.floor(totalDurationMs / 12000)
    distinctMaterialsUsed: number; // 目标 >= 3
  };
}

import type { TimedSentence, TimedTranscript } from "./asr";
import { onsetMs } from "./beat-timing";
import type { DirectorShot, DirectorStoryboard } from "./types";
import { auditV5FinancialFacts, conclusion, defaultNote, evidenceTitle, isRiskOrNegative, neutralLabels,
  numericFacts, requiresCalm, riskNote, safeFragment, topics, validRows, verifiedTokens, warning } from "./v5-facts";
export { auditV5FinancialFacts, isRiskOrNegative, numericFacts } from "./v5-facts";

const pivot = /但是|然而|反观|相比之下|相反|可是|反而|不过|却|而是|但|对比|相比/;
const keyword = /现金价值|提领|条款|合同|收益率|保单|养老金|分红|回本|保费|保障|对比|方案|流程|步骤|效率|成本|模型|测试|证据/;

function duration(t: TimedTranscript) {
  return Number.isFinite(t.durationMs) && t.durationMs > 0 ? t.durationMs : 0;
}

export function buildChapters({ transcript, shots }: DirectorStoryboard): ChapterSegment[] {
  const end = duration(transcript);
  if (!end) return [];
  const candidates = transcript.sentences.filter(s => s.startMs >= 0 && s.startMs < end && s.endMs > s.startMs).map(s => {
    const label = topics.find(([re]) => re.test(s.text))?.[1];
    const intent = shots.find(shot => shot.sourceSpan.start === s.sourceSpan.start)?.intent;
    const weight = Number(!!label) + Number(pivot.test(s.text)) + Number(intent === "summary" || intent === "compare");
    return { startMs: s.startMs, label, weight };
  });
  const cuts = [{ startMs: 0, label: candidates[0]?.label ?? neutralLabels[0]! }];
  const gap = Math.max(1, Math.floor(end / 10));
  for (const c of candidates.slice(1).sort((a,b) => b.weight - a.weight || a.startMs - b.startMs)) {
    if (cuts.length === 5) break;
    if (!c.label || end - c.startMs < gap || cuts.some(x => x.label === c.label || Math.abs(x.startMs - c.startMs) < gap)) continue;
    cuts.push({ startMs: c.startMs, label: c.label });
  }
  while (cuts.length < Math.min(3, end)) {
    cuts.sort((a,b) => a.startMs - b.startMs);
    const intervals = cuts.map((c,i) => ({ from: c.startMs, size: (cuts[i+1]?.startMs ?? end) - c.startMs }));
    const { from, size } = intervals.sort((a,b) => b.size - a.size)[0]!;
    if (size < 2) break;
    const mid = from + Math.max(1, Math.floor(size / (cuts.length === 1 ? 3 : 2)));
    const cue = candidates.filter(c => c.startMs > from && c.startMs < from + size)
      .sort((a,b) => Math.abs(a.startMs - mid) - Math.abs(b.startMs - mid))[0];
    cuts.push({ startMs: cue?.startMs ?? mid, label: neutralLabels.find(l => !cuts.some(c => c.label === l) && l !== "开场") ?? "要点梳理" });
  }
  return cuts.sort((a,b) => a.startMs - b.startMs).map((c,i) =>
    ({ ...c, id: "ch-0" + (i+1), index: i+1, endMs: cuts[i+1]?.startMs ?? end }));
}

function timeAt(t: TimedTranscript, s: TimedSentence, i: number) {
  if (i >= s.text.length) return s.endMs;
  return onsetMs(s, t.origin === "subtitle" || t.origin === "estimated" ? undefined : s, i);
}

function words(text: string) {
  const risk = isRiskOrNegative(text);
  const facts = numericFacts(text).filter(f =>
    !/^[0-9０-９]+$/.test(f.text) || /^(?:提领|提取|领取|方案)/.test(text.slice(f.index + f.text.length)));
  const match = (re: RegExp) => {
    const m = re.exec(text);
    return m && safeFragment(text, m[0]) ? [{ text: m[0], index: m.index }] : [];
  };
  const alerts = risk ? match(warning) : [];
  const candidates = risk ? [...alerts, ...facts.filter(f => !alerts.some(a =>
    a.index <= f.index && f.index + f.text.length <= a.index + a.text.length))]
    : [...facts, ...match(conclusion), ...match(keyword)];
  return candidates.slice(0, 2).sort((a,b) => a.index - b.index);
}

function evidence(text: string, risk: boolean, anchors: HighlightAnchor[]): EvidenceCardSpec | undefined {
  // Keep complete clauses. A long clause can still be quoted as a single
  // intact fact, but never take a prefix of an amount or a negated phrase.
  const excerptLines = text.split(/[。！？；、\n]|(?<![0-9０-９])[，,]|[，,](?![0-9０-９])/)
    .map(s => s.trim()).filter(s => s && Array.from(s).length <= 16 &&
      (!risk || isRiskOrNegative(s)) && safeFragment(text, s)).slice(0,3);
  if (!excerptLines.length) {
    const focus = anchors.find(a => a.word.length <= 16 && (!risk || isRiskOrNegative(a.word)));
    if (!focus) return;
    excerptLines.push(focus.word);
  }
  const loupeWord = anchors.find(a => excerptLines.some(l => l.includes(a.word)))?.word;
  return { windowTitle: evidenceTitle, sourceTag: risk ? "风险提示" : "原文口径", excerptLines,
    ...(loupeWord && { loupeWord }) };
}

function motifFor(s: DirectorShot, canPunch: boolean): MotifKind {
  if (s.effectId === "payback-milestones") return "growth-milestones";
  if (s.effectId === "analogy-columns") return "metaphor-pillars";
  if (s.effectId === "withdrawal-summary-table") return "spotlight-table";
  if (s.effectId === "insurance-metrics" && /分别是|对照/.test(s.text) && validRows(s).length === 2 &&
      validRows(s).every(row => row.startsWith("方案编号="))) return "contrast-vs";
  if (s.effectId === "spec-row-duel" || s.intent === "compare" || pivot.test(s.text)) return "contrast-vs";
  if (s.effectId === "proof-loupe" || /条款|合同|原文|文件|报告|证据|保单|保证/.test(s.text)) return "browser-loupe";
  if (s.effectId === "insurance-metrics" || validRows(s).length) return "spotlight-table";
  if (s.intent === "quote") return "paper-highlighter";
  const facts = numericFacts(s.text);
  // A product version or withdrawal code is an identifier, never a KPI.
  // An opening title may pair a product version in the subheading with a single
  // measured percentage in the headline. Keep the version for audit only.
  const headline = s.effectId === "hook-title-card" && typeof s.params.headline === "string" ? s.params.headline : "";
  const measured = facts.filter(f => /[%％‰元金币万亿倍岁年天]$/.test(f.text));
  if (canPunch && measured.length === 1 && (facts.length === 1 ||
      (headline.includes(measured[0]!.text) && safeFragment(s.text, headline))) &&
      !/[？?]|约|将近|不足|低于|高于|至少|至多|超过|接近|不到/.test(s.text)) return "kpi-stamp";
  if (s.intent === "evidence" && !/[0-9０-９]{3}(?:提领|提取|领取|方案)/.test(s.text)) return "paper-highlighter";
  return words(s.text).some(w => w.text.length >= 2 && w.text.length <= 6) ? "keyword-stickers" : "obsidian-highlight";
}

const materials: Record<MotifKind, MaterialVariant[]> = {
  "kpi-stamp": ["scrim-hero","obsidian-gold","obsidian-glass"],
  "browser-loupe": ["browser-evidence","paper-excerpt"],
  "paper-highlighter": ["paper-excerpt","browser-evidence"],
  "obsidian-highlight": ["obsidian-glass","paper-excerpt","browser-evidence"],
  "contrast-vs": ["obsidian-glass","paper-excerpt"],
  "spotlight-table": ["paper-excerpt","browser-evidence","obsidian-glass"],
  "growth-milestones": ["obsidian-glass","paper-excerpt"],
  "metaphor-pillars": ["paper-excerpt","obsidian-glass"],
  "keyword-stickers": ["keyword-chip","obsidian-glass"],
};

export function resolveCaptionSkin(d?: ShotV5Directive): CaptionSkin {
  return d?.pipAnchor && (d.materialVariant === "paper-excerpt" || d.materialVariant === "browser-evidence")
    ? "editorial-stroke" : "dark-pill";
}

export function assignShotV5Directives(board: DirectorStoryboard, chapters = buildChapters(board)) {
  const result: V5CommercialPlan["shotDirectives"] = {};
  let previous: MaterialVariant | undefined, lastPunch = -Infinity;
  const used = new Set<MaterialVariant>();
  const t = board.transcript;
  for (const shot of board.shots) {
    if (shot.effectId === "passthrough") continue;
    const { text, startMs, endMs, beatId } = shot;
    const risk = isRiskOrNegative(text);
    const active = duration(t) > 0 && endMs > startMs;
    const calm = !active || requiresCalm(text);
    const sentence = t.sentences.find(s => s.sourceSpan.start === shot.sourceSpan.start) ?? { ...shot, words: [] };
    const at = (index: number) => timeAt(t, sentence, index);
    const anchors: HighlightAnchor[] = (active ? words(text) : []).map(w => ({
      word: w.text, startMs: Math.max(0, at(w.index) - 35), durationMs: 360, tone: risk ? "coral" : "vox-yellow",
    }));
    let motif = motifFor(shot, !calm && startMs - lastPunch >= 3500);
    if (calm && motif === "keyword-stickers") motif = "paper-highlighter";
    if (motif === "kpi-stamp") lastPunch = startMs;
    const options = materials[motif].filter(m => m !== previous);
    const material: MaterialVariant = options.find(m => !used.has(m)) ?? options[0]!;
    previous = material;
    used.add(material);
    const shotId = "beat-" + beatId;
    const d: ShotV5Directive = {
      shotId, beatId, chapterId: (chapters.find(c => c.endMs > startMs) ?? chapters[chapters.length-1])?.id ?? "ch-01",
      motifKind: motif, materialVariant: material, isRiskOrNegative: risk, allowStamp: motif === "kpi-stamp",
      rhythmTier: calm ? "calm-risk" : motif === "kpi-stamp" ? "punch-kpi" :
        motif === "keyword-stickers" ? "crisp-sticker" :
        motif === "paper-highlighter" || motif === "browser-loupe" ? "editorial-paper" : "steady-data",
      verifiedNumericTokens: verifiedTokens(board, shot), highlightAnchors: anchors,
    };
    if (risk) d.complianceNote = riskNote;
    if (shot.layoutMode.startsWith("pip") || shot.layoutMode === "full-card") {
      // Keep the table heading and milestone summary clear of the presenter.
      if (shot.layoutMode === "full-card") d.pipAnchor = "pip-br";
      if (motif === "growth-milestones") d.pipAnchor = "pip-tr";
      if (motif === "spotlight-table" && shot.effectId === "withdrawal-summary-table") d.pipAnchor = "pip-br";
    }
    if (material === "paper-excerpt" || material === "browser-evidence") {
      const card = evidence(text, risk, anchors);
      if (card) d.evidenceCard = card;
    } else for (const a of anchors) if (!calm) a.tone = "gold";
    if (motif === "contrast-vs") {
      const turn = pivot.exec(text) ?? /分别是|对照/.exec(text);
      d.pivotMs = turn ? Math.max(0, at(turn.index) - 60) : startMs + Math.round((endMs-startMs)*0.42);
    }
    const rows = validRows(shot);
    if (rows.length) d.tableFocusSteps = rows.map((row,rowIndex) => {
      const cells = row.split("=");
      const colIndex = cells.findIndex((c,i) => i > 0 && numericFacts(c).length > 0);
      return { rowIndex, ...(colIndex >= 0 && { colIndex }),
        atMs: Math.round((endMs - startMs) * (rowIndex + 0.3) / (rows.length + 0.6)) };
    });
    if (motif === "keyword-stickers") {
      // Leave room for the pop and fade even when the spoken word falls beyond the visual cut.
      d.keywordStickers = words(text).filter(w => w.text.length >= 2 && w.text.length <= 6)
        .map((w,i) => ({ text: w.text, style: i ? "rough-ring" : "klein-block",
          atMs: Math.max(0, Math.min(endMs - startMs - 1000, at(w.index) - startMs)), iconId: i ? "bookmark" : "loupe" }));
    }
    result[shotId] = d;
  }
  return result;
}

export function buildCaptionAnnotations(board: DirectorStoryboard, directives = assignShotV5Directives(board)) {
  const t = board.transcript;
  const overlays = board.shots.filter(s => s.effectId !== "passthrough");
  const punches = overlays.filter(s => directives["beat-" + s.beatId]?.allowStamp);
  const total = duration(t);
  let lastBurst = -Infinity, remaining = Math.floor(total / 12000);
  return t.sentences.map(s => {
    const sentenceStartMs = Math.max(0, Math.min(total, s.startMs));
    const sentenceEndMs = Math.max(sentenceStartMs, Math.min(total, s.endMs));
    if (sentenceEndMs - sentenceStartMs < 1) return { sentenceStartMs, sentenceEndMs, highlights: [] };
    const risk = isRiskOrNegative(s.text);
    const span = (text: string, index: number) => {
      const startMs = Math.max(sentenceStartMs, Math.min(sentenceEndMs-1, timeAt(t,s,index)));
      return { text, startMs, endMs: Math.min(sentenceEndMs, Math.max(startMs + 1, timeAt(t,s,index + text.length))) };
    };
    const a: CaptionBeatAnnotation = { sentenceStartMs, sentenceEndMs,
      highlights: words(s.text).map(w => ({ ...span(w.text,w.index), tier: risk ? "alert" : "gold" })) };
    const word = conclusion.exec(s.text);
    if (!remaining || !word || requiresCalm(s.text) || /[？?]/.test(s.text)) return a;
    const burst = span(word[0], word.index);
    burst.endMs = Math.min(sentenceEndMs, burst.startMs + 1200, Math.max(burst.endMs, burst.startMs + 450));
    if (burst.startMs - lastBurst < 12000 || punches.some(p => Math.abs(p.startMs - burst.startMs) < 3500) ||
        overlays.some(o => o.startMs - 90 < burst.endMs && o.endMs > burst.startMs)) return a;
    remaining--;
    lastBurst = burst.startMs;
    a.burstWord = { ...burst, tone: "gold" };
    a.highlights = [...a.highlights.filter(h => h.text !== burst.text), { ...burst, tier: "burst" as const }]
      .sort((l,r) => l.startMs - r.startMs);
    return a;
  });
}

export function buildCameraBeats({transcript, shots}: DirectorStoryboard) {
  const beats: CameraBeat[] = [];
  for (const s of transcript.sentences) {
    if (s.startMs < 0 || s.startMs >= duration(transcript) || s.endMs <= s.startMs ||
        requiresCalm(s.text) || s.startMs - (beats[beats.length-1]?.startMs ?? -Infinity) < 6000) continue;
    if (!conclusion.test(s.text) && !pivot.test(s.text) && !/[?？]/.test(s.text) &&
        !shots.some(o => o.sourceSpan.start === s.sourceSpan.start && ["impact","summary","compare"].includes(o.intent))) continue;
    beats.push({ startMs: s.startMs, endMs: Math.min(duration(transcript), s.endMs, s.startMs + 2200),
      scaleTo: 1.055, anchorX: 0.5, anchorY: 0.38, vignetteOpacity: 0.26 });
  }
  // Preserve the opening and closing cues even on long-form narration.
  return beats.length <= 5 ? beats : Array.from({ length: 5 }, (_, i) =>
    beats[Math.round(i * (beats.length - 1) / 4)]!);
}

export function buildV5CommercialPlan(board: DirectorStoryboard): V5CommercialPlan {
  const chapters = buildChapters(board);
  const shotDirectives = assignShotV5Directives(board, chapters);
  const captionAnnotations = buildCaptionAnnotations(board, shotDirectives);
  const totalDurationMs = duration(board.transcript);
  let occupied = 0, end = 0;
  for (const s of board.shots) {
    const d = shotDirectives["beat-" + s.beatId];
    if (!d) continue;
    const start = Math.max(end, s.startMs - (d.rhythmTier === "crisp-sticker" ? 60 : 90));
    end = Math.max(end, Math.min(totalDurationMs, s.endMs));
    occupied += Math.max(0, end - start);
  }
  const plan: V5CommercialPlan = { version: "5.0.0", domainPack: board.domainPack, totalDurationMs, chapters,
    shotDirectives, captionAnnotations, cameraBeats: buildCameraBeats(board), defaultComplianceText: defaultNote(board.domainPack),
    metrics: { cleanTalkingHeadRatio: totalDurationMs ? (totalDurationMs - occupied) / totalDurationMs : 1,
      burstCount: captionAnnotations.filter(a => a.burstWord).length,
      distinctMaterialsUsed: new Set(Object.values(shotDirectives).map(d => d.materialVariant)).size } };
  auditV5FinancialFacts(board, plan);
  return plan;
}

export function calmRiskShots(board: DirectorStoryboard) {
  return board.shots.map(s => s.sfxHint && requiresCalm(s.text) ? { ...s, sfxHint: null } : s);
}

export function withV5Plan(board: DirectorStoryboard): DirectorStoryboard {
  const shots = calmRiskShots(board);
  return { ...board, shots, v5Plan: buildV5CommercialPlan({ ...board, shots }) };
}
