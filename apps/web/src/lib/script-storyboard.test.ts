import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { REGISTRY } from "@milkfish/catalog/registry";
import type { StoryboardSpec } from "@milkfish/schema";
import { ScriptAnnotator } from "../components/ScriptAnnotator";
import { I18nProvider, type Lang } from "./i18n";
import { matchScriptLine, matchScriptLineCandidates } from "./script-line-matcher";
import { buildShotsFromAnnotations, formatAnnotatedScript, planScriptAnnotations,
  scriptExample, selectedAssets, splitScriptSentences } from "./script-storyboard";
import { compileForPreview, sequenceError } from "./storyboard";

const board: StoryboardSpec = {
  title: "Draft", aspectRatio: "9:16", targetTool: "jianying",
  fps: 30, paletteId: REGISTRY.palettes[0]!.id, shots: [],
};

function render(lang: Lang, initialScript: string) {
  return renderToStaticMarkup(createElement(I18nProvider, {
    initialLang: lang,
    children: createElement(ScriptAnnotator, {
      initialScript, open: true, board, setBoard: vi.fn(), locate: vi.fn(), add: vi.fn(),
    }),
  }));
}

describe("script annotations", () => {
  it("splits on Chinese punctuation, English sentence endings and line breaks without losing decimals", () => {
    expect(splitScriptSentences(" \n 你好？！他说：“你好。”再见；\r\n\n3.14 is pi. Really? Yes! "))
      .toEqual(["你好？！", "他说：“你好。”", "再见；", "3.14 is pi.", "Really?", "Yes!"]);
    expect(splitScriptSentences("a\nb\nc", 2)).toEqual(["a", "b"]);
    expect(planScriptAnnotations(" \r\n", "zh").beats).toEqual([]);
    const full = scriptExample.en + "\n" + scriptExample.en;
    expect(planScriptAnnotations(full, "en").truncated).toBe(false);
    const overflow = planScriptAnnotations(full + "\nmore", "en");
    expect(overflow.beats).toHaveLength(12);
    expect(overflow.truncated).toBe(true);
    expect(render("en", full + "\nmore")).toContain("Showing the first 12 lines");
  });

  it("keeps single-line fallback opt-in for multi-line narration", () => {
    const text = "A quiet afternoon";
    const [single] = planScriptAnnotations(text, "en").beats;
    expect(single?.mode).toBe("matched");
    expect(single?.candidates.matchedByRule).toBe(false);
    expect(selectedAssets(single!)).toEqual(matchScriptLine(text, "en")!.assets);
    const { beats } = planScriptAnnotations(text + "\nAnd here we are.", "en");
    expect(beats.every(beat => beat.mode === "clean")).toBe(true);
    expect(formatAnnotatedScript(beats, "en")).not.toContain("MF-");
    expect(buildShotsFromAnnotations(beats, board, "en")).toEqual([]);
    expect(buildShotsFromAnnotations([{ ...beats[0]!, mode: "matched" }], board, "en")).toHaveLength(1);
  });

  it.each(["warning", "compare", "steps", "subscribe", "wow", "why", "quote", "data"])(
    "rotates three unique sets deterministically for %s", line => {
      const match = matchScriptLineCandidates(line, "en", board)!;
      expect(match.matchedByRule).toBe(true);
      const { beats } = planScriptAnnotations(Array(4).fill(line).join("\n"), "en", board);
      const sets = beats.map(beat => selectedAssets(beat).map(row => row.ref));
      for (let i = 0; i < 3; i++) expect(new Set(sets.slice(0, 3).map(set => set[i])).size).toBe(3);
      expect(sets[3]![0]).not.toBe(sets[2]![0]);
      expect(sets[0]).toEqual(matchScriptLine(line, "en")!.assets.map(row => row.ref));
    });

  it("avoids adjacent repeats when the ranking changes", () => {
    const { beats } = planScriptAnnotations("性能横向对比。方案定价对比。响应速度对比。", "zh");
    const ids = beats.map(beat => selectedAssets(beat)[0].id);
    expect(ids[0]).not.toBe(ids[1]);
    expect(ids[1]).not.toBe(ids[2]);
  });

  it("rotates non-adjacent repeated intents and prioritizes closing CTAs in a 6-line finance script", () => {
    const financeScript = [
      "买港险只看 6.5% 演示收益，背后藏着 3 个很容易忽略的坑。",
      "其实分红演示表里的数字，分为保证部分和非保证部分。",
      "前 10 年退保可能亏损超过 30%，长期复利要在第 20 年后才明显。",
      "千万别把非保证演示当成固定回报，这才是最大的风险。",
      "拉长到 30 年周期来看，保证收益占比通常只有总演示的 15% 左右。",
      "这份避坑清单建议先点个收藏，下期我拆解真实理赔案例。",
    ].join("\n");
    const { beats } = planScriptAnnotations(financeScript, "zh", board);
    expect(beats.map(beat => beat.mode === "matched" ? beat.candidates.intent : "clean"))
      .toEqual(["warning", "clean", "data", "warning", "data", "outro"]);

    const warnA = selectedAssets(beats[0]!);
    const warnB = selectedAssets(beats[3]!);
    expect(warnA[0].id).not.toBe(warnB[0].id);
    expect(warnA.map(row => row.id)).not.toEqual(warnB.map(row => row.id));

    const dataA = selectedAssets(beats[2]!);
    const dataB = selectedAssets(beats[4]!);
    expect(dataA[0].id).not.toBe(dataB[0].id);
    expect(dataA.map(row => row.id)).not.toEqual(dataB.map(row => row.id));

    const matchedEffects = beats.filter(beat => beat.mode === "matched").map(beat => selectedAssets(beat)[0].id);
    expect(new Set(matchedEffects).size).toBe(5);

    // Swapping a rotated beat still advances cleanly to another candidate.
    const swapped = selectedAssets({ ...beats[3]!, choice: beats[3]!.choice + 1 });
    expect(swapped[0].id).not.toBe(warnB[0].id);
  });

  it("rotates non-adjacent English intents and keeps closing pitfall CTAs as outro", () => {
    const enFinanceScript = [
      "Watch out for the hidden catch behind headline dividend projections.",
      "Every illustration separates guaranteed and non-guaranteed components.",
      "Surrender values in year 10 can lag total premiums by 30%.",
      "Never treat projected bonuses as fixed returns—that is the biggest risk.",
      "Over 30 years, guaranteed payout accounts for roughly 15% of the projection.",
      "Save this pitfall checklist and subscribe for the next episode on real claims.",
    ].join("\n");
    const { beats } = planScriptAnnotations(enFinanceScript, "en", board);
    expect(beats.map(beat => beat.mode === "matched" ? beat.candidates.intent : "clean"))
      .toEqual(["warning", "clean", "data", "warning", "data", "outro"]);
    expect(selectedAssets(beats[0]!)[0].id).not.toBe(selectedAssets(beats[3]!)[0].id);
    expect(selectedAssets(beats[2]!)[0].id).not.toBe(selectedAssets(beats[4]!)[0].id);
  });

  for (const lang of ["zh", "en"] as const) {
    it("renders localized cards, script and clipboard in " + lang, () => {
      const script = scriptExample[lang];
      const { beats } = planScriptAnnotations(script, lang);
      expect(beats.map(beat => beat.mode === "matched" ? beat.candidates.intent : "clean"))
        .toEqual(["hook", "clean", "compare", "warning", "steps", "outro"]);
      const output = formatAnnotatedScript(beats, lang);
      expect(output.match(/MF-(FX|TY|ST)-\d{3}/g)).toHaveLength(15);
      expect(output).toContain(lang === "zh" ? "[留白 · 保持真人画面]" : "[Clean · Keep presenter frame]");
      expect(output).toContain(lang === "zh" ? "[音效: " : "[SFX: ");
      const html = render(lang, script);
      const single = render(lang, beats[0]!.text);
      expect(single.match(/data-match=/g)).toHaveLength(3);
      expect(html).toContain(lang === "zh" ? "共 6 句 · 配效 5 镜 · 留白 1 句" : "6 lines · 5 visual shots · 1 clean beat");
      const visible = (html + single).replace(/<[^>]*>/g, "") + output;
      expect(visible).not.toMatch(/\b(impact-boom|whoosh|ding|pop)\b/);
      if (lang === "en") expect(visible).not.toMatch(/[\p{Script=Han}\u3000-\u303f\uff01-\uff60]/u);
      else expect(visible.replace(/MF-[A-Z]{2}-\d{3}/g, "")).not.toMatch(/[a-z]/i);
    });

    it("builds a playable timeline, preserves notes and supports append and replace in " + lang, () => {
      const { beats } = planScriptAnnotations(scriptExample[lang], lang, board);
      const shots = buildShotsFromAnnotations(beats, board, lang);
      expect(shots).toHaveLength(5);
      const compiled = compileForPreview({ ...board, shots });
      expect(sequenceError(compiled)).toBe("");
      beats.filter(beat => beat.mode === "matched").forEach((beat, i) => {
        const [motion, typography, sticker] = selectedAssets(beat);
        const shot = shots[i]!;
        expect(shot).toMatchObject({
          notes: beat.text, effectId: motion.id, startMs: shots[i - 1]?.endMs ?? 0,
          overlay: { typographyId: typography.id, stickerId: sticker.id }, sfxHint: typography.item.sfxHint,
        });
        expect(shot.endMs - shot.startMs).toBe(motion.item.timing.defaultDurationMs);
        if (lang === "en") {
          expect(shot.overlay!.text!.length).toBeLessThanOrEqual(18);
          expect(JSON.stringify(shot)).not.toMatch(/\p{Script=Han}/u);
        } else expect(shot.overlay!.text).toBeUndefined();
      });
      const existing = { ...board, shots: [{ ...shots[1]!, shotId: "shot-3" }, shots[0]!] };
      const appended = buildShotsFromAnnotations(beats, existing, lang, "append");
      expect(appended[2]!.startMs).toBe(shots[1]!.endMs);
      expect(new Set(appended.map(shot => shot.shotId)).size).toBe(7);
      expect(buildShotsFromAnnotations(beats, existing, lang, "replace")).toEqual(shots);
      expect(existing.shots).toHaveLength(2);
    });
  }

  it("plans twelve lines in under five milliseconds on average", () => {
    const input = scriptExample.zh + "\n" + scriptExample.en;
    expect(planScriptAnnotations(input, "en").beats).toHaveLength(12);
    const start = performance.now();
    for (let i = 0; i < 200; i++) planScriptAnnotations(input, i % 2 ? "zh" : "en", board);
    const mean = (performance.now() - start) / 200;
    console.info("Mean 12-line plan (ms)", mean.toFixed(4));
    expect(mean).toBeLessThan(5);
  });
});
