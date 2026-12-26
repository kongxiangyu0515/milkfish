import type { CompiledShot } from "@milkfish/schema";
import type { TimedTranscript } from "@milkfish/director";

export const FONT_DISPLAY =
  '"Source Han Sans SC Heavy", "Alibaba PuHuiTi 2.0 115 Black", "HarmonyOS Sans SC Black", sans-serif';
export const FONT_NUM =
  '"Bahnschrift Condensed", "Helvetica-Condensed-Black-Se", "Bahnschrift SemiBold", ui-monospace';
export const FONT_SERIF =
  '"Source Han Serif CN Heavy", "Noto Serif SC Black", serif';
export const FONT_BODY =
  '"HarmonyOS Sans SC", "Alibaba PuHuiTi 2.0 75 SemiBold", "Source Han Sans SC", sans-serif';

export interface CaptionToken {
  text: string;
  tier: "normal" | "gold" | "alert";
  isNumeric: boolean;
}

// Match in source coordinates so full-width glyphs retain their speech offsets.
// Canonicalise only at comparison / arithmetic boundaries.
export const canonicalNumber = (s: string) => s.normalize("NFKC").replace(/−/g, "-").replace(/\s/g, "");
const digit = "[0-9０-９]";
const magnitude = digit + "+(?:[,，]" + digit + "{3})*(?:[.．]" + digit + "+)?";
const amount = "[+＋−－-]?" + magnitude;
const unit = "(?:[%％]|亿?万?[美港]?元|年交|年末|年|倍)";
const quantity = amount + "(?:\\s*" + unit + ")?";
const range = quantity + "\\s*[-–—－~～至到]\\s*" + quantity;
const signedLoss = "[-−－]" + magnitude + "(?:\\s*" + unit + ")?";
export const NUMERIC_TOKEN_RE = new RegExp(range + "|" + quantity, "gu");
const denial = "(?:并非|并不|没有|无法|不能|不可|不会|未必|无|零|非|不|未)(?:保证|保底)(?:收益|回报)?";
const warning = denial + "|退保损失|断单风险|断单|风险|免责|除外|未能|不得|不是|并非|并不|无法|不能|不可|不会|未必|损失|亏损|不落下|不代表|没有|撤销|以.{0,12}为准";
const RISK_RE = new RegExp(warning, "u");
export const negative = new RegExp([warning, "望而却步", range, signedLoss].join("|"), "u");
const year = "第[一二三四五六七八九十0-9０-９]+年(?:末|起)?";
export const ATOMIC_TOKEN_RE = new RegExp([
  denial, range, year, quantity + "(?:提领|提取)?",
  /提领的能力|保证回报|归原红利|三个|不夸张地说|提取方式|两种|等等|依然|可以使用|源源不断地|给我们|非常大的优势|并非|无法|不能|[两二三四五六七八九十]+年交|星河尊享2|养老金一样|养老金|现金流|源源不断|望而却步|一样|非常|产品|实现|可以|像是|对于|关于|以及|还是|但是|而且|所以|因为|如果|除了|通过|按照|[A-Za-z]+(?:tok\/s)?|./.source,
].join("|"), "gu");

const NATURAL_BREAK_RE =
  /^(?:还是|以及|可以|但是|而且|所以|就是|因为|如果|对于|关于|除了|不仅|并且|甚至|同时|或者|那么|其实|像是|通过|按照)$/;

const NO_TRAILING_PREP_RE = /^(?:对于|关于|以及|还是|但是|因为|所以|如果|而且|除了|通过|按照|像是)$/;

/**
 * Semantic Chinese caption line-breaker:
 * - Never splits atomic number+unit tokens (6.5%, 41万美元, 第16年末, 225提领).
 * - Prefers punctuation and natural clause boundaries.
 * - Eliminates orphan 1-2 char trailing fragments (such as "有" or "现").
 */
export function segmentCaptionLines(text: string, maxChars = 13): string[] {
  const cleaned = text.trim();
  if (!cleaned) return [];

  // Split only on true clause punctuation (NEVER split inside decimals like 6.5% or grouped numbers 1,200).
  const rawClauses = cleaned
    .split(/(?<=[。！？；!?;])|(?<=[,，])(?![0-9０-９]{3}(?![0-9０-９]))/u)
    .map(c => c.trim())
    .filter(Boolean);

  // Merge adjacent very short clauses if their combined stripped length fits maxChars.
  const clauses: string[] = [];
  for (const clause of rawClauses) {
    const bare = clause.replace(/[，。！？、；：,.!?;:\s]+$/gu, "");
    if (!bare) continue;
    const prev = clauses[clauses.length - 1];
    if (prev && Array.from(prev).length + Array.from(bare).length <= maxChars) {
      clauses[clauses.length - 1] = prev + clause;
    } else {
      clauses.push(clause);
    }
  }

  const lines: string[] = [];
  for (const clause of clauses) {
    const stripped = clause.replace(/^[，、；,\s]+|[，。、；,\s]+$/gu, "");
    if (!stripped) continue;
    const len = Array.from(stripped).length;
    if (len <= maxChars) {
      lines.push(stripped);
      continue;
    }
    // Tokenize preserving atomic financial units.
    const tokens = stripped.match(ATOMIC_TOKEN_RE) ?? Array.from(stripped);
    const pieces: string[] = [];
    let cur = "";
    const curLen = () => Array.from(cur).length;
    for (let i = 0; i < tokens.length; i++) {
      const tok = tokens[i]!;
      const tokLen = Array.from(tok).length;
      const nextTokLen = Array.from(tokens[i + 1] ?? "").length;
      const isPunct = /^[，。！？、；：,.!?;:]$/.test(tok);
      // Never strand a preposition/conjunction at line-end when its object spills to the next line.
      const pair = tok + (tokens[i + 1] ?? "");
      const isBreakWord = NATURAL_BREAK_RE.test(tok) || NATURAL_BREAK_RE.test(pair);
      if (
        cur &&
        curLen() >= 6 &&
        ((NO_TRAILING_PREP_RE.test(tok) && curLen() + tokLen + nextTokLen > maxChars) ||
          (isBreakWord && curLen() + tokLen > maxChars - 2))
      ) {
        pieces.push(cur);
        cur = "";
      }
      if (cur && !isPunct && curLen() + tokLen > maxChars) {
        pieces.push(cur);
        cur = "";
      }
      cur += tok;
    }
    if (cur) pieces.push(cur);

    // Rebalance if last piece is an orphan (<= 3 chars) and previous piece can lend a balanced half.
    if (pieces.length >= 2) {
      const last = pieces[pieces.length - 1]!;
      const prev = pieces[pieces.length - 2]!;
      if (Array.from(last).length <= 3) {
        const merged = prev + last;
        const mTokens = merged.match(ATOMIC_TOKEN_RE) ?? Array.from(merged);
        const half = Math.ceil(Array.from(merged).length / 2);
        let left = "";
        let right = "";
        for (const t of mTokens) {
          if (!right && (Array.from(left).length + Array.from(t).length <= half || !left)) left += t;
          else right += t;
        }
        if (right && Array.from(right).length >= 3 && Array.from(left).length <= maxChars) {
          pieces[pieces.length - 2] = left;
          pieces[pieces.length - 1] = right;
        }
      }
    }
    lines.push(...pieces.map(p => p.replace(/^[，、；,\s]+|[，。、；,\s]+$/gu, "")).filter(Boolean));
  }

  return lines;
}

const GOLD_PATTERN = new RegExp([
  year, amount + "\\s*(?:" + unit + "|提领|提取)",
  /提领的能力|非常能打|提取的方式|具体回报|却能|香港储蓄险|(?<![0-9０-９])(?:225|555|567|236)(?![0-9０-９])|[两二五]年交|(?<![无零非不未有]|无法|不能|不可|不会|未必)保证(?:回报|收益)|归原红利|复归红利|终期红利|现价回本|现金流|养老金|星河尊享2|总保费/.source,
].join("|"), "gu");
const ALERT_PATTERN = new RegExp([warning, "望而却步", range, signedLoss].join("|"), "gu");

/**
 * Splits a caption line into normal / Tier-A gold / Tier-B coral-alert tokens.
 * Caps highlighted tokens at 2 per line so typography stays editorial and clean.
 */
export function tokenizeCaption(line: string): CaptionToken[] {
  if (!line) return [];
  interface MatchSpan { start: number; end: number; tier: "gold" | "alert"; text: string }
  const spans: MatchSpan[] = [];
  for (const [re, tier] of [[GOLD_PATTERN, "gold"], [ALERT_PATTERN, "alert"]] as const) {
    re.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = re.exec(line)) !== null) {
      if (!m[0]) break;
      spans.push({ start: m.index, end: m.index + m[0].length, tier, text: m[0] });
    }
  }
  spans.sort((a, b) => Number(b.tier === "alert") - Number(a.tier === "alert") || a.start - b.start || (b.end - b.start) - (a.end - a.start));
  const accepted: MatchSpan[] = [];
  for (const s of spans) {
    if (accepted.length >= 2) break;
    if (accepted.some(prev => s.start < prev.end && prev.start < s.end)) continue;
    accepted.push(s);
  }
  accepted.sort((a, b) => a.start - b.start);

  const tokens: CaptionToken[] = [];
  let cursor = 0;
  for (const s of accepted) {
    if (s.start > cursor) {
      tokens.push({ text: line.slice(cursor, s.start), tier: "normal", isNumeric: false });
    }
    tokens.push({
      text: s.text,
      tier: s.tier,
      isNumeric: /[0-9０-９]/.test(s.text),
    });
    cursor = s.end;
  }
  if (cursor < line.length) {
    tokens.push({ text: line.slice(cursor), tier: "normal", isNumeric: false });
  }
  return tokens;
}

/** Estimates rendered pixel width of a CJK + Latin/digit string at fontSize. */
export function estimateTextWidth(text: string, fontSize: number, condensedDigits = false, serif = false): number {
  let em = 0;
  for (const ch of Array.from(text)) {
    if (/[\u200B-\u200D\u2060\uFEFF\uFE0E\uFE0F]/u.test(ch)) continue;
    if (/[\d.,%+-]/.test(ch)) em += condensedDigits ? 0.50 : 0.60;
    else if (/[A-Za-z]/.test(ch)) em += 0.56;
    else if (/[\s]/.test(ch)) em += serif ? 0.25 : 0.30;
    else if (ch === "·") em += serif ? 0.34 : 0.44;
    else if (/[，。！？、；：（）()]/.test(ch)) em += serif ? 0.68 : 0.72;
    else em += serif ? 1.00 : 1.01;
  }
  return em * fontSize;
}

export interface SanitizedPlanTable {
  validRows: string[][];
  skippedCodes: string[];
  headers: string[];
  highlightIndex: number;
}

const isPlaceholderCell = (cell: string | undefined) => {
  const s = (cell ?? "").trim();
  return !s || /^[—–\-]+$/.test(s);
};

/**
 * Blueprint G4 zero-empty-row hygiene:
 * - Removes rows whose detail columns are all "—" placeholders (e.g. 567=—=—=—)
 *   and demotes their scheme codes to a clean footnote list.
 * - Drops any trailing column that is "—" across all remaining valid rows.
 */
export function sanitizePlanRows(rawPlans: string[][], highlight1Based: number): SanitizedPlanTable {
  const validRows: string[][] = [];
  const skippedCodes: string[] = [];
  let mappedHighlight = 0;

  rawPlans.forEach((row, idx) => {
    const code = (row[0] ?? "").trim();
    const details = row.slice(1);
    const hasRealDetail = details.some(cell => !isPlaceholderCell(cell));
    if (!hasRealDetail) {
      if (code && !isPlaceholderCell(code)) skippedCodes.push(code);
      return;
    }
    if (idx === highlight1Based - 1) mappedHighlight = validRows.length;
    validRows.push(row.map(c => c.trim()));
  });

  if (validRows.length === 0) {
    return {
      validRows: [],
      skippedCodes,
      headers: [],
      highlightIndex: -1,
    };
  }

  const rows = validRows;
  const maxCols = Math.max(1, ...rows.map(r => r.length));
  const isCodeSchema = rows.every(r => /^\d{3}$/.test(r[0] ?? "") && /年交$/.test(r[3] ?? ""));
  const baseHeaders = isCodeSchema
    ? ["方案", "缴费期", "开始提领", "每年提取"]
    : ["方案", "开始提领", "每年提取", "期限"];

  const normalizedRows = rows.map(r =>
    isCodeSchema ? [r[0] ?? "", r[3] ?? "", r[1] ?? "", r[2] ?? ""] : r,
  );

  // Keep column 0 and any column that contains at least one real value.
  const keptIndices: number[] = [];
  for (let col = 0; col < Math.min(maxCols, baseHeaders.length); col++) {
    if (col === 0 || normalizedRows.some(r => !isPlaceholderCell(r[col]))) {
      keptIndices.push(col);
    }
  }

  return {
    validRows: normalizedRows.map(r => keptIndices.map(c => r[c] ?? "")),
    skippedCodes,
    headers: keptIndices.map(c => baseHeaders[c] ?? ""),
    highlightIndex: Math.max(0, Math.min(normalizedRows.length - 1, mappedHighlight)),
  };
}

export type DistilledOverlay =
  | { kind: "skip" }
  | {
      kind: "contrast";
      leftTag: string;
      leftHeadline: string;
      leftSub: string;
      rightTag: string;
      rightHeadline: string;
      rightSub: string;
      pivotRatio: number;
    }
  | {
      kind: "kpi-stamp";
      kicker: string;
      numberStr: string;
      unitStr: string;
      label: string;
      stamp: string;
      highlightText: string;
      isRisk: boolean;
    }
  | {
      kind: "paper-quote";
      kicker: string;
      serifLine: string;
      highlightWord: string;
      secondHighlight?: string;
      subNote: string;
      isRisk: boolean;
    }
  | {
      kind: "obsidian-highlight";
      kicker: string;
      headline: string;
      highlightWord: string;
      subLabel: string;
      tone: "gold" | "coral";
    }
  | {
      kind: "pillars";
      kicker: string;
      items: Array<{ icon: "wallet" | "gift" | "chart" | "shield" | "spark"; title: string; subtitle: string; badge: string }>;
    };

const FILLER_PREFIX_RE =
  /^(?:那在我看来|在我看来|那其实|其实|那这样|那么|那市场上现在|那第一个是|那我也|那假设我们以?|那另外|那接着|然后|就是|可以说|简单来说|像我说的|而|但是)[，,、\s]*/gu;

const META_TRANSITION_RE =
  /(?:三个非常大的优势|几个优势|接下来|简单介绍|简单解释|展开讲|举两个例子|举个例子|总结一下|到这里了|关注|收藏)/;


const CLEAN_WINDOW_START_RE = /(?:今年|预计|年化|预期|实际|收益|回报|保证|红利|提领|提取|现金|保单|退保|亏损|风险|产品|方案)/g;

/**
 * Extracts a compact verbatim substring (target <= maxChars) anchored around a key financial token.
 * Guarantees that no numeric range, ASCII/Unicode minus sign, or financial unit is ever sliced mid-token.
 */
export function extractAnchorWindow(text: string, anchor: string | undefined, maxChars: number): string {
  const trimmed = text.trim();
  if (!trimmed || trimmed.length <= maxChars) return trimmed;

  const clauses = trimmed.split(/[；;。！？]|[,，](?![0-9０-９]{3}(?![0-9０-９]))/u).map(s => s.trim()).filter(Boolean);
  let clause = clauses[0] ?? trimmed;
  if (anchor) {
    const hit = clauses.find(c => c.includes(anchor));
    if (hit) clause = hit;
  } else {
    NUMERIC_TOKEN_RE.lastIndex = 0;
    const hit = clauses.find(c => {
      NUMERIC_TOKEN_RE.lastIndex = 0;
      return NUMERIC_TOKEN_RE.test(c);
    });
    if (hit) clause = hit;
  }

  if (clause.length <= maxChars) return clause;

  // Identify protected numeric/anchor span inside clause.
  let aStart = -1;
  let aEnd = -1;
  if (anchor) {
    const idx = clause.indexOf(anchor);
    if (idx >= 0) {
      aStart = idx;
      aEnd = idx + anchor.length;
    }
  }
  if (aStart < 0) {
    NUMERIC_TOKEN_RE.lastIndex = 0;
    const m = NUMERIC_TOKEN_RE.exec(clause);
    if (m) {
      aStart = m.index;
      aEnd = m.index + m[0].length;
    }
  }

  let winStart = 0;
  let winEnd = maxChars;
  if (aStart >= 0) {

    if (aEnd <= maxChars) {
      winStart = 0;
      winEnd = maxChars;
    } else {
      winEnd = Math.min(clause.length, aEnd);
      winStart = Math.min(aStart, Math.max(0, winEnd - maxChars));
      // Prefer snapping winStart forward to a clean phrase boundary when >= 4 chars of leading context remain.
      CLEAN_WINDOW_START_RE.lastIndex = winStart;
      let snapMatch: RegExpExecArray | null;
      while ((snapMatch = CLEAN_WINDOW_START_RE.exec(clause)) !== null) {
        if (snapMatch.index > winStart && aStart - snapMatch.index >= 4) {
          winStart = snapMatch.index;
          break;
        }
        if (snapMatch.index >= aStart) break;
      }
    }
  }

  // Keep the qualifier even when the clean-start heuristic snapped past it.
  const qualifiers = [...clause.matchAll(new RegExp(denial + "|并非|并不|不代表|无法|不能|没有|不可|未必|不|非|未", "gu"))];
  const nearest = qualifiers.filter(m => m.index <= aStart).at(-1);
  if (nearest) winStart = Math.min(winStart, nearest.index);
  for (const m of qualifiers) {
    if (m.index < winStart && winStart < m.index + m[0].length) winStart = m.index;
    if (m.index < winEnd) winEnd = Math.max(winEnd, m.index + m[0].length);
  }
  // Never bisect any numeric/range/signed token at either window edge.
  NUMERIC_TOKEN_RE.lastIndex = 0;
  let nm: RegExpExecArray | null;
  while ((nm = NUMERIC_TOKEN_RE.exec(clause)) !== null) {
    const tStart = nm.index;
    const tEnd = nm.index + nm[0].length;
    if (tStart < winStart && winStart < tEnd) winStart = tStart;
    if (tStart < winEnd && winEnd < tEnd) winEnd = tEnd;
  }

  return clause.slice(winStart, winEnd).trim();
}

function cleanOralCopy(raw: string): string {
  return raw
    .replace(FILLER_PREFIX_RE, "")
    .replace(/[啊呢吧嘛哦呀]+[，,。！？!\s]*/gu, "，")
    .replace(/^[，,、。\s]+|[，,、。\s]+$/gu, "")
    .replace(/，{2,}/g, "，")
    .trim();
}

function pickIcon(text: string, idx: number): "wallet" | "gift" | "chart" | "shield" | "spark" {
  if (/保证|工资|安全|底|条款|稳/.test(text)) return "shield";
  if (/红利|年终奖|派发|分红/.test(text)) return "gift";
  if (/提领|现金|养老|钱包|保费/.test(text)) return "wallet";
  if (/增值|复利|股票|回报|曲线/.test(text)) return "chart";
  return (["wallet", "shield", "chart", "gift", "spark"] as const)[idx % 5]!;
}

/**
 * Blueprint G1/G2/G3 Anti-Parrot Overlay Distiller:
 * Converts raw director overlay shots into high-density commercial motifs (Motifs 1, 2, 3, 6, 7),
 * suppressing filler transition sentences into clean human breathing room.
 * 100% grounded in the original verbatim shot/transcript facts — zero fabricated numbers.
 */
export function distillOverlayShot(shot: CompiledShot, transcript: TimedTranscript): DistilledOverlay {
  const id = shot.effect.id;
  const p = shot.mergedParams;

  // Motif 7: Talking points / analogy columns / step flow cards -> structured pillars!
  if (id === "analogy-columns") {
    const cols = ((p.columns as string[] | undefined) ?? []).slice(0, 3);
    if (cols.length) {
      return {
        kind: "pillars",
        kicker: String(p.heading ?? "核心拆解"),
        items: cols.map((row, idx) => {
          const [concept = "", analogy = "", note = ""] = row.split("=").map(s => s.trim());
          return {
            icon: pickIcon(concept + analogy, idx),
            title: analogy || concept,
            subtitle: concept,
            badge: note || "核心特性",
          };
        }),
      };
    }
  }
  if (id === "talking-points-rail" || id === "step-flow-cards") {
    const list = ((p.points ?? p.steps) as string[] | undefined)?.slice(0, 3) ?? [];
    if (list.length) {
      return {
        kind: "pillars",
        kicker: String(p.heading ?? "核心要点"),
        items: list.map((raw, idx) => {
          const [left, right] = raw.split("=").map(s => s.trim());
          return {
            icon: pickIcon(raw, idx),
            title: right || left || raw,
            subtitle: right ? (left ?? "") : `要点 0${idx + 1}`,
            badge: `0${idx + 1}`,
          };
        }),
      };
    }
  }

  const rawBody =
    id === "host-evidence-dock"
      ? String(p.evidenceLabel ?? "")
      : String(p.headline ?? p.keyword ?? p.quote ?? "");
  const rawHeading = String(p.heading ?? p.kicker ?? p.sourceLabel ?? p.leadText ?? "");
  const rawFull = (negative.test(shot.notes ?? "") ? shot.notes! : rawBody || shot.notes || "").trim();
  const cleaned = cleanOralCopy(rawFull);
  if (!cleaned) return { kind: "skip" };

  const isRisk = RISK_RE.test(rawFull);

  // 1. Suppress pure meta-transition filler sentences (G1/G2 breathing room).
  const hasNumericEntity = /\d+(?:\.\d+)?(?:%|％|万?美元|万?港元|万元|年|倍)|(?:225|555|567|236)/.test(cleaned);
  if (!hasNumericEntity && !isRisk && META_TRANSITION_RE.test(cleaned)) {
    return { kind: "skip" };
  }

  // 2. Motif 3: Detect Contrast Pivot ("但是...却能轻松实现") paired with preceding pain-point context!
  if (!negative.test(rawFull) && /^(?:但是|但|却|反观|不过)/.test(rawFull.trim()) && /(?:轻松|实现|领先|碾压|强|稳)/.test(cleaned)) {
    const recentWindow = transcript.sentences
      .filter(s => s.endMs <= shot.startMs + 200 && shot.startMs - s.endMs <= 7500)
      .reverse();
    const prevPain = recentWindow.find(s => /(?:很多产品|常规|传统|大多数|望而却步|断单|拉低|调整)/.test(s.text));
    if (prevPain) {
      const recentText = recentWindow.map(s => s.text).join(" ");
      const schemeMatch = recentText.match(/(225提领|555提领|567提取|(?<![无零非不未有]|无法|不能|不可|不会|未必)保证收益|归原红利)/);
      const scheme = schemeMatch?.[1] ?? "";
      const rightName = cleaned.match(/(星河尊享2|永明)/)?.[1] ?? "当前方案";
      const leftPain = recentText.includes("望而却步")
        ? (scheme ? `${scheme}望而却步` : "常规方案望而却步")
        : recentText.includes("断单")
          ? "提领过半易断单"
          : "常规方案受限";
      const leftSub = recentText.includes("断单") ? "提领过半易断单" : "对比参照";
      const rightWin = cleaned.includes("轻松") ? "轻松实现" : "稳定兑现";
      return {
        kind: "contrast",
        leftTag: "市场常规产品",
        leftHeadline: leftPain,
        leftSub,
        rightTag: rightName,
        rightHeadline: rightWin,
        rightSub: scheme || "对比优势",
        pivotRatio: 0.25,
      };
    }
  }

  // 3. Motif 2: Hook or single-hero quantitative KPI -> Giant Condensed Odometer + Stamp Drop!
  // Never collapse numeric ranges (e.g. "3-5%", "3%至5%", "-3%至+5%") or negative numbers
  // (ASCII "-" or Unicode minus U+2212 "−") into an unsigned celebratory single-number KPI.
  const RANGE_RE = new RegExp(range, "u");
  const SIGNED_NEG_RE = new RegExp(signedLoss, "u");
  const hasRange = RANGE_RE.test(cleaned);
  const hasNegativeMetric = SIGNED_NEG_RE.test(cleaned);

  if (hasRange || hasNegativeMetric) {
    const tokenMatch = cleaned.match(hasRange ? RANGE_RE : SIGNED_NEG_RE);
    const anchor = tokenMatch?.[0]?.trim();
    const compact = extractAnchorWindow(cleaned, anchor, 16);
    return {
      kind: "obsidian-highlight",
      kicker: rawHeading && rawHeading.length <= 8 && rawHeading !== compact ? rawHeading : (hasNegativeMetric ? "收益提示" : "区间说明"),
      headline: compact,
      highlightWord: anchor ?? compact.slice(0, Math.min(6, compact.length)),
      subLabel: "",
      tone: hasNegativeMetric || isRisk ? "coral" : "gold",
    };
  }

  const normalized = cleaned.normalize("NFKC");
  const kpiMatch = normalized.match(/(?<![\d\-−])(\d+(?:[.,]\d+)?)\s*(%|％|万美元|万港元|万元|年交|年末|年|倍)/u);
  if (kpiMatch && !negative.test(rawFull)) {
    const numberStr = kpiMatch[1]!;
    const unitRaw = kpiMatch[2]!;
    const unitStr = unitRaw === "％" ? "%" : unitRaw;
    const isHook = id === "hook-title-card";
    if (isHook) {
      const matchedProduct = cleaned.match(/(永明的?星河尊享2|星河尊享2)/)?.[1]?.replace("的", " · ");
      const kicker = matchedProduct ?? (rawHeading && rawHeading !== "开场" && rawHeading.length <= 10 ? rawHeading : "核心焦点");
      const label = matchedProduct && cleaned.includes("非常强")
        ? "高能储蓄分红代表"
        : normalized.replace(kpiMatch[0], "").replace(/[，,。]+/g, " ").trim().slice(0, 12) || rawHeading || "核心亮点";
      return {
        kind: "kpi-stamp",
        kicker,
        numberStr,
        unitStr: cleaned.includes("时代") ? `${unitStr}时代` : unitStr,
        label,
        stamp: "核心主打",
        highlightText: `${numberStr}${unitStr}`,
        isRisk: false,
      };
    }
    // Single-metric highlight (e.g. "每年可以领取总保费的5%" or "两年交，总保费40万美元来举例子")
    if (/(?:总保费|领取|提取|保证收益|占比|保底|回本)/.test(cleaned) && !/(?:225提领|555提领|567提取)/.test(cleaned)) {
      const isExample = /例子|假设|案例/.test(cleaned);
      const isAnnualRate = /每年.*领取|年年.*提取/.test(cleaned);
      const label = isExample
        ? (cleaned.includes("两年交") ? "两年交 · 总保费案例" : "演示总保费案例")
        : isAnnualRate
          ? "每年按总保费领取"
          : normalized.replace(kpiMatch[0], "").replace(/[，,。]+/g, " ").trim().slice(0, 12) || "关键指标";
      return {
        kind: "kpi-stamp",
        kicker: isExample ? "演示口径" : isAnnualRate ? "提领比例" : rawHeading || "核心数据",
        numberStr,
        unitStr: isAnnualRate ? `${unitStr} / 年` : unitStr,
        label,
        stamp: isExample ? "演示案例" : isAnnualRate ? "持续领取" : "核心指标",
        highlightText: `${numberStr}${unitStr}`,
        isRisk: false,
      };
    }
  }

  // 4. Motif 1 / Motif 6: Policy / Risk Excerpt or Analogy -> Warm Xuan Paper Clipping + Vox Highlighter!
  if (isRisk) {
    const hl = cleaned.match(RISK_RE)?.[0];
    const concise = extractAnchorWindow(cleaned, hl, 14);
    return {
      kind: "paper-quote",
      kicker: "条款与风险提示",
      serifLine: concise,
      highlightWord: hl ?? concise.slice(0, 4),
      subNote: "以正式保单条款为准",
      isRisk: true,
    };
  }
  if (/像|养老金|现金流|源源不断/.test(cleaned)) {
    const hasPension = cleaned.includes("养老金");
    const hasCashflow = cleaned.includes("现金流");
    const serifLine =
      hasPension && hasCashflow
        ? "像养老金一样 · 源源不断现金流"
        : extractAnchorWindow(cleaned, hasPension ? "养老金" : "现金流", 14);
    return {
      kind: "paper-quote",
      kicker: "通俗类比 · 机制解读",
      serifLine,
      highlightWord: hasPension ? "养老金" : "现金流",
      secondHighlight: hasPension && hasCashflow ? "现金流" : undefined,
      subNote: "香港储蓄险提领机制",
      isRisk: false,
    };
  }

  // 5. Motif 1: Obsidian Dark Highlight Card (≤14 chars distilled, zero fabricated scheme names!)
  if (/(?:望而却步|断单)/.test(cleaned)) {
    const scheme = cleaned.match(/(225提领|555提领|567提取)/)?.[1];
    const headline = scheme
      ? `多数产品对${scheme}望而却步`
      : extractAnchorWindow(cleaned, cleaned.includes("望而却步") ? "望而却步" : "断单", 14);
    return {
      kind: "obsidian-highlight",
      kicker: "行业痛点",
      headline,
      highlightWord: scheme ?? (cleaned.includes("望而却步") ? "望而却步" : "断单"),
      subLabel: scheme ? "对比常规产品" : "",
      tone: "coral",
    };
  }
  const schemePair = cleaned.match(/([两二五]年交).*?(225提领|555提领|567提取)/);
  if (schemePair) {
    return {
      kind: "obsidian-highlight",
      kicker: "提领方式",
      headline: `${schemePair[1]} · 实现${schemePair[2]}`,
      highlightWord: schemePair[2]!,
      subLabel: "灵活提取方案",
      tone: "gold",
    };
  }

  // Clean general fallback: compact concise headline (<= 14 chars), preserving full numeric tokens.
  const goldHit = cleaned.match(GOLD_PATTERN)?.[0];
  const compact = extractAnchorWindow(cleaned, goldHit, 14);
  if (!compact) return { kind: "skip" };
  const hlMatch = compact.match(GOLD_PATTERN);
  return {
    kind: "obsidian-highlight",
    kicker: rawHeading && rawHeading.length <= 8 && rawHeading !== compact ? rawHeading : "重点提炼",
    headline: compact,
    highlightWord: hlMatch?.[0] ?? compact.slice(0, Math.min(4, compact.length)),
    subLabel: "",
    tone: "gold",
  };
}
