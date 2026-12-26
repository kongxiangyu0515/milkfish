import { readFileSync, existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { MIN_VARIETY_GAP_MS, directStoryboard, financeInsurance, parseSubtitles, recalculateStoryboard, type DirectorStoryboard } from "./index";
import { displayFields, figureTokens, isVerbatimCopy } from "./information-gain";
import { containsFacts } from "./domains";

function check(board: DirectorStoryboard) {
  const shots = board.shots.filter(s => s.effectId !== "passthrough");
  for (const [i, shot] of shots.entries()) {
    const previous = shots[i-1];
    if (previous) {
      expect(shot.startMs - previous.endMs).toBeGreaterThanOrEqual(shot.effectId === previous.effectId ? MIN_VARIETY_GAP_MS : 0);
      if (shot.sfxHint) expect(shot.sfxHint).not.toBe(previous.sfxHint);
      expect(shot.startMs - previous.startMs).toBeGreaterThanOrEqual(board.minSpacingMs);
    }
    expect(containsFacts(shot, shot)).toBe(true);
  }
  return shots;
}

describe("direction precedence", () => {
  const short = parseSubtitles([
    "00:00:00,000 --> 00:00:01,100\n可能亏损。",
    "00:00:05,000 --> 00:00:06,250\n不保证收益。",
    "00:00:10,000 --> 00:00:11,399\n保费为12万元。",
  ].join("\n\n"));

  it("keeps warnings on clean footage and condenses a short figure, including offline fallback", async () => {
    const board = await directStoryboard(short);
    expect(board.shots.map(s => s.effectId)).toEqual(["passthrough", "passthrough", "keyword-callout"]);
    expect(board.shots.map(s => s.text)).toEqual(short.sentences.map(s => s.text));
    expect(board.shots[2]?.params.keyword).toBe("12万元");
    expect(board.shots.map(s => s.sfxHint)).toEqual([null, null, "ding"]);
    const fallback = await directStoryboard(short, { retries: 0, client: { decide: async () => ({}) } });
    expect(fallback.mode).toBe("fallback");
    expect(fallback.shots).toEqual(board.shots);
  });

  it("keeps all visuals and silence in a single-effect custom pack", async () => {
    const domainPack = { ...financeInsurance, id: "single", defaultSfx: null };
    const board = await directStoryboard("保费为12万元。保费为13万元。保费为14万元。", { domainPack, minSpacingMs: 0 });
    expect(board.shots.map(s => s.effectId)).toEqual(Array(3).fill("keyword-callout"));
    expect(board.shots.map(s => s.sfxHint)).toEqual([null, null, null]);
  });

  it.each([null, "ding"] as const)("preserves repeated explicit LLM effects, layouts and sound %s", async sfxHint => {
    const chosen = { effectId: "keyword-callout", layoutMode: "split", sfxHint };
    const input = parseSubtitles([
      "00:00:00,000 --> 00:00:03,000\n保费为12万元。",
      "00:00:05,000 --> 00:00:08,000\n保费为13万元。",
      "00:00:10,000 --> 00:00:13,000\n保费为14万元。",
    ].join("\n\n"));
    const board = await directStoryboard(input, {
      client: { async decide({ beats }) {
        return { decisions: beats.map(({ beatId }) => ({ beatId, ...chosen })) };
      } },
    });
    expect(board.mode).toBe("llm");
    expect(board.shots).toMatchObject([chosen, chosen, chosen]);
  });
});

describe("offline rhythm", () => {
  it.each(["finance-insurance", "general-knowledge", "ai-creator"] as const)("suppresses retakes across gaps in %s", async domainPack => {
    const text = "在医院的代码终端运行对比，第一项收益提高了5%。";
    const board = await directStoryboard(text + "接下来。" + text.repeat(5), { domainPack });
    expect(board.shots[1]?.effectId).toBe("passthrough");
    expect(board.shots[0]?.mediaSlot?.query).toBe("医院");
    expect(check(board)).toHaveLength(domainPack === "general-knowledge" ? 0 : 1);
    expect(await recalculateStoryboard(board)).toEqual(board);
  });

  it("only summarizes previously stated codes and explicitly associated terms", async () => {
    const board = await directStoryboard("两年交可以实现225提领。还有555、567提取方式，保费100万元。总结这几种方式，记得收藏。还有999提领。");
    const summary = check(board).find(s => s.intent === "summary");
    expect(summary?.params.metrics).toEqual(["提领方案 · 两年交=225", "提领方案=555", "提领方案=567"]);
  });

  it("requires parallel units and exact number spelling for chart values", async () => {
    const cases = ["甲:12万元，乙:18万元。","甲:12万元，乙:18元。","甲:12.0万元，乙:18万元。"];
    for (const [i, text] of cases.entries()) {
      const board = await directStoryboard(text);
      expect(board.shots[0]?.effectId === "bar-compare-chart").toBe(i === 0);
    }
  });

  const file = process.env.MILKFISH_REAL_SRT ?? "outputs/antigravity/real-video-20261223.srt";
  it.skipIf(!process.env.MILKFISH_REAL_SRT && !existsSync(file))("directs the private seven-minute recording", async () => {
    const transcript = parseSubtitles(readFileSync(file, "utf8"));
    expect(transcript.durationMs).toBeGreaterThan(400000);
    const board = await directStoryboard(transcript);
    const shots = check(board);
    expect(await recalculateStoryboard(board)).toEqual(board);
    expect(shots.length).toBeGreaterThanOrEqual(10);
    const plan = board.v5Plan!;
    expect(plan.metrics.cleanTalkingHeadRatio).toBeGreaterThanOrEqual(.3);
    expect(plan.metrics.distinctMaterialsUsed).toBeGreaterThanOrEqual(3);
    expect(plan.metrics.burstCount).toBeLessThanOrEqual(Math.floor(transcript.durationMs / 12000));
    expect(new Set(Object.values(plan.shotDirectives).map(d => d.rhythmTier)).size).toBe(5);
    expect(shots.filter(s => s.timingProfile!.triggerOffsetMs > 0).length).toBeGreaterThan(shots.length / 2);
    const counts = new Map<string,number>();
    const numeric = /[+−-]?\d+(?:[.,]\d+)*[%％]?/g;
    for (const s of shots) {
      const profile = s.timingProfile!;
      expect(profile.holdMs).toBeGreaterThanOrEqual(2200);
      expect(profile.exitMs).toBeGreaterThanOrEqual(600);
      expect(s.endMs - s.startMs).toBe(profile.enterMs + profile.holdMs + profile.exitMs);
      expect(s.text).toContain(profile.beatAnchorText);
      expect(displayFields(s.params).some(field => isVerbatimCopy(field, s.text))).toBe(false);
      counts.set(s.effectId, (counts.get(s.effectId) ?? 0) + 1);
      const fields = Object.values(s.params).flat().filter(x => typeof x === "string").join(" ");
      const source = s.intent === "summary" ? transcript.source.slice(0,s.sourceSpan.end) : s.text;
      for (const value of figureTokens(fields)) expect(figureTokens(source)).toContain(value);
      for (const number of fields.match(numeric) ?? []) expect(source.match(numeric)).toContain(number);
      for (const number of s.text.match(numeric) ?? []) expect(fields.match(numeric)).toContain(number);
    }
    expect(counts.size).toBeGreaterThanOrEqual(4);
    expect(Math.max(...counts.values())/shots.length).toBeLessThanOrEqual(0.4);
    expect(board.shots.some(s => s.mediaSlot?.query === "保单")).toBe(true);
    const firstSummary = shots.find(s => s.intent === "summary");
    expect(firstSummary?.effectId).toBe("withdrawal-summary-table");
    expect(firstSummary?.params.plans).toEqual([
      "225·两年交=第二年起=总保费5%=—",
      "555·五年交=第五年起=总保费5%=—",
    ]);
    expect(shots.some(s => s.effectId === "payback-milestones")).toBe(true);
    expect(shots.some(s => s.effectId === "talking-points-rail")).toBe(true);
  });

  it("selects all 6 new commercial templates accurately across domain packs without fabricating numbers", async () => {
    // 1. payback-milestones
    const payback = await directStoryboard("16年末的时候，剩余现金价值41万美元，首次实现现价回本。", { domainPack: "finance-insurance" });
    expect(payback.shots[0]).toMatchObject({
      effectId: "payback-milestones",
      params: { heading: "现价回本节点", metrics: ["保单年度=16年末", "现价回本=41万美元"] },
    });

    // 2. guaranteed-split-bar (only when all 3 shares explicitly sum to 100%)
    const split = await directStoryboard("收益结构里，保证收益占55%，归原红利占30%，终期红利占15%。", { domainPack: "finance-insurance" });
    expect(split.shots[0]).toMatchObject({
      effectId: "guaranteed-split-bar",
      params: { shares: ["55", "30", "15"] },
    });
    const verified = split.shots[0]!;
    expect(containsFacts(verified, { ...verified, params: { ...verified.params, shares: ["30", "55", "15"] } })).toBe(false);
    // Must NOT fabricate missing shares when only 1 percentage is spoken
    const partialSplit = await directStoryboard("归原红利在非保证的占比高达28.8%。", { domainPack: "finance-insurance" });
    expect(partialSplit.shots[0]?.effectId).not.toBe("guaranteed-split-bar");

    // 3. withdrawal-summary-table (single-beat explicit summary)
    const table = await directStoryboard(
      "225方案第2年起每年2万元提取5年，555方案第5年起每年5万元提取5年，567方案第5年起每年6万元提取7年。",
      { domainPack: "finance-insurance" },
    );
    expect(table.shots[0]).toMatchObject({
      effectId: "withdrawal-summary-table",
      params: {
        plans: ["225=第2年起=2万元=5年", "555=第5年起=5万元=5年", "567=第5年起=6万元=7年"],
        highlight: 1,
      },
    });

    // 4. model-benchmark-card & 5. workflow-pipeline-card (ai-creator)
    const aiBoard = await directStoryboard(
      "实测两款模型：Atlas速度85 tokens/s，价格3.5元/百万token，准确率92%，Nova速度120 tokens/s，价格2.4元/百万token，准确率95%综合胜出。" +
      "工作流：输入素材，模型处理，人工质检，输出成片。",
      { domainPack: "ai-creator", minSpacingMs: 0 },
    );
    expect(aiBoard.shots[0]).toMatchObject({
      effectId: "model-benchmark-card",
      params: { models: ["Atlas=85=3.5=92", "Nova=120=2.4=95"], winner: 2 },
    });
    const benchmark = aiBoard.shots[0]!;
    expect(containsFacts(benchmark, { ...benchmark, params: { ...benchmark.params, winner: 1 } })).toBe(false);
    expect(aiBoard.shots[1]).toMatchObject({
      effectId: "workflow-pipeline-card",
      params: { steps: ["输入素材", "模型处理", "人工质检", "输出成片"] },
    });

    // 6. talking-points-rail (general-knowledge)
    const gkBoard = await directStoryboard("核心要点：明确目标，核对来源，复查结果。", { domainPack: "general-knowledge" });
    expect(gkBoard.shots[0]).toMatchObject({
      effectId: "talking-points-rail",
      params: { points: ["明确目标", "核对来源", "复查结果"] },
    });
  });

  it.each([
    "非保证收益55%，归原红利30%，终期红利15%。",
    "不是保证收益55%，归原红利30%，终期红利15%。",
    "保证收益55%，非归原红利30%，终期红利15%。",
    "保证收益55%，归原红利30%，终期红利约15%。",
    "保证收益55%，归原红利30%，归原红利15%。",
    "保证收益55%，归原红利30%，终期红利15%，并非保证。",
  ])("keeps ambiguous financial shares verbatim: %s", async text => {
    const board = await directStoryboard(parseSubtitles("1\n00:00:00,000 --> 00:00:06,000\n" + text),
      { domainPack: "finance-insurance" });
    expect(board.shots[0]).toMatchObject({ effectId: "passthrough", text, params: {} });
  });

  const comparison = "Atlas速度85tok/s价格3元/百万token准确率92%，Nova速度120tok/s价格2元/百万token准确率95%";
  it.each([
    comparison,
    comparison + "未胜出",
    comparison + "领先",
    comparison.replace("92%", "92%胜出") + "胜出",
    comparison.replace("3元", "3美元") + "胜出",
    comparison.replace("元/百万token", "元") + "胜出",
    comparison.replace("准确率92%", "跑分92分") + "胜出",
    comparison.replace("85tok/s", "85字/秒") + "胜出",
  ])("preserves model comparisons with unsupported units or no unique winner: %s", async input => {
    const text = input + "。";
    const board = await directStoryboard(parseSubtitles("1\n00:00:00,000 --> 00:00:06,000\n" + text),
      { domainPack: "ai-creator" });
    expect(board.shots[0]).toMatchObject({ effectId: "passthrough", text, params: {} });
  });

  it("does not turn a generic opinion into a quoted card", async () => {
    const board = await directStoryboard("我认为这款产品的收益值得关注。", { domainPack: "finance-insurance" });
    expect(board.shots[0]?.effectId).toBe("passthrough");
  });
});
