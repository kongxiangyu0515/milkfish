import { describe, expect, it } from "vitest";
import { applyStoryboardPatch, assertTimeline, directStoryboard, extractFinancialFacts, parseSubtitles, parseWhisperJson,
  recalculateStoryboard } from "./index";
import { locateAnchor } from "./beat-timing";
import { displayFields, figureTokens, informationGain, isVerbatimCopy } from "./information-gain";

describe("information gain", () => {
  it.each([
    "在我看来，这个产品它有三个非常大的优势。",
    "以及归原红利方面，",
    "那市场上现在很多产品都望而却步。",
    "那市场上现在很多产品对于225提领啊，都是望而却步，",
    "那甚至不夸张地说是一样样都强，那简直是没有对手啊。",
    "预期收益率为-6.49%至+3.50%，非保证收益为−3.2％。",
    "16年末现金价值41万美元，尚未实现现价回本。",
    "16年末现金价值约41万美元，实现现价回本。",
    "剩余现金价值至少41万美元。",
    "16年末现金价值41万美元，预计实现现价回本。",
    "星河尊享2，在我看来是现在6.5时代非常强的一款产品。",
  ])("offers only clean footage, even to the LLM, for %s", async text => {
    const board = await directStoryboard(text, { client: { async decide({ beats }) {
      return { decisions: beats.map(({ beatId, choices }) =>
        ({ beatId, effectId: choices.length === 1 ? choices[0]!.effectId : "unexpected" })) };
    } } });
    expect(board.mode).toBe("llm");
    expect(board.shots).toMatchObject([{ effectId: "passthrough", params: {}, layoutMode: "overlay", text }]);
    expect(board.shots[0]?.timingProfile).toBeUndefined();
  });

  it("rejects full, decorated and truncated subtitle copies", () => {
    const text = "永明的星河尊享2，在我看来是现在非常强的一款产品。";
    for (const field of [text, "观点：" + text, "永明的星河尊享2，在我看来是现…"])
      expect(isVerbatimCopy(field, text)).toBe(true);
  });

  it.each([
    ["永明的星河尊享2，在我看来是现在6.5%时代非常强的一款产品。", "6.5%",
      { headline: "6.5%时代", subheadline: "星河尊享2" }],
    ["提领方案汇总：225/555/567。", "225", { metrics: ["方案编号=225", "方案编号=555", "方案编号=567"] }],
    ["16年末的时候，剩余现金价值41万美元，首次实现现价回本。", "16年末",
      { metrics: ["保单年度=16年末", "现价回本=41万美元"] }],
    ["归原红利占非保证28.8%。", "28.8%", { leadText: "归原红利", keyword: "28.8%", annotation: "占非保证部分" }],
    ["预期收益率为-6.49%至+3.5%，非保证收益为−3.2％。", "-6.49%",
      { metrics: ["预期收益率=-6.49%至+3.5%", "非保证收益=−3.2％"] }],
  ] as const)("keeps the literal evidence and short labels for %s", async (text, anchor, params) => {
    const shot = (await directStoryboard(text)).shots[0]!;
    expect(shot.params).toMatchObject(params);
    expect(shot.timingProfile?.beatAnchorText).toBe(anchor);
    const fields = displayFields(shot.params);
    expect(fields.flatMap(figureTokens).sort()).toEqual(figureTokens(text).sort());
    expect(fields.every(field => !isVerbatimCopy(field, text))).toBe(true);
  });

  it("rejects changes to sign, precision, unit and magnitude", async () => {
    const shot = (await directStoryboard("这笔非保证收益为−3.20％。")).shots[0]!;
    expect(shot.params.keyword).toBe("−3.20％");
    for (const keyword of ["3.20％", "−3.2％", "−3.20%", "−3.20万元", "−13.20％"])
      expect(informationGain(shot, { ...shot, params: { ...shot.params, keyword } }, true, new Set())).toBe(0);
  });

  it("never moves one plan's terms to another code in a multi-plan statement", async () => {
    const board = await directStoryboard("225提领从第二年开始每年领取5%，555提领从第五年开始每年领取7%。总结提领方案。");
    expect(board.shots[1]?.params.metrics).toEqual(["提领方案=225", "提领方案=555"]);
  });
});

describe("financial QA regressions", () => {
  it.each([
    "无保证收益率为6.5%。", "没有保证收益为6.5%。", "没有保证收益，收益率为6.5%。", "零保证收益为6.5%。",
    "无保本收益为6.5%。", "非保本收益为6.5%。", "不保本收益为6.5%。", "没有 保证收益为６．５％。",
    "预估收益率为6.5%。", "仅作测算，收益率为6.5%。", "推算收益率为6.5%。", "浮动收益率为6.5%。",
    "保证收益低于－3.2%。", "保证收益高于＋3.5%。", "收益至多－2%。", "收益低于-3.2%。",
    "保证收益低于 － ３．２％。", "保证收益高于＋３.５％。", "收益至多负２％。",
    "保费提高了５％。", "保证收益＜＝－３．２％，保费为12万元。", "分红率＞＋５％，保费为１２万元。",
    "保费低，今天主要谈谈6.5%。", "保费低且产品灵活可以做到6.5%。",
  ])("withholds unsafe or unlabelled facts from rules and LLM for %s", async text => {
    const board = await directStoryboard(text);
    expect(board.shots).toMatchObject([{ effectId: "passthrough", text }]);
    const offered: string[] = [];
    const llm = await directStoryboard(text, { client: { async decide({ beats }) {
      return { decisions: beats.map(({ beatId, choices }) => {
        offered.push(...choices.map(d => d.effectId));
        return { beatId, effectId: choices[0]!.effectId };
      }) };
    } } });
    expect(offered).toEqual(["passthrough"]);
    expect(llm.mode).toBe("llm");
  });

  it.each(["无保证", "没有保证", "零保证", "非保证", "预估", "测算", "推算", "浮动"])(
    "extracts the whole qualifier %s", qualifier => {
      const facts = extractFinancialFacts(qualifier + "收益率为6.5%。");
      expect(facts.filter(e => e.kind === "qualifier").map(e => e.raw)).toEqual([qualifier]);
    });

  it.each([
    ["这款产品保费低，收益率为6.5%。", "收益率", "6.5%"],
    ["这款产品保费高，现金价值为50万美元。", "现金价值", "50万美元"],
    ["保费分期灵活，年利率为4.5%。", "年利率", "4.5%"],
    ["分红率稳定，年缴保费为10万元。", "年缴保费", "10万元"],
    ["现金价值增长快，保费为5万元。", "保费", "5万元"],
    ["剩余现金价值增长快，保费为５万元。", "保费", "５万元"],
    ["产品保费低且收益率为６.5％。", "收益率", "６.5％"],
    ["非保证收益为－３．２％。", "非保证收益", "－３．２％"],
    ["保费为１２万元。", "保费", "１２万元"],
    ["保证收益率为＋３．５０％。", "保证收益率", "＋３．５０％"],
  ])("binds only the governing term and preserves raw spelling for %s", async (text, leadText, keyword) => {
    expect((await directStoryboard(text)).shots).toMatchObject([{ effectId: "keyword-callout",
      params: { leadText, keyword }, timingProfile: { beatAnchorText: keyword } }]);
  });

  it("uses original UTF-16 offsets even when earlier characters expand under NFKC", () => {
    const text = "📌㍿非保证收益为－３．２％，保费为12万元，累计＋１２，３４５．９０元。";
    const quantities = extractFinancialFacts(text, 11).filter(e => e.kind === "quantity");
    expect(quantities.map(e => e.raw)).toEqual(["－３．２％", "12万元", "＋１２，３４５．９０元"]);
    expect(figureTokens(text)).toEqual(quantities.map(e => e.raw));
    for (const { raw, sourceSpan } of quantities)
      expect(text.slice(sourceSpan.start - 11, sourceSpan.end - 11)).toBe(raw);
  });

  it("keeps both mixed-width facts with their own labels and rejects a width-only rewrite", async () => {
    const shot = (await directStoryboard("非保证收益为－３．２％，保费为12万元。")).shots[0]!;
    expect(shot.params.metrics).toEqual(["非保证收益=－３．２％", "保费=12万元"]);
    expect(shot.timingProfile?.beatAnchorText).toBe("－３．２％");
    expect(informationGain(shot, { ...shot, params: { metrics: ["非保证收益=-3.2%", "保费=12万元"] } },
      true, new Set())).toBe(0);
  });

  it("preserves a full-width payback year, amount and anchor", async () => {
    const board = await directStoryboard("１６年末的时候，剩余现金价值４１万美元，首次实现现价回本。");
    expect(board.shots[0]).toMatchObject({ effectId: "payback-milestones",
      params: { metrics: ["保单年度=１６年末", "现价回本=４１万美元"] },
      timingProfile: { beatAnchorText: "１６年末" } });
  });

  it.each([
    ["年化收益率", "-6.49%至+3.50%", "-6.49%", "+3.50%"],
    ["预期收益率", "－６．４９％至＋３．５０％", "－６．４９％", "＋３．５０％"],
    ["非保证收益率", "－６.49％～+３．50%", "－６.49％", "+３．50%"],
  ])("exempts only a bare two-ended range in %s", async (leadText, keyword, left, right) => {
    const text = leadText + "为" + keyword + "。";
    expect(isVerbatimCopy(keyword, text)).toBe(false);
    expect(isVerbatimCopy(leadText + "为" + keyword, text)).toBe(true);
    expect(figureTokens(keyword)).toEqual([left, right]);
    expect(extractFinancialFacts(text).filter(e => e.kind === "quantity").map(e => e.raw)).toEqual([keyword]);
    expect((await directStoryboard(text)).shots[0]).toMatchObject({
      effectId: "keyword-callout", params: { leadText, keyword }, timingProfile: { beatAnchorText: left } });
  });
});

describe("keyword timing", () => {
  it.each(["85.5", "85．５", "85.５", "85．5", "８５．５"])(
    "skips an integer prefix in %s when finding a later anchor", async decimal => {
      const keyword = decimal.slice(0, 2);
      const text = "参考值" + decimal + "，实际保费为" + keyword + "元。";
      const beat = (await directStoryboard(text)).shots[0]!;
      expect(locateAnchor(beat, { ...beat, params: { keyword } }))
        .toEqual({ text: keyword, index: text.lastIndexOf(keyword) });
    });

  it("weights Latin letters and comma pauses, and anticipates a late KPI by 100 ms", async () => {
    const text = "如果我们看这份ABC合同，年缴保费为12万元。";
    const transcript = parseSubtitles("00:00:01,000 --> 00:00:07,000\n" + text);
    const board = await directStoryboard(transcript);
    const shot = board.shots[0]!;
    const prefixWeight = 7 + 3 * 0.4 + 2 + 1.3 + 5;
    const offset = Math.round(6000 * prefixWeight / (prefixWeight + 4 + 2.2)) - 100;
    expect(shot.timingProfile).toEqual({ beatAnchorText: "12万元", triggerOffsetMs: offset,
      enterMs: 360, holdMs: 2200, exitMs: 600 });
    expect(shot.startMs).toBe(1000 + offset);
    expect(shot.startMs).toBeGreaterThan(5000);
    expect(shot.endMs).toBe(shot.startMs + 3160);
    expect(shot.endMs).toBeGreaterThan(transcript.durationMs);
    expect(await recalculateStoryboard(board)).toEqual(board);
  });

  it("prefers real ASR word onset to character interpolation", async () => {
    const transcript = parseWhisperJson({ words: [
      { word: "年缴保费为", start: 1, end: 3 }, { word: "12万元", start: 3.2, end: 4 },
    ] });
    const board = await directStoryboard(transcript);
    expect(board.shots[0]).toMatchObject({ startMs: 3100, endMs: 6260,
      timingProfile: { beatAnchorText: "12万元", triggerOffsetMs: 2100 } });
  });

  it("drops a colliding callout without pushing back the payback beat or shortening its hold", async () => {
    const transcript = parseSubtitles("00:00:00,000 --> 00:00:01,000\n保费为12万元。\n\n" +
      "00:00:01,100 --> 00:00:03,000\n16年末的时候，剩余现金价值41万美元，首次实现现价回本。\n\n" +
      "00:00:03,200 --> 00:00:06,800\n下一段。");
    const board = await directStoryboard(transcript, { minSpacingMs: 0 });
    assertTimeline(board.shots);
    expect(board.shots[0]?.effectId).toBe("passthrough");
    const shot = board.shots[1]!;
    expect(shot).toMatchObject({ effectId: "payback-milestones", startMs: 1100, endMs: 5420,
      timingProfile: { enterMs: 420, holdMs: 3200, exitMs: 700, triggerOffsetMs: 0 } });
    expect(board.shots[2]?.startMs).toBe(shot.endMs);
    const locked = applyStoryboardPatch(board, [{ op: "lock_shot", beatId: shot.beatId }]);
    expect(await recalculateStoryboard(locked)).toEqual(locked);
    const manual = applyStoryboardPatch(board, [{ op: "adjust_timing", beatId: shot.beatId, endMs: 5000 }]);
    expect(manual.shots[1]?.timingProfile).toBeUndefined();
  });
});
