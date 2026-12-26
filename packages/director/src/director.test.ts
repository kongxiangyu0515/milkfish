import { describe, expect, it, vi } from "vitest";
import { StoryboardSpecSchema } from "@milkfish/schema";
import { applyStoryboardPatch, assertTimeline, diffStoryboards, directStoryboard, estimateTranscript,
  extractFinancialFacts, financeInsurance, parseSubtitles, recalculateStoryboard, toScriptBeats,
  toStoryboardSpec, type DirectorStoryboard, type DomainPack, type LlmDirectorClient } from "./index";

// Original voiceover adaptations of public cases (links in the delivery report).
// The signed returns, forecast ranges and policy terms are illustrative test inputs.
const hongKong = "港险的分红真的稳赚吗？现在咱们拆开看一看。" +
  "保证收益就像每月工资，年度分红好比年终奖，终期分红相当于股票。" +
  "非保证分红可能为零，以合同为准。";
const annuity = "领钱就等于回本吗？我把这两行拆开算给你听。" +
  "首年退保收益为-6.49%，第9年回本，非保证预期收益3%至5%，演示金额12万元。" +
  "演示不代表实际收益，提前退保可能亏损。";
const medical = `1
00:00:00,123 --> 00:00:03,020
住院花了八万就能全报吗？

2
00:00:04,200 --> 00:00:09,021
先找合同里的等待期30天，再看免赔额1万元。

3
00:00:09,100 --> 00:00:11,250
咱们接着翻页。

4
00:00:11,430 --> 00:00:16,240
既往症可能属于除外责任，赔付以合同为准。`;
const settings = { title: "口播", aspectRatio: "16:9", fps: 30 } as const;
function verify(board: DirectorStoryboard) {
  assertTimeline(board.shots);
  expect(board.shots.map(s => s.text).join("")).toBe(board.transcript.source.replace(/\n/g, ""));
  for (const shot of board.shots) {
    for (const { raw, sourceSpan } of shot.entities) {
      expect(board.transcript.source.slice(sourceSpan.start, sourceSpan.end)).toBe(raw);
    }
  }
  const spec = toStoryboardSpec(board, settings);
  expect(StoryboardSpecSchema.parse(spec)).toEqual(spec);
  expect(spec.shots.map(s => s.shotId)).toEqual(toScriptBeats(board).filter(b => b.binding).map(b => "beat-" + b.id));
}

describe("end-to-end domain direction", () => {
  // Short verbatim excerpts from the public video / script sources listed in the report.
  it.each([
    "過往表現並非未來表現的指標",
    "她分5年交了10万保费，到今年第11年",
    "免赔额、等待期、医保内外、外购药、特药清单",
  ])("round-trips the original excerpt %s", async text => {
    const board = await directStoryboard(text);
    verify(board);
    expect(toScriptBeats(board)[0]?.text).toBe(text);
  });
  it("keeps policy year ends and withdrawal terms in labelled rows", async () => {
    const annual = await directStoryboard("那到第21年末的时候，总计提领了40万美元，", { domainPack: "finance-insurance" });
    expect(annual.shots[0]?.params.metrics).toEqual(["保单年末=第21年末", "累计提领=40万美元"]);
    const context = "从第6年开始，年年都可以提取7%，也就是1.75万美元到终身。";
    const original = await directStoryboard(context, { domainPack: "finance-insurance" });
    expect(original.shots[0]?.params.metrics).toEqual(["起领时间=第6年", "年提取比例=7%", "年领金额=1.75万美元", "领取期限=终身"]);
  });
  it("keeps a warning intact when a condensed table would obscure it", async () => {
    const source = "演示收益3%~5%，保证收益1%，以上不代表实际收益。";
    const board = await directStoryboard(source);
    expect(board.shots[0]).toMatchObject({ text: source, effectId: "passthrough", params: {} });
    expect(board.shots[0]?.entities.some(e => e.kind === "risk")).toBe(true);
  });
  it.each(["分红像奖金但并非每年都有。", '“分红”好比工资，"演示"不代表实际收益。', "過往表現並非未來表現的指標。"])(
    "retains the entire caution in %s", async source => {
      const board = await directStoryboard(source);
      expect(board.shots[0]).toMatchObject({ text: source, effectId: "passthrough", params: {} });
      expect(board.shots[0]?.entities).toContainEqual(expect.objectContaining({ kind: "risk", raw: source }));
      verify(board);
    });
  it("distinguishes premium payments from investment returns and preserves analogy details", async () => {
    const board = await directStoryboard(parseSubtitles("00:00:00,000 --> 00:00:05,000\n年缴保费1万元，缴费期10年。" +
      "\n\n00:00:07,000 --> 00:00:12,000\n分红就像奖金按年度派发。"), { minSpacingMs: 0 });
    expect(board.shots[0]?.params).toMatchObject({ heading: "指标总览", metrics: ["年缴保费=1万元", "缴费期=10年"] });
    expect(board.shots[1]?.params.columns).toContain("类比=奖金=按年度派发");
    verify(board);
    expect(await recalculateStoryboard(board)).toEqual(board);
  });
  it("拆解港险分红，开场爆点、留白、图标和非保证提示都在原位", async () => {
    const board = await directStoryboard(hongKong);
    verify(board);
    expect(board).toEqual(await directStoryboard(hongKong));
    expect(board.shots[0]).toMatchObject({ layoutMode: "overlay", effectId: "hook-title-card", sfxHint: "impact-boom" });
    expect(board.shots[1]?.effectId).toBe("passthrough");
    expect(board.shots[2]).toMatchObject({ effectId: "analogy-columns", iconId: "wallet",
      iconIds: ["wallet", "gift", "chart-line"] });
    expect(board.shots[3]).toMatchObject({ effectId: "passthrough", text: "非保证分红可能为零，以合同为准。" });
    const sparse = await directStoryboard(hongKong, { minSpacingMs: 8000 });
    expect(sparse.shots.filter(s => s.intent !== "none").map(s => s.effectId)).toEqual(["analogy-columns"]);
  });

  it("年金四指标保留符号、区间、回本年份和限定语", async () => {
    const board = await directStoryboard(annuity);
    verify(board);
    expect(board.shots[2]).toMatchObject({ effectId: "insurance-metrics", layoutMode: "full-card",
      params: { metrics: ["首年退保收益=-6.49%", "回本=第9年", "非保证预期收益=3%至5%", "演示金额=12万元"] } });
    expect(board.shots[3]?.entities).toContainEqual(expect.objectContaining({
      kind: "risk", raw: "演示不代表实际收益，提前退保可能亏损。" }));
    const text = "📌 预期-6.49%至+3.50%，演示3%~5%，第10年累计+12,345.90元，非保证−3.2％。";
    const raw = extractFinancialFacts(text).filter(e => e.kind === "quantity");
    expect(raw.map(e => e.raw)).toEqual(["-6.49%至+3.50%", "3%~5%", "第10年", "+12,345.90元", "−3.2％"]);
    for (const e of raw) expect(text.slice(e.sourceSpan.start, e.sourceSpan.end)).toBe(e.raw);
  });

  it("医疗险 SRT 精确到毫秒，条款和风险提示不丢失", async () => {
    const board = await directStoryboard(parseSubtitles(medical));
    verify(board);
    expect(board.transcript.sentences.map(s => [s.startMs, s.endMs])).toEqual([[123,3020],[4200,9021],[9100,11250],[11430,16240]]);
    expect(board.shots[1]?.params.metrics).toEqual(["等待期=30天", "免赔额=1万元"]);
    expect(board.shots[2]!.intent).toBe("none");
    expect(board.shots[3]).toMatchObject({ effectId: "passthrough", text: "既往症可能属于除外责任，赔付以合同为准。" });
  });

  it("AI 科技测评切换皮肤、模型名、工具对比、工作流和演示", async () => {
    const board = await directStoryboard("写代码哪个模型更快？我用同一份任务跑了两遍。" +
      "GPT-4o和DeepSeek-R1对比，跑分92分，速度80 tokens/s，价格2美元。" +
      "工作流：打开Cursor，输入代码，运行测试。" +
      "现在录屏演示这段Python代码。", { domainPack: "ai-creator" });
    verify(board);
    expect(board.paletteId).toBe("tech-obsidian");
    expect(board.shots.map(s => s.intent)).toEqual(["impact", "none", "compare", "list", "focus"]);
    expect(board.shots[2]?.entities.map(e => e.raw)).toEqual(["GPT-4o", "DeepSeek-R1", "92分", "80 tokens/s", "2美元"]);
    expect(board.shots[3]?.params.steps).toHaveLength(3);
  });

  it("通用科普识别时间线、论点、因果、引用和总结，也可注入自定义包", async () => {
    const board = await directStoryboard("起初靠手写，后来用电脑，如今用语音。第一找问题，第二做试验，第三复盘。" +
      "因为成本变低，所以选择变多。“先提问题，再找答案”。总结一下。", { domainPack: "general-knowledge", minSpacingMs: 0 });
    verify(board);
    expect(board.shots.map(s => s.intent)).toEqual(["list", "none", "explain", "none", "none"]);
    expect((await directStoryboard("第一找问题，第二做试验，第三复盘。", { domainPack: "general-knowledge" }))
      .shots[0]?.params.points).toEqual(["第一找问题", "第二做试验", "第三复盘"]);
    const custom: DomainPack = { ...financeInsurance, id: "custom", validate: () => false };
    expect((await directStoryboard(annuity, { domainPack: custom })).shots.every(s => s.intent === "none")).toBe(true);
  });
});

describe("LLM boundary", () => {
  it("retries invalid copy, accepts strict JSON and never trusts returned display text", async () => {
    const client: LlmDirectorClient = { async decide({ beats, attempt }) {
      const decisions = beats.map(b => ({ beatId: b.beatId, effectId: b.choices[0]!.effectId,
        ...(b.choices[0]!.intent !== "none" && { layoutMode: "pip-br" }), ...(!attempt && { text: "保本" }) }));
      beats[0]!.text = "mutated";
      return JSON.stringify({ decisions });
    } };
    const spy = vi.spyOn(client, "decide");
    const board = await directStoryboard(annuity, { client });
    expect(spy).toHaveBeenCalledTimes(2);
    expect(board.mode).toBe("llm");
    expect(board.shots[2]?.layoutMode).toBe("pip-br");
    verify(board);
  });
  it.each([{}, { decisions: [] }, { decisions: [{ beatId: "unknown", effectId: "unknown" }] }, "bad JSON"])(
    "falls back atomically on %j", async value => {
      const board = await directStoryboard(annuity, { client: { decide: async () => value } });
      expect(board.mode).toBe("fallback");
      expect(board.shots).toEqual((await directStoryboard(annuity)).shots);
    });
  it("bounds stalled clients", async () => {
    const board = await directStoryboard(hongKong, { timeoutMs: 5, retries: 0, client: { decide: () => new Promise(() => {}) } });
    expect(board.mode).toBe("fallback");
  });
});

describe("two-round local edits", () => {
  it("edits only shot two, locks shot one and preserves exact bytes across recalculation", async () => {
    const before = await directStoryboard(parseSubtitles(medical));
    const [first, second] = before.shots;
    const edit = applyStoryboardPatch(before, [{ op: "set_layout", beatId: second!.beatId, layoutMode: "pip-br" }]);
    expect(diffStoryboards(before, edit)).toEqual({ inserted: [], deleted: [], changed: [second!.beatId] });
    before.shots.forEach((shot, i) => { if (i !== 1) expect(edit.shots[i]).toBe(shot); });
    const locked = applyStoryboardPatch(edit, [{ op: "lock_shot", beatId: first!.beatId }]);
    const again = await recalculateStoryboard(locked);
    expect(JSON.stringify(again.shots)).toBe(JSON.stringify(locked.shots));
    expect(again.shots[0]).toBe(locked.shots[0]);
    const sparse = await recalculateStoryboard(locked, { minSpacingMs: 60000 });
    expect(sparse.shots[0]).toBe(locked.shots[0]);
    expect(sparse.shots[1]).toBe(edit.shots[1]);
    expect(sparse.shots[3]?.effectId).toBe("passthrough");
    expect(() => applyStoryboardPatch(locked, [{ op: "delete_shot", beatId: first!.beatId }])).toThrow(/Locked/);
    const unlocked = applyStoryboardPatch(locked, [{ op: "unlock_shot", beatId: first!.beatId },
      { op: "set_sfx", beatId: first!.beatId, sfxHint: null }]);
    expect(unlocked.shots[0]?.sfxHint).toBeNull();
  });
  it("audits explicit fact edits and changes templates without inheriting stale params", async () => {
    const board = await directStoryboard(annuity);
    const beatId = board.shots[2]!.beatId;
    const edited = applyStoryboardPatch(board, [{ op: "update_params", beatId,
      params: { metrics: ["退保=-6.48%", "回本=第9年"] }, reason: "人工校对" }]);
    expect(edited.audit[0]?.before.metrics).toEqual(board.shots[2]?.params.metrics);
    expect(edited.audit[0]?.sourceFacts.some(e => e.raw === "-6.49%")).toBe(true);
    expect(edited.audit[0]?.after.metrics).toEqual(edited.shots[2]?.params.metrics);
    const replaced = applyStoryboardPatch(edited, [{ op: "replace_effect", beatId, effectId: "hook-title-card",
      params: { headline: board.shots[2]!.text }, intent: "impact" }]);
    expect(replaced.shots[2]!.params.metrics).toBeUndefined();
    expect(replaced.audit).toHaveLength(2);
    expect(board.audit).toEqual([]);
  });
  it("rejects overlaps atomically, retains stable IDs after insertion and deletion", async () => {
    const board = await directStoryboard(estimateTranscript(annuity));
    const one = board.shots[0]!, two = board.shots[1]!;
    const beatId = two.beatId;
    const saved = JSON.stringify(board);
    expect(() => applyStoryboardPatch(board, [{ op: "adjust_timing", beatId: one.beatId,
      endMs: one.startMs + 100 }])).toThrow(/too short/);
    for (const bad of [{ startMs: one.endMs - 1 }, { endMs: board.shots[2]!.startMs + 1 }, { endMs: NaN }])
      expect(() => applyStoryboardPatch(board, [{ op: "set_sfx", beatId, sfxHint: "pop" },
        { op: "adjust_timing", beatId, ...bad }])).toThrow();
    expect(JSON.stringify(board)).toBe(saved);
    const edit = applyStoryboardPatch(board, [{ op: "adjust_timing", beatId, startMs: two.startMs + 500 },
      { op: "insert_shot", shot: { ...two, beatId: "insert", endMs: two.startMs + 500 } }]);
    expect(diffStoryboards(board, edit)).toEqual({ inserted: ["insert"], changed: [beatId], deleted: [] });
    const deleted = applyStoryboardPatch(edit, [{ op: "delete_shot", beatId: "insert" }]);
    expect(diffStoryboards(edit, deleted).deleted).toEqual(["insert"]);
    expect((await recalculateStoryboard(deleted)).shots.map(s => s.beatId)).toEqual(board.shots.map(s => s.beatId));
    expect((await directStoryboard("开头多一句。\n" + annuity)).shots.slice(1).map(s => s.beatId))
      .toEqual(board.shots.map(s => s.beatId));
  });
});
