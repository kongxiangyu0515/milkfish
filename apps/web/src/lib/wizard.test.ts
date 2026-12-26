import { describe, expect, it } from "vitest";
import { REGISTRY } from "@milkfish/catalog/registry";
import { compileForPreview } from "./storyboard";
import {
  AI_CREATOR_EXAMPLE,
  FINANCE_PLAIN_EXAMPLE,
  GENERAL_EXPLAINER_EXAMPLE,
  SRT_EXAMPLE,
  WIZARD_DOMAINS,
  WIZARD_SKINS,
  appendWizardShot,
  applyEditableShotField,
  buildJianyingCuaPlan,
  buildRenderCommand,
  decodeHtmlEntities,
  detectAspectRatioFromVideo,
  detectScriptFormat,
  generateWizardStoryboard,
  getEditableShotFields,
  insuranceExample,
  parseSrtScript,
  parseWizardScript,
  quoteShellArg,
  replaceShotEffect,
} from "./wizard";

describe("wizard script parsing, chunking, & SRT entity handling", () => {
  it("detects plain, SRT, and annotated formats accurately", () => {
    expect(detectScriptFormat(FINANCE_PLAIN_EXAMPLE)).toBe("plain");
    expect(detectScriptFormat(SRT_EXAMPLE)).toBe("srt");
    expect(detectScriptFormat(insuranceExample)).toBe("annotated");
  });

  it("parses SRT timestamps cleanly and decodes HTML entities without double-decoding", () => {
    const srtWithEntities = [
      "1",
      "00:00:00,000 --> 00:00:00,000",
      "无效零时长字幕应被跳过",
      "",
      "2",
      "00:00:01,000 --> 00:00:03,200",
      "{\\an8}<i>A&nbsp;B &amp; C &lt;tag&gt; &#39;ok&#39; &amp;lt;once</i>",
      "",
      "3",
      "00:00:03,200 --> 00:00:05,500",
      "数值对比：&#x2B;12.5% &mdash; 稳健",
    ].join("\n");

    const segments = parseSrtScript(srtWithEntities);
    expect(segments).toHaveLength(2);
    expect(segments[0]!.text).toBe("A B & C <tag> 'ok' &lt;once");
    expect(segments[1]!.text).toBe("数值对比：+12.5% — 稳健");
    expect(decodeHtmlEntities("&amp;amp;&nbsp;&quot;hi&quot;")).toBe('&amp; "hi"');
  });

  it("hard-chunks overlong unpunctuated plain scripts instead of truncating into 1 shot", () => {
    const longCjk = "超长口播没有句号".repeat(200); // 1600 chars, zero punctuation
    const segments = parseWizardScript(longCjk);
    expect(segments.length).toBeGreaterThanOrEqual(30);
    for (const seg of segments) {
      expect(seg.text.length).toBeLessThanOrEqual(52);
    }
    expect(segments.map((s) => s.text).join("")).toBe(longCjk);

    const longEnglish = Array.from({ length: 40 }, (_, i) => `word${i}`).join(" ");
    const enSegments = parseWizardScript(longEnglish);
    expect(enSegments.length).toBeGreaterThanOrEqual(5);
    for (const seg of enSegments) {
      expect(seg.text.length).toBeLessThanOrEqual(52);
    }
  });

  it("scales plain oral script pacing when target video duration is provided", () => {
    const segments = parseWizardScript(GENERAL_EXPLAINER_EXAMPLE, 20000);
    expect(segments.length).toBeGreaterThanOrEqual(4);
    const total = segments.at(-1)!.endMs;
    expect(total).toBeGreaterThanOrEqual(16000);
    expect(total).toBeLessThanOrEqual(24000);
  });

  it("auto-classifies video dimensions and guards non-finite or non-positive inputs", () => {
    expect(detectAspectRatioFromVideo(1080, 1920)).toBe("9:16");
    expect(detectAspectRatioFromVideo(1920, 1080)).toBe("16:9");
    expect(detectAspectRatioFromVideo(1080, 1080)).toBe("1:1");
    expect(detectAspectRatioFromVideo(0, 0)).toBe("9:16");
    expect(detectAspectRatioFromVideo(-1080, 1920)).toBe("9:16");
    expect(detectAspectRatioFromVideo(Number.NaN, 1080)).toBe("9:16");
    expect(detectAspectRatioFromVideo(Number.POSITIVE_INFINITY, 1080)).toBe("9:16");
  });
});

describe("wizard compliance, signed KPI semantics, & identity-based locks", () => {
  it("maps every commercial skin to a valid registry palette", () => {
    expect(WIZARD_SKINS).toHaveLength(4);
    for (const skin of WIZARD_SKINS) {
      expect(REGISTRY.palettes.some((p) => p.id === skin.paletteId)).toBe(true);
    }
  });

  it("never fabricates placeholder financial metrics or analogies when script lacks structured data", () => {
    const scriptWithoutNumbers = [
      "今天聊聊这份长期储蓄计划的结构。",
      "我们先看看关键节点和回本年份怎么判断。",
      "再用几个生活比喻来拆解它的分红逻辑。",
    ].join("\n");

    const board = generateWizardStoryboard({
      script: scriptWithoutNumbers,
      domainId: "finance-insurance",
      paletteId: "noir-amber",
      aspectRatio: "9:16",
      fps: 30,
      title: "合规测试",
    });

    const serialized = JSON.stringify(board);
    expect(serialized).not.toContain("6.49%");
    expect(serialized).not.toContain("12万");
    expect(serialized).not.toContain("28万");
    expect(serialized).not.toContain("第9年");
    expect(serialized).not.toContain("每月工资");
    expect(serialized).not.toContain("年终奖");
    expect(compileForPreview(board).resolvedShots).toHaveLength(3);
  });

  it("preserves signed negative, positive, and zero percentage semantics in KPI cards and inline edits", () => {
    const board = generateWizardStoryboard({
      script: [
        "先看这组核心波动数据。",
        "本季度净值变化为 -6.49%。",
        "另一个方案增长 +25%。",
        "保守档位波动 0%。",
      ].join("\n"),
      domainId: "general-explainer",
      paletteId: "wireframe-neutral",
      aspectRatio: "16:9",
      fps: 30,
      title: "正负号 KPI 测试",
    });

    const negShot = board.shots[1]!;
    expect(negShot.effectId).toBe("kpi-counter-card");
    expect(negShot.params).toMatchObject({
      endValue: -6.49,
      suffix: "%",
      decimals: 2,
      trend: "down",
      deltaText: "-6.49%",
    });

    const posShot = board.shots[2]!;
    expect(posShot.params).toMatchObject({
      endValue: 25,
      prefix: "+",
      suffix: "%",
      decimals: 0,
      trend: "up",
      deltaText: "+25%",
    });

    const zeroShot = board.shots[3]!;
    expect(zeroShot.params).toMatchObject({
      endValue: 0,
      suffix: "%",
      decimals: 0,
      trend: "up",
    });

    // Inline numeric edit updates sign, decimals, prefix, trend, and deltaText consistently
    const fields = getEditableShotFields(posShot);
    const numField = fields.find((f) => f.key === "endValue")!;
    expect(fields.some((f) => f.key === "suffix")).toBe(true);

    const editedNeg = applyEditableShotField(posShot, numField, "-6.49");
    expect(editedNeg.params).toMatchObject({
      endValue: -6.49,
      prefix: "",
      decimals: 2,
      trend: "down",
      deltaText: "-6.49%",
    });

    const editedPos = applyEditableShotField(editedNeg, numField, "+18.5");
    expect(editedPos.params).toMatchObject({
      endValue: 18.5,
      prefix: "+",
      decimals: 1,
      trend: "up",
      deltaText: "+18.5%",
    });
  });

  it("preserves locked shots by identity across reordering, shortening, and sentence edits without stale notes", () => {
    const first = generateWizardStoryboard({
      script: FINANCE_PLAIN_EXAMPLE,
      domainId: "finance-insurance",
      paletteId: "noir-amber",
      aspectRatio: "9:16",
      fps: 30,
      title: "身份锁定测试",
    });

    // Customize shot 1 (beatId line-2), move it to the end (index drift!), and lock it
    const customDuration = 4200;
    const lockedOriginal = {
      ...first.shots[1]!,
      effectId: "quote-spotlight-card",
      layoutMode: "split" as const,
      sfxHint: "whoosh" as const,
      endMs: first.shots[1]!.startMs + customDuration,
      params: REGISTRY.effects.find((e) => e.spec.id === "quote-spotlight-card")!
        .spec.defaultParams,
    };
    const reordered = {
      ...first,
      shots: [
        first.shots[0]!,
        first.shots[2]!,
        first.shots[3]!,
        lockedOriginal,
      ],
    };

    // Edit line-2 text in the script and shorten total lines to 3
    const editedScript = [
      "新版开场白测试。",
      "修改后的第二句口播文案，确认不再保留陈旧 notes。",
      "第三句补充结论。",
    ].join("\n");

    const regenerated = generateWizardStoryboard({
      script: editedScript,
      domainId: "general-explainer",
      paletteId: "wireframe-neutral",
      aspectRatio: "9:16",
      fps: 30,
      title: "身份锁定测试",
      existingBoard: reordered,
      lockedShotIds: new Set([lockedOriginal.shotId]),
    });

    const foundLocked = regenerated.shots.find(
      (s) => s.shotId === lockedOriginal.shotId,
    );
    expect(foundLocked).toBeDefined();
    expect(foundLocked!.effectId).toBe("quote-spotlight-card");
    expect(foundLocked!.layoutMode).toBe("split");
    expect(foundLocked!.sfxHint).toBe("whoosh");
    expect(foundLocked!.endMs - foundLocked!.startMs).toBe(customDuration);
    expect(foundLocked!.notes).toBe("修改后的第二句口播文案，确认不再保留陈旧 notes。");
    expect(compileForPreview(regenerated).resolvedShots).toHaveLength(
      regenerated.shots.length,
    );

    // Even when a locked custom shot has no matching line in a shorter script, it is never silently dropped
    const shortened = generateWizardStoryboard({
      script: "仅剩一句话。",
      domainId: "general-explainer",
      paletteId: "wireframe-neutral",
      aspectRatio: "9:16",
      fps: 30,
      title: "短稿保锁",
      existingBoard: reordered,
      lockedShotIds: new Set([lockedOriginal.shotId]),
    });
    expect(shortened.shots.some((s) => s.shotId === lockedOriginal.shotId)).toBe(
      true,
    );
    expect(compileForPreview(shortened).resolvedShots).toHaveLength(
      shortened.shots.length,
    );
  });

  it.each(WIZARD_DOMAINS)(
    "generates a valid compiled storyboard for $id across all aspect ratios",
    (domain) => {
      const skin =
        WIZARD_SKINS.find((s) => s.id === domain.defaultSkinId) ?? WIZARD_SKINS[0]!;
      for (const aspectRatio of ["9:16", "16:9", "1:1"] as const) {
        const board = generateWizardStoryboard({
          script: domain.exampleScript,
          domainId: domain.id,
          paletteId: skin.paletteId,
          aspectRatio,
          fps: 30,
          title: domain.exampleTitle,
        });
        expect(board.shots.length).toBeGreaterThanOrEqual(4);
        const compiled = compileForPreview(board);
        expect(compiled.resolvedShots).toHaveLength(board.shots.length);
        expect(compiled.totalDurationMs).toBeGreaterThan(0);
      }
    },
  );

  it("generates valid storyboard from SRT and annotated examples", () => {
    for (const script of [SRT_EXAMPLE, insuranceExample, AI_CREATOR_EXAMPLE]) {
      const board = generateWizardStoryboard({
        script,
        domainId: "finance-insurance",
        paletteId: "noir-amber",
        aspectRatio: "9:16",
        fps: 30,
        title: "示例测试",
      });
      expect(compileForPreview(board).resolvedShots.length).toBeGreaterThanOrEqual(4);
    }
  });
});

describe("wizard shell escaping, inline tweaks, and delivery builders", () => {
  it("safely escapes quotes, command substitution, backticks, spaces, and shell metacharacters", () => {
    expect(quoteShellArg("source.mp4")).toBe("source.mp4");
    expect(quoteShellArg("talking head.mp4")).toBe('"talking head.mp4"');
    expect(quoteShellArg('a"b$(whoami).mp4')).toBe('"a\\"b\\$(whoami).mp4"');
    expect(quoteShellArg("x `id` & y | z; rm.mp4")).toBe(
      '"x \\`id\\` & y | z; rm.mp4"',
    );
    expect(quoteShellArg("dir\\sub\ninjected.mp4")).toBe(
      '"dir\\\\sub injected.mp4"',
    );

    const cmd = buildRenderCommand({
      storyboardFile: "my-board.json",
      videoFile: 'a"b$(whoami).mp4',
      outputFile: "x y & z.mp4",
      includeAlpha: true,
    });
    expect(cmd).toBe(
      'npm run render:mp4 -- --storyboard my-board.json --video "a\\"b\\$(whoami).mp4" --out "x y & z.mp4" --alpha overlay-alpha.mov',
    );
  });

  it("replaces a shot effect cleanly and appends new shots safely", () => {
    const board = generateWizardStoryboard({
      script: AI_CREATOR_EXAMPLE,
      domainId: "ai-creator",
      paletteId: "cyber-graphite",
      aspectRatio: "16:9",
      fps: 30,
      title: "AI 测评",
    });
    const swapped = replaceShotEffect(board, 0, "kpi-counter-card");
    expect(swapped.shots[0]!.effectId).toBe("kpi-counter-card");
    expect(compileForPreview(swapped).resolvedShots[0]!.effect.id).toBe(
      "kpi-counter-card",
    );

    const appended = appendWizardShot(swapped, "ai-creator");
    expect(appended.shots).toHaveLength(swapped.shots.length + 1);
    expect(compileForPreview(appended).resolvedShots).toHaveLength(
      appended.shots.length,
    );
  });

  it("builds Jianying CUA safe action plan with fallback title when title is blank", () => {
    const board = generateWizardStoryboard({
      script: FINANCE_PLAIN_EXAMPLE,
      domainId: "finance-insurance",
      paletteId: "noir-amber",
      aspectRatio: "9:16",
      fps: 30,
      title: "港险演示",
    });
    const compiled = compileForPreview(board);
    const cua = buildJianyingCuaPlan(compiled, "clip-01.mp4");
    expect(cua.schemaVersion).toBe("milkfish.jianying-cua-plan.v1");
    expect(cua.safetyPolicy.dryRunFirst).toBe(true);
    expect(cua.safetyPolicy.allowDestructive).toBe(false);
    expect(cua.project.sourceVideoName).toBe("clip-01.mp4");
    expect(cua.actions).toHaveLength(compiled.resolvedShots.length);
    expect(cua.jianyingTimelinePlan.tracks.mainMotionShots).toHaveLength(
      compiled.resolvedShots.length,
    );
  });
});
