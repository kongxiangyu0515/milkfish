import { describe, expect, it } from "vitest";
import { ASSETS } from "./asset-search";
import { formatScriptAnnotation } from "./asset-refs";
import { tCat } from "./messages-catalog";
import { englishSample } from "./preview-samples";
import { lineExamples, matchScriptLine, matchScriptLineCandidates } from "./script-line-matcher";

const cases = [
  ["warning", lineExamples[0]!, "The hidden catch in 3 numbers"],
  ["compare", lineExamples[1]!, "Compare three plans with a gap of over 40%"],
  ["steps", lineExamples[2]!, "Break it down in three steps"],
  ["reaction", "这也太离谱了", "Are you kidding me?"],
  ["data", "数据增长了三成", "The chart shows steady growth"],
  ["quote", "记住这句话", "Remember this quote"],
  ["hook", "你知道为什么吗", "Have you ever wondered why?"],
  ["outro", "点赞关注，我们下期见", "Subscribe and share"],
] as const;

describe("script line matching", () => {
  it.each(cases)("matches %s in both languages", (intent, zh, en) => {
    for (const lang of ["zh", "en"] as const) {
      const line = lang === "zh" ? zh : en;
      const match = matchScriptLine(line, lang)!;
      expect(match.intent).toBe(intent);
      expect(match.assets.map(row => row.domain)).toEqual(["effects", "typography", "stickers"]);
      expect(match.assets.every(row => /^MF-[A-Z]{2}-\d{3}$/.test(row.ref))).toBe(true);
      expect(matchScriptLine(line, lang)).toEqual(match);
      const names = match.assets.map(row => lang === "zh" ? row.nameZh : row.nameEn);
      expect([match.reason, ...names].join(" ")).not.toMatch(lang === "zh"
        ? /[a-z]|稳赚|保本|无风险|保证收益/i : /[\p{Script=Han}\u3000-\u303f\uff01-\uff60]|guaranteed returns/iu);
      expect(match.assets.map((row, i) => formatScriptAnnotation(row.domain, row.id, names[i]!, lang))
        .join("\n").split("\n")).toHaveLength(3);
    }
  });

  it("ignores blank lines and ranks specific input terms above generic cues", () => {
    expect(matchScriptLine(" \n ", "en")).toBeNull();
    expect(matchScriptLine("方案定价对比", "zh")?.assets[0]?.nameZh).toContain("方案定价");
    expect(matchScriptLine("性能横向对比", "zh")?.assets[0]?.nameZh).toContain("性能横向");
    expect(matchScriptLine("４０％", "zh")?.intent).toBe("data");
    expect(matchScriptLine("记住这 1 句话", "zh")?.intent).toBe("quote");
    expect(matchScriptLine("A quiet afternoon", "en")?.assets).toHaveLength(3);
    for (const example of lineExamples) expect(tCat(example, "en")).not.toMatch(/\p{Script=Han}/u);
  });

  it("stays below one millisecond per local match on average", () => {
    const samples = cases.flatMap(([, zh, en]) => [zh, en]);
    const start = performance.now();
    for (let i = 0; i < 1000; i++) matchScriptLine(samples[i % samples.length]!, i % 2 ? "en" : "zh");
    const mean = (performance.now() - start) / 1000;
    console.info("Mean local match (ms)", mean.toFixed(4));
    expect(mean).toBeLessThan(1);
  });

  it("prioritizes closing CTAs over warning or step words in strict script mode", () => {
    const zhOutro = "这份避坑清单建议先点个收藏，下期我拆解真实理赔案例";
    expect(matchScriptLineCandidates(zhOutro, "zh", { strict: true, isLast: true })?.intent).toBe("outro");
    expect(matchScriptLineCandidates(zhOutro, "zh", { strict: true })?.intent).toBe("outro");
    expect(matchScriptLineCandidates("避坑指南先关注收藏", "zh", { strict: true, isLast: true })?.intent).toBe("outro");
    expect(matchScriptLineCandidates("别踩雷，评论区告诉我你的想法", "zh", { strict: true })?.intent).toBe("outro");
    // Mid-script non-CTA "关注" must not hijack a genuine warning line.
    expect(matchScriptLineCandidates("买港险最需要关注的是这个风险", "zh", { strict: true, isLast: false })?.intent).toBe("warning");
    expect(matchScriptLineCandidates(
      "Avoid these 3 pitfalls—save this checklist and subscribe for the next episode",
      "en",
      { strict: true, isLast: true },
    )?.intent).toBe("outro");
    expect(matchScriptLineCandidates(
      "Don't miss these risks—follow and comment below!",
      "en",
      { strict: true, isLast: true },
    )?.intent).toBe("outro");
  });

  it("renders the weekly chart in the selected language", () => {
    const row = ASSETS.find(asset => asset.ref === "MF-FX-010");
    if (row?.domain !== "effects") throw new Error("Missing weekly chart");
    const params = row.item.defaultParams;
    const labels = (points: unknown) => (points as { label: string }[]).map(p => p.label);
    expect(labels(params.points)).toEqual(["周一", "周二", "周三", "周四", "周五", "周六", "周日"]);
    expect(labels(englishSample(params).points)).toEqual(["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]);
  });
});
