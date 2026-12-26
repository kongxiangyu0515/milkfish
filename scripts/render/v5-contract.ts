import type {
  CameraBeat, CaptionBeatAnnotation, ChapterSegment, MaterialVariant,
  MotifKind, RhythmTier, ShotV5Directive, V5CommercialPlan,
} from "@milkfish/director";
export type {
  CameraBeat, CaptionBeatAnnotation, CaptionSkin, CaptionWordHighlight, ChapterSegment,
  EvidenceCardSpec, HighlightAnchor, KeywordStickerItem, MaterialVariant, MotifKind,
  PipAnchorPreset, RhythmTier, ShotV5Directive, TableFocusStep, V5CommercialPlan, V5ContractVersion,
} from "@milkfish/director";
import type { StoryboardSpec } from "@milkfish/schema";
import type { TimedTranscript } from "@milkfish/director";
import {
  ATOMIC_TOKEN_RE,
  canonicalNumber,
  negative,
  extractAnchorWindow,
  NUMERIC_TOKEN_RE,
  sanitizePlanRows,
  segmentCaptionLines,
  tokenizeCaption,
} from "./distill";

type Cue = TimedTranscript["sentences"][number];
export { negative };
const numbers = (s: string) => s.match(NUMERIC_TOKEN_RE) ?? [];
export function verifyNumbers(text: string, source: string) {
  const valid = new Set(numbers(source).map(canonicalNumber));
  for (const n of numbers(text)) if (!valid.has(canonicalNumber(n))) throw Error("Unverified financial token " + n);
}

function wordTime(c: Cue, offset: number) {
  let pos = 0;
  for (const w of c.words) {
    const start = c.text.indexOf(w.text, pos);
    if (start < 0) continue;
    pos = start + w.text.length;
    if (offset < pos) return w.startMs;
  }
  return Math.round(c.startMs + ((c.endMs - c.startMs) * offset) / Math.max(1, c.text.length));
}

export function timedLines(c: Cue) {
  let cursor = 0;
  return segmentCaptionLines(c.text).map((line) => {
    const text = line.replace(/(?<=提领|提取|[%％])[啊呢吧嘛]+$/u, "");
    const start = Math.max(cursor, c.text.indexOf(text, cursor));
    return {
      text,
      startMs: wordTime(c, start),
      tokens: tokenizeCaption(text)
        .flatMap((t) => {
          if (t.tier !== "normal") return [t];
          const groups: string[] = [];
          for (const atom of t.text.match(ATOMIC_TOKEN_RE) ?? [t.text]) {
            if (groups.at(-1)?.length === 1 && atom.length === 1) groups[groups.length - 1] += atom;
            else groups.push(atom);
          }
          return groups.map((text) => ({ ...t, text }));
        })
        .map((t) => {
          const offset = Math.max(cursor, c.text.indexOf(t.text, cursor));
          cursor = offset + t.text.length;
          return { ...t, startMs: wordTime(c, offset), endMs: wordTime(c, cursor) };
        }),
    };
  });
}

// Fill gaps only with verbatim speech. The board stays schema-valid and carries no renderer fields.
export function commercialBoard(input: StoryboardSpec, t: TimedTranscript): StoryboardSpec {
  const shots = input.shots.map((s) => ({ ...s }));
  for (const s of shots) {
    if (s.effectId === "hook-title-card" && s === shots[0] && s.startMs < 4000)
      s.startMs = t.sentences[0]?.startMs ?? 0;
    if (s.effectId === "insurance-metrics") {
      s.layoutMode = "overlay";
      const c = t.sentences.find((c) => c.text === s.notes);
      if (c && /每年.*%/.test(c.text)) s.endMs = Math.min(c.endMs + 400, s.endMs);
      if (c && /年交/.test(c.text) && !/%/.test(c.text)) s.endMs = Math.min(s.endMs, c.endMs);
    }
    if (negative.test(s.notes ?? "")) delete s.sfxHint;
  }
  for (const c of t.sentences) {
    const word = c.text.match(
      /望而却步|却能|养老金|非常能打|总保费的[+−-]?\d+(?:\.\d+)?[%％]|总保费\d+万美元/,
    )?.[0];
    if (!word || c.endMs - c.startMs < 1100 || shots.some((s) => s.startMs < c.endMs && s.endMs > c.startMs))
      continue;
    const id = "speech-" + c.startMs;
    shots.push({
      shotId: id,
      beatId: id,
      effectId: "keyword-callout",
      layoutMode: "overlay",
      notes: c.text,
      startMs: c.startMs,
      endMs: Math.min(c.startMs + 6400, c.endMs),
      params: { keyword: word, leadText: "口播", annotation: c.text, badgeText: "摘录", markerSkew: 0 },
    });
  }
  return { ...input, shots: shots.sort((a, b) => a.startMs - b.startMs) };
}

function chaptersFor(t: TimedTranscript, total: number): ChapterSegment[] {
  const starts = [{ label: "核心亮点", startMs: 0 }];
  for (const [pattern, label] of [
    [/第一个|望而却步/, "提领能力"],
    [/就是.*年交/, "提领规则"],
    [/总结|举两个例子/, "方案对照"],
    [/假设|现价回本/, "回报演示"],
  ] as const) {
    const c = t.sentences.find((c) => c.startMs > starts.at(-1)!.startMs + 3000 && pattern.test(c.text));
    if (c) starts.push({ label, startMs: c.startMs });
  }
  if (starts.length < 3)
    return ["开篇", "解读", "回顾"].map((label, i) => ({
      label,
      index: i + 1,
      id: "ch-" + i,
      startMs: Math.round((total * i) / 3),
      endMs: Math.round((total * (i + 1)) / 3),
    }));
  return starts.map((s, i) => ({
    ...s,
    index: i + 1,
    id: "ch-" + (i + 1),
    endMs: starts[i + 1]?.startMs ?? total,
  }));
}

export function deriveFallbackV5Plan(
  board: StoryboardSpec,
  t: TimedTranscript,
  totalDurationMs = Math.max(1, t.sentences.at(-1)?.endMs ?? 0, board.shots.at(-1)?.endMs ?? 0),
): V5CommercialPlan {
  const chapters = chaptersFor(t, totalDurationMs);
  const shotDirectives: V5CommercialPlan["shotDirectives"] = {};
  const cameraBeats: CameraBeat[] = [];
  const occupied: [number, number][] = [];
  let prev: MaterialVariant | undefined;
  for (const s of board.shots) {
    const { shotId, startMs, endMs, effectId: id } = s;
    const c =
      t.sentences.find((c) => c.text === s.notes && c.endMs >= startMs) ??
      t.sentences.find((c) => c.startMs <= startMs && c.endMs > startMs);
    const raw = c?.text ?? s.notes ?? "";
    const risk = negative.test(raw) || negative.test(s.notes ?? "");
    if (s.notes) verifyNumbers(s.notes, c?.text ?? t.source);
    let motif: MotifKind = "obsidian-highlight",
      material: MaterialVariant = "obsidian-glass";
    const table = id === "withdrawal-summary-table",
      chart = id === "payback-milestones";
    const value = numbers(raw).find((n) => /[%％]|元/.test(n));
    if (table || chart) {
      motif = table ? "spotlight-table" : "growth-milestones";
      material = "paper-excerpt";
    } else if (/却能|但是|相比/.test(raw) && !risk) {
      motif = "contrast-vs";
      material = "obsidian-gold";
    } else if (risk) {
      motif = "browser-loupe";
      material = "browser-evidence";
    } else if (/养老金|像是/.test(raw)) {
      motif = "paper-highlighter";
      material = "paper-excerpt";
    } else if (value && !/555提领/.test(raw)) {
      motif = "kpi-stamp";
      material = id === "hook-title-card" ? "obsidian-glass" : "scrim-hero";
    } else if (/非常能打|等等|举两个例子/.test(raw)) {
      motif = "keyword-stickers";
      material = "keyword-chip";
    } else if (id === "analogy-columns") motif = "metaphor-pillars";
    if (prev === material && !table && !chart) {
      material = prev === "paper-excerpt" ? "browser-evidence" : "paper-excerpt";
      motif = material === "paper-excerpt" ? "paper-highlighter" : "browser-loupe";
    }
    prev = material;
    const rhythmTier: RhythmTier = risk
      ? "calm-risk"
      : table || chart || motif === "contrast-vs"
        ? "steady-data"
        : motif === "kpi-stamp"
          ? "punch-kpi"
          : motif === "keyword-stickers"
            ? "crisp-sticker"
            : material === "obsidian-glass"
              ? "steady-data"
              : "editorial-paper";
    const words =
      raw.match(
        /很多产品|望而却步|断单|养老金|现金流|香港储蓄险|非常能打|非保证|不保证|却能|提领能力|两年交|五年交|归原红利/g,
      ) ?? [];
    const key = raw.match(negative)?.[0] ?? raw.match(/(?:225|555)提领/)?.[0] ?? words[0] ?? numbers(raw)[0] ?? segmentCaptionLines(raw)[0] ?? raw;
    const at = (word: string) => (c ? wordTime(c, Math.max(0, raw.indexOf(word))) : startMs);
    const excerpt = extractAnchorWindow(raw, key, 16);
    const d: ShotV5Directive = {
      shotId,
      beatId: s.beatId ?? shotId,
      chapterId: chapters.filter((x) => x.startMs <= startMs).at(-1)?.id ?? chapters[0]!.id,
      rhythmTier,
      motifKind: motif,
      materialVariant: material,
      isRiskOrNegative: risk,
      allowStamp: !risk && motif === "kpi-stamp",
      verifiedNumericTokens: numbers(raw),
      highlightAnchors: [...new Set([key, ...words.filter(w => !key.includes(w))])].map((word) => ({
        word,
        startMs: at(word) - 35,
        durationMs: 360,
        tone: risk ? "coral" : "vox-yellow",
      })),
    };
    if (motif === "contrast-vs") d.pivotMs = at(raw.includes("却能") ? "却能" : "但是");
    if (motif === "browser-loupe" || motif === "paper-highlighter") {
      const lines = segmentCaptionLines(raw, 16)
        .filter((l) => l !== "那这样")
        .slice(0, 3);
      const focus = lines.find((l) => l.includes(key)) ?? excerpt;
      d.evidenceCard = {
        windowTitle: risk ? "市场观察 · 口播摘录" : "原文摘录",
        excerptLines: lines.includes(focus) ? lines : [focus],
        sourceTag: risk ? "风险提示" : "口播类比",
        loupeWord: focus.includes(key) ? key : undefined,
      };
    }
    if (motif === "keyword-stickers")
      d.keywordStickers = (words.length ? words : numbers(raw).filter((n) => n.length >= 2 && n.length <= 6))
        .slice(0, 3)
        .map((text, i) => ({
          text,
          atMs: Math.max(0, at(text) - startMs - 60),
          style: i ? "amber-pill" : "klein-block",
        }));
    if (table) {
      const rows = sanitizePlanRows(
        ((s.params?.plans ?? []) as string[]).map((r) => r.split("=")),
        1,
      );
      d.tableFocusSteps = rows.validRows.map((r, i) => ({
        rowIndex: i,
        colIndex: r.length - 1,
        atMs: Math.round((i * (endMs - startMs - 680)) / rows.validRows.length),
      }));
    }
    if (motif === "metaphor-pillars") {
      d.tableFocusSteps = words
        .slice(0, 3)
        .map((word, rowIndex) => ({ rowIndex, atMs: Math.max(0, at(word) - startMs) }));
    }
    if (table || chart) {
      d.pipAnchor = chart ? "pip-tr" : "pip-br";
      const data = (s.params?.plans ?? s.params?.metrics ?? []) as string[];
      for (const row of data) verifyNumbers(row, t.source);
      d.verifiedNumericTokens = data.flatMap(numbers);
    }
    if (
      !risk &&
      (motif === "contrast-vs" || motif === "kpi-stamp") &&
      cameraBeats.length < 5 &&
      startMs >= (cameraBeats.at(-1)?.startMs ?? -6000) + 6000
    )
      cameraBeats.push({ startMs, endMs, scaleTo: 1.055, anchorX: 0.5, anchorY: 0.38, vignetteOpacity: 0.26 });
    occupied.push([startMs - (rhythmTier === "crisp-sticker" ? 60 : 90), endMs]);
    shotDirectives[shotId] = d;
  }
  let last = -12000,
    burstCount = 0;
  const captionAnnotations = t.sentences.map((c) => {
    const a: CaptionBeatAnnotation = {
      sentenceStartMs: c.startMs,
      sentenceEndMs: c.endMs,
      highlights: timedLines(c).flatMap((l) =>
        l.tokens.flatMap((w) =>
          w.tier === "normal" ? [] : [{ text: w.text, tier: w.tier, startMs: w.startMs, endMs: w.endMs }],
        ),
      ),
    };
    const phrase = c.text.match(/三个(?:非常大的)?优势|两个例子|一样样都强|非常能打|源源不断|轻松实现|优势|保存一下/)?.[0];
    const text = phrase?.replace("三个非常大的优势", "三个优势");
    if (text && text.length <= 5 && !negative.test(c.text) && burstCount < Math.floor(totalDurationMs / 12000)) {
      const startMs = wordTime(c, c.text.indexOf(phrase!)),
        endMs = Math.min(c.endMs, startMs + 1150);
      if (
        startMs - last >= 12000 &&
        endMs - startMs >= 700 &&
        !board.shots.some((s) => s.startMs - 90 < endMs && s.endMs > startMs)
      ) {
        a.burstWord = { text, startMs, endMs, tone: "gold" };
        last = startMs;
        occupied.push([startMs, endMs]);
        burstCount++;
      }
    }
    return a;
  });
  let covered = 0, until = 0;
  for (const [start, end] of occupied.sort(([a], [b]) => a - b)) {
    covered += Math.max(0, Math.min(totalDurationMs, end) - Math.max(until, start));
    until = Math.max(until, end);
  }
  return {
    version: "5.0.0",
    domainPack: "finance-insurance",
    totalDurationMs,
    chapters,
    shotDirectives,
    cameraBeats,
    captionAnnotations,
    defaultComplianceText: "演示数据非保证，实际权益以保单条款为准",
    metrics: {
      burstCount,
      cleanTalkingHeadRatio: 1 - covered / Math.max(1, totalDurationMs),
      distinctMaterialsUsed: new Set(Object.values(shotDirectives).map((d) => d.materialVariant)).size,
    },
  };
}

/** Keep the strict storyboard separate from the render clock and director metadata. */
export function resolveCommercialRender(
  board: StoryboardSpec, transcript: TimedTranscript, durationMs: number, plan?: V5CommercialPlan,
) {
  if (!plan) {
    const legacy = commercialBoard(board, transcript);
    return { board: legacy, v5Plan: deriveFallbackV5Plan(legacy, transcript, durationMs) };
  }
  // The edit can retain silence beyond the final cue. Stretch just the last rail segment.
  if (durationMs <= plan.totalDurationMs) return { board, v5Plan: plan };
  const chapters = plan.chapters.map((chapter, i) =>
    i === plan.chapters.length - 1 ? { ...chapter, endMs: durationMs } : chapter);
  return { board, v5Plan: { ...plan, totalDurationMs: durationMs, chapters } };
}
