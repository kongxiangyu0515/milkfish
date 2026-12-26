import { describe, expect, it } from "vitest";
import { productionBoard } from "./art";
import { editorial } from "./editorial";
import { asSrt, phrases, withdrawalRows } from "./highlight-captions";
import { composition } from "./render";

const evidence = "225提领，就是两年交，从第二年开始，每年可以领取总保费的5%。" +
  "555提领啊，就是五年交，从第五年开始每年领取总保费的5%。" +
  "567提取，我以5年交、每年5万、总保费25万的情况下，从第6年开始，年年都可以提取7%。";
const rows = withdrawalRows(evidence);
const cues = phrases({ startMs: 44000, endMs: 47580, text: "每年提取，比例为5%。" }, [["提取，", 45600]]);
const layer = editorial({ cues, rows });

describe("72 s editorial cut", () => {
  it("keeps exact digits, punctuation inside numbers and half-open caption intervals", () => {
    expect(asSrt(cues)).toContain("00:00:45,600 --> 00:00:47,580\n比例为5%");
    expect(layer.draw(undefined, 45599)).toContain("每年提取");
    expect(layer.draw(undefined, 45600)).toContain("比例为5%");
    expect(layer.draw(undefined, 47580)).not.toContain("比例为5%");
    expect(phrases({ startMs: 0, endMs: 500, text: "6.5%时代。" }, [])[0]?.text).toBe("6.5%时代");
    expect(() => phrases(cues[0]!, [["不存在", 44500]])).toThrow(/marker/);
  });
  it("rejects missing or inconsistent terms before rendering the comparison", () => {
    expect(rows).toEqual([["225","2年","第2年","5%"], ["555","5年","第5年","5%"], ["567","5年","第6年","7%"]]);
    for (const part of ["两年交", "第五年", "第6年", "7%", "总保费的5%"])
      expect(() => withdrawalRows(evidence.replace(part, ""))).toThrow(/evidence/);
  });
  it("holds all three rows and the disclosure through the final frame", () => {
    const last = layer.draw(undefined, 71966);
    expect(last).toEqual(layer.draw(undefined, 71000));
    for (const label of [...rows.flat(), "提取比例不代表收益率", "以正式保单条款为准"]) expect(last).toContain(label);
    expect(last).not.toMatch(/236|口播原话|NaN|undefined/);
  });
  it("replaces internal quote metadata and leaves room for the footer", () => {
    const shot = productionBoard({
      title: "测试", aspectRatio: "9:16", fps: 30, paletteId: "finance-terminal",
      shots: [{ shotId: "risk", effectId: "quote-spotlight-card", startMs: 44000, endMs: 48000,
        params: { author: "口播原话", sourceLabel: "提领风险", quote: "断单风险", accentBar: true } }],
    }).resolvedShots[0]!;
    const svg = layer.draw(shot, 46000);
    expect(svg).toContain("留意断单风险");
    expect(svg).not.toContain("口播原话");
    const { x, y, w, h } = layer.windows["pip-br"];
    expect(x+w).toBeLessThan(1080*.86);
    expect(y+h).toBeLessThan(1310);
    expect(1430+62).toBeLessThan(1920*.78);
    const pip = { ...shot, layoutMode: "pip-br" as const };
    const graph = composition([pip], true, layer.windows).join(" ");
    expect(graph).toContain(`overlay=${x}:${y}:enable='between(n,1320,1439)'[art1];[art1][1:v]overlay`);
    expect(layer.draw(pip, 46000)).toContain('mask="url(#camera)"');
  });
});
