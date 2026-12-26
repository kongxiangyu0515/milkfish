import { describe, expect, it } from "vitest";
import { REGISTRY as registry } from "@milkfish/catalog/registry";
import { getParamsSchema } from "@milkfish/catalog/params";
import { STORYBOARD_EXPORT_FORMATS, compileStoryboard, exportStoryboardByFormat, validateSingleTrackTimeline } from "@milkfish/schema";
import { insuranceExample, parseAnnotatedScript, planStoryboardFromScript as plan, type ScriptBeat } from "./index";

const settings = { title: "这次升级值不值", paletteId: registry.palettes[0]!.id, fps: 30, aspectRatio: "16:9" as const };
const beats: ScriptBeat[] = [
  { id: "intro", intent: "hook", startMs: 0, endMs: 2400, text: "续航提升了多少？", overlay: { typographyId: "impact-stripe" } },
  { id: "hours", intent: "evidence", startMs: 2400, endMs: 5400, text: "旧款:12，新款:18" },
  { id: "end", intent: "summary", startMs: 5400, endMs: 8400, text: "同样亮度，续航更长，按需升级" },
];
const board = plan({ settings, beats }, registry);
const compiled = compileStoryboard(board, registry);

describe("L2 one-pass script to single-track storyboard", () => {
  it("preserves every interval, fills all parameters and resolves both overlay types", () => {
    expect(plan({ settings, beats }, registry)).toEqual(board);
    validateSingleTrackTimeline(compiled);
    expect(compiled.totalDurationMs).toBe(8400);
    expect(board.shots.map(s => s.effectId)).toEqual(["hook-title-card", "bar-compare-chart", "three-point-takeaway"]);
    for (const [i, shot] of board.shots.entries()) {
      const { id, startMs, endMs } = beats[i]!;
      expect(shot).toMatchObject({ beatId: id, startMs, endMs });
      expect(getParamsSchema(shot.effectId)!.parse(shot.params)).toEqual(shot.params);
      expect(shot.params).toEqual(compiled.resolvedShots[i]!.mergedParams);
    }
    expect(board.shots[0]).toMatchObject({ params: { headline: beats[0]!.text }, overlay: { text: beats[0]!.text } });
    expect(board.shots[1]).toMatchObject({ params: { series: [{ label: "旧款", value: 12 }, { label: "新款", value: 18 }] },
      overlay: { stickerId: "ink-ring" } });
    expect(board.shots[2]!.params?.items).toEqual(["同样亮度", "续航更长", "按需升级"]);
  });
  it.each([
    ["srt", "00:00:02,400 --> 00:00:05,400", "双笔圈选"],
    ["jianying-json", "思源黑体 Heavy", "ink-ring"],
    ["fcpxml", "PingFang SC Semibold", "ink-ring"],
    ["after-effects-jsx", "SourceHanSansSC-Heavy", "ink-ring"],
    ["gsap-js", "Noto Sans SC", "ink-ring"],
    ["css-timeline", "Noto Sans SC", "ink-ring"],
    ["remotion-tsx", "Noto Sans SC", "ink-ring"],
  ] as const)("hands off %s with target-specific hints", (format, marker, sticker) => {
    const { content } = exportStoryboardByFormat(compiled, format);
    expect(content).toContain(marker);
    expect(content).toContain(sticker);
    expect(content).toContain(beats[0]!.text);
  });
  it("extracts percentages and focus cues, and prevents nested data loss", () => {
    const beat = beats[1]!;
    expect(plan({ settings, beats: [{ ...beat, text: "甲:60%，乙:40%" }] }, registry).shots[0]?.params?.unit).toBe("%");
    expect(plan({ settings, beats: [{ ...beat, intent: "focus", text: "右上角" }] }, registry).shots[0]?.params?.target).toEqual([0.75, 0.25]);
    const binding = { effectId: "bar-compare-chart", params: {
      series: [{ label: "旧款", value: 12, extra: true }, { label: "新款", value: 18 }],
    } };
    expect(() => plan({ settings, beats: [{ ...beat, binding }] }, registry)).toThrow(/extra/);
  });
  it("rejects overlap, missing data, invalid bindings and unknown assets", () => {
    for (const change of [{ startMs: 100 }, { text: "没有数据" }, { overlay: { stickerId: "missing" } },
      { binding: { effectId: "hook-title-card", params: { bad: 1 } } }]) {
      expect(() => plan({ settings, beats: [beats[0]!, { ...beats[1]!, ...change }] }, registry)).toThrow();
    }
  });
  it("allows an editorial plugin but honors a manual choice first", () => {
    const rule = () => ({ effectId: "quote-spotlight-card" });
    const intro = beats[0]!;
    expect(plan({ settings, beats: [intro] }, registry, [rule]).shots[0]?.params?.quote).toBe(intro.text);
    expect(plan({ settings, beats: [{ ...intro, binding: { effectId: "hook-title-card" } }] },
      registry, [rule]).shots[0]?.params?.headline).toBe(intro.text);
  });
});

describe("金融保险模拟稿 L2", () => {
  const beats = parseAnnotatedScript(insuranceExample);
  const script = { settings: { ...settings, title: "模拟口播" }, beats, recipeId: "insurance-talk" };
  const storyboard = plan(script, registry);
  const output = compileStoryboard(storyboard, registry);
  it("directly produces four ordered, timed and fully populated shots", () => {
    validateSingleTrackTimeline(output);
    expect(output.totalDurationMs).toBe(16500);
    expect(storyboard.shots.map(s => s.effectId)).toEqual([
      "hook-title-card", "host-evidence-dock", "insurance-metrics", "analogy-columns",
    ]);
    for (const [i, shot] of storyboard.shots.entries()) {
      const { id, startMs, endMs } = beats[i]!;
      expect(shot).toMatchObject({ beatId: id, startMs, endMs });
      expect(getParamsSchema(shot.effectId)!.parse(shot.params)).toEqual(output.resolvedShots[i]!.mergedParams);
    }
    expect(storyboard.shots[0]).toMatchObject({ sfxHint: "impact-boom", overlay: { typographyId: "impact-stripe", text: "先别只看数字！" } });
    expect(storyboard.shots[1]?.overlay).toMatchObject({ text: "6.49%", anchor: "beside-right" });
    expect(storyboard.shots[2]?.params?.metrics).toEqual(["30年预期=6.49%", "第20年累计=12万", "第30年累计=28万", "回本时间=第9年"]);
    expect(storyboard.shots[3]?.params?.columns).toEqual(["保证收益=每月工资=固定保证", "年度分红=年终奖=发放后落袋", "终期分红=股票=波动可回撤"]);
    expect(plan({ settings: script.settings, beats }, registry)).toEqual(storyboard);
  });
  it.each(STORYBOARD_EXPORT_FORMATS)("retains sound and layout cues in %s", format => {
    const { content } = exportStoryboardByFormat(output, format);
    for (const cue of ["impact-boom", "ding", "whoosh", "pop", "pip-br", "full-card", "6.49%", "波动可回撤", "第20年累计=12万", "第30年累计=28万", "回本时间=第9年"]) expect(content).toContain(cue);
  });
  it("fails on malformed annotations and ambiguous metrics, accepts explicit overrides", () => {
    expect(() => parseAnnotatedScript("bad")).toThrow();
    for (const beat of [{ ...beats[1]!, text: "3% 或 4%" }, { ...beats[2]!, annotation: "单个字段" },
      { ...beats[3]!, annotation: "保证收益=每月工资|年度分红=年终奖" }]) {
      expect(() => plan({ ...script, beats: [beat] }, registry)).toThrow();
    }
    const manual = { ...beats[1]!, text: "3% 或 4%", annotation: "4%", sfxHint: "pop" as const, layoutMode: "split" as const };
    expect(plan({ ...script, beats: [manual] }, registry).shots[0]).toMatchObject({
      overlay: { text: "4%" }, sfxHint: "pop", layoutMode: "split",
    });
  });
});
