import { describe, expect, it } from "vitest";
import { safeFragment } from "./v5-facts";
import { informationGain } from "./information-gain";
import { extractFinancialFacts } from "./finance-playbook";
import { applyStoryboardDraftPatch, applyStoryboardPatch, auditV5FinancialFacts, buildV5CommercialPlan, directStoryboard, isRiskOrNegative,
  numericFacts, parseSubtitles, resolveCaptionSkin, withV5Plan, type DirectorStoryboard } from "./index";

// Exact source offsets, independent of the domain pack's effect-selection rules.
function fixture(lines: string[], stride = 7000): DirectorStoryboard {
  let source = "";
  const sentences = lines.map((text, i) => {
    const start = source.length;
    source += text + "\n";
    return { text, sourceSpan: { start, end: start + text.length }, words: [],
      startMs: i * stride, endMs: i * stride + stride - 100 };
  });
  return { domainPack: "finance-insurance", paletteId: "neutral", audit: [], minSpacingMs: 0, mode: "rules",
    transcript: { source, sentences, durationMs: stride * lines.length, origin: "external" },
    shots: sentences.map(({words, ...s}, i) => ({ ...s, beatId: String(i), entities: [], locked: false,
      effectId: "keyword-callout", params: {}, intent: "focus", layoutMode: "full-card",
      sfxHint: "impact-boom", endMs: s.startMs + Math.min(2800, stride - 100) })) };
}

describe("V5 scheduling", () => {
  it("invalidates draft plans and rebuilds finalized patches with the same risk protection", () => {
    const board = withV5Plan(fixture(["演示收益6%"]));
    const ops = [{ op: "set_sfx", beatId: "0", sfxHint: "ding" }] as const;
    const draft = applyStoryboardDraftPatch(board, ops);
    expect(draft.v5Plan).toBeUndefined();
    expect(draft.shots[0]?.sfxHint).toBeNull();
    const final = applyStoryboardPatch(board, ops);
    expect(final.v5Plan).toEqual(buildV5CommercialPlan(final));
    expect(final.v5Plan).not.toBe(board.v5Plan);
    expect(final.shots[0]?.sfxHint).toBeNull();
  });

  it("rotates materials, covers the chapter rail and preserves both caption skins", () => {
    const board = fixture(["保费12万元", "提领方案", "合同条款", "合同条款", "但是方案不同", "无保证收益", "现金价值54.7万美元"]);
    const p = buildV5CommercialPlan(board);
    expect(buildV5CommercialPlan(board)).toEqual(p);
    expect(p.version).toBe("5.0.0");
    expect(p.chapters.length).toBeGreaterThanOrEqual(3);
    expect(p.chapters.length).toBeLessThanOrEqual(5);
    p.chapters.forEach((c,i) => {
      expect(c.index).toBe(i+1);
      expect(c.label.length).toBeLessThanOrEqual(6);
      expect(c.startMs).toBe(p.chapters[i-1]?.endMs ?? 0);
      expect(c.endMs).toBeGreaterThan(c.startMs);
    });
    expect(p.chapters[p.chapters.length-1]!.endMs).toBe(p.totalDurationMs);
    const ds = Object.values(p.shotDirectives);
    expect(new Set(ds.map(d => d.rhythmTier)).size).toBe(5);
    expect(p.metrics.distinctMaterialsUsed).toBeGreaterThanOrEqual(3);
    ds.forEach((d,i) => expect(d.materialVariant).not.toBe(ds[i-1]?.materialVariant));
    expect(ds[1]!.keywordStickers?.[0]?.text).toBe("提领");
    expect(resolveCaptionSkin(ds[2])).toBe("editorial-stroke");
    expect(resolveCaptionSkin()).toBe("dark-pill");
    expect(ds[2]!.evidenceCard).toMatchObject({ excerptLines: ["合同条款"], loupeWord: "合同" });
    expect(ds[4]!.motifKind).toBe("contrast-vs");
  });

  it("uses measured ASR offsets for the brush, pivot and caption", () => {
    const board = fixture(["前文但是保费12万元"]);
    board.transcript.sentences[0]!.words = [
      { text: "前文", sourceSpan: { start: 0, end: 2 }, startMs: 0, endMs: 1200 },
      { text: "但是", sourceSpan: { start: 2, end: 4 }, startMs: 1600, endMs: 2100 },
      { text: "保费", sourceSpan: { start: 4, end: 6 }, startMs: 2300, endMs: 2600 },
      { text: "12万元", sourceSpan: { start: 6, end: 10 }, startMs: 2700, endMs: 3400 },
    ];
    const p = buildV5CommercialPlan(board);
    const d = p.shotDirectives["beat-0"]!;
    expect(d.pivotMs).toBe(1540);
    expect(d.highlightAnchors?.find(a => a.word === "12万元")).toMatchObject({ startMs: 2665, durationMs: 360 });
    expect(p.captionAnnotations[0]!.highlights.find(h => h.text === "12万元")?.startMs).toBe(2700);
  });

  it("spaces stamps and excludes product versions and plan codes", () => {
    const p = buildV5CommercialPlan(fixture(["保费12万元","保费20万元","保费15万元","225提领","产品2"], 2000));
    expect(Object.values(p.shotDirectives).map(d => d.allowStamp)).toEqual([true,false,true,false,false]);
  });

  it("keeps the product version out of the opening KPI and avoids verdicts on paired plan IDs", () => {
    const b = fixture(["产品2在6.5%时代", "对于225提领望而却步", "分别是225和567提取"]);
    b.shots[0]!.effectId = "hook-title-card";
    b.shots[0]!.params = { headline: "6.5%时代", subheadline: "产品2" };
    b.shots[2]!.effectId = "insurance-metrics";
    b.shots[2]!.params = { metrics: ["方案编号=225", "方案编号=567"] };
    const p = buildV5CommercialPlan(b);
    expect(p.shotDirectives["beat-0"]).toMatchObject({
      motifKind: "kpi-stamp", verifiedNumericTokens: ["2", "6.5%"], highlightAnchors: [{ word: "6.5%" }],
    });
    expect(p.captionAnnotations[1]!.highlights).toContainEqual(expect.objectContaining({ text: "望而却步", tier: "alert" }));
    expect(p.shotDirectives["beat-2"]).toMatchObject({ motifKind: "contrast-vs", pivotMs: 13940, allowStamp: false });
    b.shots[0]!.params.headline = "产品2";
    expect(buildV5CommercialPlan(b).shotDirectives["beat-0"]!.allowStamp).toBe(false);
  });

  it("only bursts unobscured conclusions and limits camera movement", () => {
    const board = fixture(["关键", "风险提示很关键", "啊呢吧嘛然后其实就是在我看来", ...Array(24).fill("核心结论保费12万元")], 3000);
    for (const shot of board.shots.slice(1)) shot.effectId = "passthrough";
    const p = buildV5CommercialPlan(board);
    expect(p.captionAnnotations[0]!.burstWord).toBeUndefined();
    expect(p.captionAnnotations[1]!.burstWord).toBeUndefined();
    expect(p.captionAnnotations[2]!.highlights).toEqual([]);
    const bursts = p.captionAnnotations.flatMap(c => c.burstWord ? [c.burstWord] : []);
    expect(bursts.length).toBeGreaterThan(1);
    expect(bursts.length).toBeLessThanOrEqual(Math.floor(p.totalDurationMs/12000));
    expect(bursts.reduce((n,b) => n+b.endMs-b.startMs, 0)).toBeLessThanOrEqual(.15*p.totalDurationMs);
    bursts.forEach((b,i) => expect(b.startMs - (bursts[i-1]?.startMs ?? -Infinity)).toBeGreaterThanOrEqual(12000));
    for (const c of p.captionAnnotations) expect(c.highlights.filter(h => h.tier !== "burst").length).toBeLessThanOrEqual(2);
    expect(p.cameraBeats).toHaveLength(5);
    expect(p.cameraBeats[4]!.startMs).toBeGreaterThan(p.totalDurationMs * .8);
    p.cameraBeats.forEach((b,i) => {
      expect(b).toMatchObject({ scaleTo: 1.055, anchorX: .5, anchorY: .38, vignetteOpacity: .26 });
      expect(b.startMs - (p.cameraBeats[i-1]?.startMs ?? -Infinity)).toBeGreaterThanOrEqual(6000);
    });
  });

  it.each(["保费为12万元。","保费为12万元。收益率为3-5%。","保费5万。"])("keeps 30% of short clips clean: %s", async text => {
    const board = await directStoryboard(text);
    expect(board.v5Plan!.metrics.cleanTalkingHeadRatio).toBeGreaterThanOrEqual(.3);
    expect(board.v5Plan!.metrics.burstCount).toBe(0);
  });
});

describe("adversarial V5 inputs", () => {
  it.each([1, 2, 3])("keeps every chapter non-empty in a %ims SRT", async ms => {
    const cue = "1\n00:00:00,000 --> 00:00:00,00" + ms + "\n" + (ms === 1 ? "一" : "5%");
    const board = await directStoryboard(parseSubtitles(cue));
    const chapters = board.v5Plan!.chapters;
    expect(chapters).toHaveLength(ms);
    chapters.forEach((c, i) => expect(c).toMatchObject({ startMs: i, endMs: i+1 }));
  });

  it.each([0, -1, Infinity, NaN, 4000])("handles zero-length cues at duration %s", durationMs => {
    const b = fixture(["关键保费12万元"]);
    b.transcript.durationMs = durationMs;
    b.shots[0]!.endMs = b.transcript.sentences[0]!.endMs = 0;
    const p = buildV5CommercialPlan(b);
    expect(p.totalDurationMs).toBe(durationMs === 4000 ? 4000 : 0);
    if (!p.totalDurationMs) expect(p.chapters).toEqual([]);
    expect(p.shotDirectives["beat-0"]).toMatchObject({ chapterId: "ch-01", allowStamp: false });
    expect(p.captionAnnotations).toEqual([{ sentenceStartMs: 0, sentenceEndMs: 0, highlights: [] }]);
    expect(p.cameraBeats).toEqual([]);
  });

  it.each(["不提供任何保证", "不作出任何保证", "没有任何固定保证", "难以保证", "很难保证", "不完全保证",
  "不再保证", "保证不了", "保不了本", "0%保证", "０％保证", "非保證", "無保證", "並不保證", "沒有保證",
  "零保證", "未必保证", "不一定保证", "红利部分并不一定保证", "不是保证", "不作保证", "不承諾", "無法確定",
  "不 提供 任何 固定 保證", "並非百分百保證", "不能100%保证", "不給予任何保障", "未承诺保证",
  "不提供任何形式的保證", "不作書面保 證", "０．０％保證"])(
    "keeps financial denial intact from source to render plan: %s", async phrase => {
      const text = phrase + "收益为6.5%。";
      expect(isRiskOrNegative(text)).toBe(true);
      expect(extractFinancialFacts(text).filter(e => e.kind === "qualifier").map(e => e.raw))
        .toEqual([phrase.replace(/^红利部分/, "")]);
      expect(safeFragment(text, phrase)).toBe(true);
      for (const claim of ["保证", "保證", "保 證", "保障", "保本", "承諾", "確定"]) {
        expect(safeFragment(text, claim)).toBe(false);
        expect(safeFragment(text, claim + "收益")).toBe(false);
      }
      const b = await directStoryboard(parseSubtitles("1\n00:00:00,000 --> 00:00:06,000\n" + text),
        { domainPack: "finance-insurance" });
      for (const shot of b.shots) {
        expect(shot.sfxHint).toBeNull();
        expect(String(shot.params.leadText)).not.toMatch(/^(?:保证|保證)收益$/);
      }
      const plan = withV5Plan(fixture([text + "关键"], 15000)).v5Plan!;
      expect(plan.shotDirectives["beat-0"]).toMatchObject({ isRiskOrNegative: true, rhythmTier: "calm-risk", allowStamp: false });
      for (const p of [b.v5Plan!, plan]) {
        expect(p.captionAnnotations[0]!.highlights.every(h => h.tier === "alert")).toBe(true);
        expect(p.metrics.burstCount).toBe(0);
        expect(p.cameraBeats).toEqual([]);
      }
    });

  it("does not let one denial mask a separate affirmative claim or mistake decimals for zero", () => {
    expect(safeFragment("风险提示，保证收益", "保证收益")).toBe(false);
    expect(safeFragment("无保证、保证收益", "无保证、保证收益")).toBe(false);
    for (const text of ["产品1.0保证", "100%保证", "１０％保證", "０．５％保證"]) expect(isRiskOrNegative(text)).toBe(false);
  });

  it.each(["未必保证", "不一定保证", "不对收益作出任何保证", "风险提示，保证", "非保證", "不對本金作出保證"])(
    "rejects a detached promise in candidate scoring, manual fields and plan audit: %s", phrase => {
      const b = fixture([phrase + "收益为6.5%。"]);
      const shot = b.shots[0]!;
      const claim = phrase.endsWith("證") ? "保證收益" : "保证收益";
      const plan = buildV5CommercialPlan(b);
      shot.params = { leadText: claim, keyword: "6.5%" };
      expect(informationGain(shot, shot, true, new Set())).toBe(0);
      expect(() => buildV5CommercialPlan(b)).toThrow(/promise/);
      shot.params = { series: [{ label: claim, value: 6.5 }], unit: "%" };
      expect(() => auditV5FinancialFacts(b, plan)).toThrow(/promise/);
      shot.params = {};
      plan.shotDirectives["beat-0"]!.highlightAnchors![0]!.word = claim;
      expect(() => auditV5FinancialFacts(b, plan)).toThrow(/fragment/);
    });

  it.each(["预期收益率为3-5%", "年化收益率为3-5%", "收益率为３－５％", "3% 至 5%", "３～５％",
    "预期6%", "预计6%", "预估6%", "演示6%", "模拟6%", "假设6%"])(
    "forbids celebrating ranges and projections: %s", async text => {
      const b = await directStoryboard(parseSubtitles("1\n00:00:00,000 --> 00:00:06,000\n" + text + "。"));
      const fixtureBoard = withV5Plan(fixture([text]));
      for (const board of [b, fixtureBoard]) {
        for (const d of Object.values(board.v5Plan!.shotDirectives)) {
          expect(d).toMatchObject({ isRiskOrNegative: false, allowStamp: false, rhythmTier: "calm-risk" });
        }
        expect(board.shots.every(s => !s.sfxHint)).toBe(true);
      }
      const d = fixtureBoard.v5Plan!.shotDirectives["beat-0"]!;
      Object.assign(d, { allowStamp: true, motifKind: "kpi-stamp", rhythmTier: "punch-kpi" });
      expect(() => auditV5FinancialFacts(fixtureBoard)).toThrow(/emphasis/);
    });
});

describe("source-backed finance", () => {
  it("retains original Unicode spans, grouped amounts, signs and both endpoints", () => {
    const facts = ["-6.49%", "3-5%", "９９％", "−3.20％", "-6%至-3%", "第２１年末", "１，２３４．５万美元", "５５５", "－２～＋４％"];
    facts.push("1，234.5万美元", "１，23４，５67元", "－1，234.50元");
    const text = "㍿📌" + facts.join("；");
    expect(numericFacts(text).map(f => text.slice(f.index, f.index + f.text.length))).toEqual(facts);
    expect(isRiskOrNegative("3-5%")).toBe(false);
    expect(isRiskOrNegative("3%至−5%")).toBe(true);
  });
  it("does not split decimals or strip negations from mixed clauses", () => {
    const p = buildV5CommercialPlan(fixture(["保证部分-5%，非保证部分6%", "产品1.0保证", "不构成保证收益"]));
    expect(p.shotDirectives["beat-0"]!.evidenceCard?.excerptLines).toEqual(["非保证部分6%"]);
    expect(p.captionAnnotations[1]!.highlights.map(h => h.text)).toEqual(["1.0"]);
    expect(p.captionAnnotations[2]!.highlights[0]).toMatchObject({ text: "不构成保证", tier: "alert" });
  });
  it.each(["无保证","非保证","没有保证","零保证","不保证","并非保证","0保证","０保证","断单","退保损失","亏损","风险","望而却步"])(
    "keeps %s calm with no celebratory sound or burst", phrase => {
      const board = withV5Plan(fixture([phrase + "收益９９％，关键"], 15000));
      const p = board.v5Plan!;
      expect(board.shots[0]!.sfxHint).toBeNull();
      expect(p.shotDirectives["beat-0"]).toMatchObject({ rhythmTier: "calm-risk", allowStamp: false });
      expect(p.captionAnnotations[0]!.burstWord).toBeUndefined();
      expect(p.captionAnnotations[0]!.highlights.every(h => h.tier === "alert")).toBe(true);
      expect(p.cameraBeats).toEqual([]);
    });
  it.each(["非保证","没有保证","零保证","无保证","未承诺保证","０保证","0保证","没有任何保证"])(
    "does not strip %s from the underlying catalog parameters", async prefix => {
      const input = parseSubtitles("1\n00:00:00,000 --> 00:00:06,000\n" + prefix + "收益为９９％。");
      const board = await directStoryboard(input, { domainPack: "finance-insurance" });
      for (const shot of board.shots) {
        if (shot.intent !== "none") {
          expect(JSON.stringify(shot.params)).toContain(prefix);
          expect(shot.sfxHint).toBeNull();
        }
      }
      expect(board.v5Plan!.captionAnnotations[0]!.highlights.every(h => h.tier === "alert")).toBe(true);
    });
  it.each(["6.49%", "3%", "5%", "保证收益", "第9年", "新产品", "赢家"])("rejects injected or detached evidence %s", word => {
    const board = withV5Plan(fixture(["无保证收益-6.49%，区间3-5%"]));
    board.v5Plan!.shotDirectives["beat-0"]!.highlightAnchors![0]!.word = word;
    expect(() => auditV5FinancialFacts(board)).toThrow(/fragment/);
  });
  it("indexes only meaningful rows and never backfills future plan data", () => {
    const board = fixture(["225提领5%，555提领3-5%", "方案对比", "567提取7%"]);
    const shot = board.shots[1]!;
    shot.effectId = "withdrawal-summary-table";
    shot.params.plans = ["225=—=5%=—", "空=—=—=—", "555=—=3-5%=—"];
    const d = buildV5CommercialPlan(board).shotDirectives["beat-1"]!;
    expect(d.tableFocusSteps).toMatchObject([{rowIndex:0,colIndex:2},{rowIndex:1,colIndex:2}]);
    expect(d.tableFocusSteps![1]!.atMs).toBeGreaterThan(d.tableFocusSteps![0]!.atMs);
    shot.params.plans = ["567=—=7%=—"];
    expect(() => buildV5CommercialPlan(board)).toThrow(/summary token/);
  });
});
