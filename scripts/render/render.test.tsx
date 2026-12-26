import React from "react";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, it, expect } from "vitest";
import { REGISTRY, getEffectModule } from "@milkfish/catalog";
import { compileStoryboard } from "@milkfish/schema";
import { insuranceExample, planStoryboardFromScript, parseAnnotatedScript, type ScriptBeat } from "@milkfish/planner";
import { artwork, productionBoard, windows, width, height } from "./art";
import { composition } from "./render";
import { sfx, soundPath } from "./audio";

const settings = { title: "事实回归", aspectRatio: "9:16" as const, fps: 30, paletteId: "finance-terminal" };
function plan(source: string, binding?: ScriptBeat["binding"]) {
  const beats = parseAnnotatedScript(source);
  if (binding) beats[0]!.binding = binding;
  return planStoryboardFromScript({ beats, settings, recipeId: "insurance-talk" }, REGISTRY);
}
const demo = plan(insuranceExample);
const timeline = productionBoard(demo);

function visible(svg: string) {
  const nodes = [...svg.matchAll(/<text\b[^>]*>([^<]*)<\/text>/g)].map(m => m[1]);
  expect(nodes.join("")).not.toMatch(/Orders by quarter|12k|18k|口播人物|示例 [AB]|参数无效|三个关键字/);
  return nodes;
}
describe("生产事实只核对渲染文字，不读取 notes 或 aria-label", () => {
  it.each([
    ["保费100万美元。", "保费", "100万美元"],
    ["保额50万港元。", "保额", "50万港元"],
    ["30年翻3.5倍。", "30年翻", "3.5倍"],
    ["第3年-6.49%。", "第3年", "-6.49%"],
    ["30年预期收益为3%-5%，且非保证。", "30年预期收益，且非保证", "3%-5%"],
    ["同比下降-6.49%。", "同比下降", "-6.49%"],
    ["非保证收益−2.7％。", "非保证收益", "−2.7％"],
    ["区间为3至5%。", "区间", "3至5%"],
    ["区间为3 至 5 %。", "区间", "3 至 5 %"],
    ["预期收益-3%至+5%。", "预期收益", "-3%至+5%"],
    ["保证金额为12.80万元。", "保证金额", "12.80万元"],
    ["非保证金额约1,200万元。", "非保证金额约", "1,200万元"],
    ["预计第9年回本。", "预计", "第9年回本"],
    ["保证2%，预期5%。 // 5%", "预期", "5%"],
  ])("preserves %s", (text, context, value) => {
    const shot = productionBoard(plan("0-2600 metric " + text)).resolvedShots[0]!;
    expect(visible(artwork(shot, 1500))).toEqual([context, value]);
  });
  it.each(["区间为3%至5。", "同比-.49%。", "原数是4%。 // 8%", "区间为3至5%。 // 5%", "同比下降-6.49%。 // 6.49%", "保证2%，预期5%。"])(
    "rejects ungrounded or ambiguous %s", text => expect(() => plan("0-2600 metric " + text)).toThrow());
  const series = [{ label: "甲", value: 12 }, { label: "乙", value: 18 }];
  const partial = { effectId: "bar-compare-chart", params: { series } };
  it.each(["", "万元", "%"])("does not add a demo title or scale to a partial binding with unit '%s'", unit => {
    const board = plan("0-2600 compare 甲:12" + unit + "，乙:18" + unit, partial);
    const s = compileStoryboard(board, REGISTRY).resolvedShots[0]!;
    const { Preview } = getEffectModule(s.effect.id)!;
    expect(visible(renderToStaticMarkup(<Preview timeMs={1700} durationMs={2600} timing={s.effect.timing}
      palette={s.palette} params={s.mergedParams} aspectRatio="9:16" />)))
      .toEqual(["数据对比", "12" + unit, "甲", "18" + unit, "乙"]);
  });
  it("plots signed grouped currency values inside the generic lower third", () => {
    const shot = productionBoard(plan("0-2600 compare 甲:-1,200 万港元，乙:2,300 万港元，",
      { effectId: "bar-compare-chart" })).resolvedShots[0]!;
    const svg = artwork({ ...shot, layoutMode: "overlay" }, 1700);
    expect(svg).toContain('x="64" y="1080" width="832" height="468"');
    expect(visible(svg)).toEqual(["数据对比", "-1200万港元", "甲", "2300万港元", "乙"]);
    expect(svg).not.toMatch(/height="-|NaN/);
  });
  it("fits four two-line risk labels inside their overlay rows", () => {
    const risk = "仅作演示实际数值可能波动甚至发生回撤请注意风险";
    const columns = ["甲", "乙", "丙", "丁"].map(l => l + "=工资=" + risk);
    const shot = productionBoard(plan("0-6000 analogy 类比 // " + columns.join("|"))).resolvedShots[0]!;
    const svg = artwork({ ...shot, layoutMode: "overlay" }, 4700);
    expect(visible(svg).join("").split(risk)).toHaveLength(5);
    const scales = [...svg.matchAll(/scale\(1 ([\d.]+)\)/g)];
    expect(scales).toHaveLength(4);
    const rowHeight = 1600 * 0.46 * 0.76 / 4 - 14;
    for (const m of scales) expect(0.71 * rowHeight + 38 * Number(m[1])).toBeLessThan(rowHeight);
  });
  it("rejects absent or mixed units and incomplete cards", () => {
    expect(() => plan("0-2600 compare 看对比", partial)).toThrow(/unit/);
    expect(() => plan("0-2600 compare 甲:12万元，乙:18元", partial)).toThrow(/单位/);
    expect(() => plan("0-2600 overview 看这张表", { effectId: "insurance-metrics", params: { heading: "金额" } })).toThrow();
    const copy = structuredClone(demo);
    delete copy.shots[2]!.params!.metrics;
    expect(() => productionBoard(copy)).toThrow();
    delete copy.shots[0]!.overlay!.text;
    expect(() => productionBoard(copy)).toThrow(/overlay/);
  });
  it("retains long risk labels and fails instead of clipping over budget", () => {
    const line = "0-6000 analogy 类比 // 甲=工资=固定保证|乙=股票=";
    const risk = "仅作演示实际数值可能波动甚至发生回撤";
    const shot = productionBoard(plan(line + risk)).resolvedShots[0]!;
    expect(visible(artwork(shot, 4550)).join("")).toBe("概念拆解甲工资固定保证乙股票" + risk);
    expect(() => plan(line + risk.repeat(2))).toThrow();
  });
  it("keeps none intervals completely free of effects and sound", () => {
    const board = productionBoard(plan("0-2600 none 这句无需配效。"));
    expect(board.resolvedShots).toEqual([]);
    expect(visible(artwork(undefined, 900))).toEqual([]);
    expect(composition([], false).join(" ")).not.toContain("adelay");
  });
  it("renders the four complete shots without any extra visible numbers", () => {
    const actual = timeline.resolvedShots.map(s => visible(artwork(s, s.durationMs * 0.76)));
    expect(actual).toEqual([
      ["你看懂这张演示表了吗？", "先别只看数字！"],
      ["这份模拟表中，30年预期收益", "6.49%"],
      ["收益总览", "30年预期", "6.49%", "第20年累计", "12万", "第30年累计", "28万", "回本时间", "第9年"],
      ["概念拆解", "保证收益", "每月工资", "固定保证", "年度分红", "年终奖", "发放后落袋", "终期分红", "股票", "波动可回撤"],
    ]);
  });
});
describe("frame and sample boundaries", () => {
  it("preserves source and places all four real clips at their absolute offsets", () => {
    const graph = composition(timeline.resolvedShots, true).join(" ");
    expect(graph).toContain("[0:a]");
    expect(graph).toContain("fps=30");
    expect(graph).toContain("tpad=stop_mode=clone:stop=1");
    expect(graph).toContain("alimiter=limit=0.82:attack=5:release=50:level=0,atrim=start_sample=239");
    expect(graph).toContain("between(n,300,494)");
    for (const s of timeline.resolvedShots) {
      const clip = sfx[s.sfxHint!];
      const wav = readFileSync(soundPath(clip.file));
      expect(wav.toString("ascii", 0, 4)).toBe("RIFF");
      expect(wav.length).toBe(44 + clip.durationMs * 96);
      expect(wav.subarray(44).some(v => v > 0)).toBe(true);
      expect(graph).toContain("adelay=" + s.startMs + "|" + s.startMs);
    }
  });
  it("keeps the PiP including its border clear of the social UI", () => {
    const { x, y, w, h } = windows["pip-br"];
    expect(x + w + 4).toBeLessThanOrEqual(width * .86);
    expect(y + h + 4).toBeLessThanOrEqual(height * .82);
  });
  it.each([
    ["keyword-callout", { leadText: "重点", keyword: "提领能力", annotation: "一", badgeText: "重点", markerSkew: -8 }, "提领能力"],
    ["step-flow-cards", { heading: "领取", steps: ["两年交", "第二年起", "总保费的5%"], highlightActiveStep: true }, "总保费的5%"],
    ["quote-spotlight-card", { sourceLabel: "摘录", author: "讲述者", quote: "注意风险", accentBar: true }, "注意风险"],
  ] as const)("supports native transparent %s", (effectId, params, text) => {
    const shot = productionBoard({ ...settings, shots: [
      { shotId: "proof", effectId, params, layoutMode: "overlay", startMs: 0, endMs: 3000 },
    ] }).resolvedShots[0]!;
    const svg = artwork(shot, 1600);
    expect(visible(svg)).toContain(text);
    expect(svg).toContain('width="850"');
    const full = artwork({ ...shot, layoutMode: "full-card" }, 1600);
    expect(visible(full)).toContain(text);
    expect(full).not.toContain('width="850"');
    const missing = { ...params } as Record<string, unknown>;
    delete missing[Object.keys(missing)[0]!];
    expect(() => productionBoard({ ...settings, shots: [
      { shotId: "incomplete", effectId, params: missing, startMs: 0, endMs: 3000 },
    ] })).toThrow();
    expect(svg).not.toContain('fill-rule="evenodd"');
  });
  it("covers transparent and cutout layouts with no host placeholder", () => {
    for (const shot of timeline.resolvedShots) {
      const svg = artwork({ ...shot, layoutMode: "overlay" }, 1000);
      expect(svg).not.toContain(shot.palette.tokens.bg + '" width="1080"');
      expect(svg).not.toContain("口播人物");
    }
    for (const layoutMode of ["pip-bl", "pip-br", "split"] as const) {
      const shot = { ...timeline.resolvedShots[3]!, layoutMode };
      expect(artwork(shot, 1000)).toContain('fill-rule="evenodd"');
      expect(composition([shot], false).join(" ")).toContain("[src" + layoutMode + "]");
    }
  });
});
