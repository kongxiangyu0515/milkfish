import { expect, it } from "vitest";
import { applyV6Modifications, verifyNumbers, v6Calm, v6NumericFacts, V6FactError, V6TemplateParamSpecSchema, type V6TemplateParamSpec } from "./index";

const specs: V6TemplateParamSpec[] = [
  { key: "headline", scope: "shot", control: "text", maxChars: 12 },
  { key: "number", scope: "shot", control: "slider", min: 0, max: 20, step: .5 },
  { key: "showBadge", scope: "shot", control: "checkbox" },
  { key: "variant", scope: "shot", control: "enum", options: ["paper", "glass"] },
  { key: "focusPoint", scope: "scene", control: "point" },
  { key: "accentToken", scope: "global", control: "colorToken" },
];

it("resolves scoped controls without introducing new facts", () => {
  const patch = { headline: "方案", number: 12.5, variant: "glass", showBadge: false };
  expect(applyV6Modifications(specs, "shot", patch, "方案１２．５")).toEqual(patch);
  expect(applyV6Modifications(specs, "scene", { focusPoint: [0, 1] }, "")).toEqual({ focusPoint: [0, 1] });
  expect(applyV6Modifications(specs, "global", { accentToken: "inkPrimary" }, "")).toEqual({ accentToken: "inkPrimary" });
});
it.each(["easing", "zOrder", "safeZone", "light", "fontFamily", "expression", "constructor", "__proto__"])("locks %s", key => {
  expect(V6TemplateParamSpecSchema.safeParse({ ...specs[0], key }).success).toBe(false);
  expect(() => applyV6Modifications(specs, "shot", { [key]: "abc" }, "abc")).toThrow();
});
it.each([{ number: 3.25 }, { number: 22 }, { number: NaN }, { number: 5 }, { number: "12" }, { showBadge: 1 },
  { variant: "gold" }, { headline: "虚构产品" }, { accentToken: "bg" }])("refuses invalid patch %j", patch => {
  expect(() => applyV6Modifications(specs, "shot", patch as never, "方案12，22，3.25")).toThrow();
});
it("rejects absolute color, out-of-bounds points and forged metadata", () => {
  expect(() => applyV6Modifications(specs, "global", { accentToken: "#abcdef" as never }, "")).toThrow();
  expect(() => applyV6Modifications(specs, "scene", { focusPoint: [1.01, 0] }, "")).toThrow();
  expect(V6TemplateParamSpecSchema.safeParse({ ...specs[0], easing: "linear" }).success).toBe(false);
});
it.each([
  ["无保证", "保证"], ["非保證", "保證"], ["不提供任何保证", "任何保证"], ["０％保证", "保证"],
  ["不提供任何保證，保證收益", "保證收益"], ["５％～７％", "7%"], ["负３．２％", "3.2%"],
  ["领取１２，５００美元", "500美元"], ["第２年起", "2"], ["领取５％", "5"], ["方案１２", "2"],
  ["约５％", "5%"], ["５％至７％", "5%"], ["三年交", "五年交"], ["回报５％", "回报６％"],
])("does not turn %s into %s", (source, candidate) => {
  expect(() => verifyNumbers(source, candidate)).toThrow(V6FactError);
  expect(verifyNumbers(source, source)).toBe(true);
});
it("normalizes fullwidth text while retaining the entire range", () => {
  expect(verifyNumbers("３．２％～５％", "3.2%~5%")).toBe(true);
  expect(verifyNumbers("每年领取５％", "5%")).toBe(true);
});

it.each(["非常稳健，指标９９％", "未来回报99%", "未來回報99%", "无论哪个方案都是99%", "無論哪個方案都是99%",
  "不错，指标达到99%", "不錯，指標達到99%", "不仅如此，指标99%", "不止如此，指标99%", "不只如此，指标99%",
  "不过，指标99%"])("keeps an intact positive fact in %s", text => {
  expect(v6Calm(text)).toBe(false);
  expect(verifyNumbers(text, "99%")).toBe(true);
  expect(() => verifyNumbers(text, "99")).toThrow(V6FactError);
});

it.each(["缺乏", "缺少", "严禁承诺", "嚴禁承諾", "禁止", "切勿轻信", "别信", "別信", "勿信", "莫信", "取消",
  "非常稳健，但不提供任何", "未来未必", "无论如何都非"])("preserves a warning beginning with %s", start => {
  for (const promise of ["保证", "保证收益", "保證收益"]) {
    const text = start + promise;
    expect(v6Calm(text)).toBe(true);
    expect(() => verifyNumbers(text, promise)).toThrow(V6FactError);
    expect(verifyNumbers(text, text)).toBe(true);
  }
});

it.each(["3%〜5%", "3%——5%", "３％ —— ５％", "收益最高5%", "高达5%", "高達5%", "最低5%", "低至5%",
  "小于5%", "大于5%", "大概5%", "不止5%", "收益5%左右", "5%上下", "5%以内", "5%以外", "5%封顶", "5%起",
  "負增長，回報5%", "负增长，指标5%", "负利率，基准5%", "負回報，基準5%"])("keeps qualifications in %s", text => {
  expect(v6Calm(text)).toBe(true);
  expect(() => verifyNumbers(text, "5%")).toThrow(V6FactError);
  expect(verifyNumbers(text, text)).toBe(true);
});
it.each(["10万以下", "10万以上", "10萬以內", "10万封頂"])("protects %s", text => {
  expect(() => verifyNumbers(text, "10万")).toThrow(V6FactError);
});
it.each(["欧元", "歐元", "英镑", "英鎊", "日元", "新币", "新幣", "加元", "澳元", "基点", "bp", "BPS",
  "个百分点", "個百分點", "万欧元", " EUR"])("retains %s on labels and rejects bare sliders", unit => {
  const source = "收益１２" + unit;
  expect(verifyNumbers(source, "12" + unit)).toBe(true);
  expect(() => verifyNumbers(source, "12")).toThrow(V6FactError);
  expect(() => applyV6Modifications(specs, "shot", { number: 12 }, source)).toThrow(V6FactError);
});
it("binds currency and range endpoints to their original occurrence and UTF-16 offsets", () => {
  expect(() => verifyNumbers("收益12欧元，方案12", "收益12")).toThrow(V6FactError);
  for (const text of ["领取€12", "领取12€", "领取欧元12", "领取EUR 12", "领取12\t欧元"]) {
    expect(() => verifyNumbers(text, 12)).toThrow(V6FactError);
  }
  expect(v6Calm("金额-€12")).toBe(true);
  expect(verifyNumbers("领取12\t欧元", "12\t欧元")).toBe(true);
  expect(() => verifyNumbers("领取12 欧元", "12\t欧元")).toThrow(V6FactError);
  expect(verifyNumbers("３％〜５％", "3%~5%")).toBe(true);
  expect(v6NumericFacts("㍿３歐元——５歐元")).toEqual([{ index: 1, text: "３歐元——５歐元", range: true }]);
});
