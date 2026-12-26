import { describe, expect, it } from "vitest";
import { parseSubtitles } from "@milkfish/director";
import { productionBoard } from "./art";
import {
  distillOverlayShot,
  FONT_DISPLAY,
  FONT_NUM,
  FONT_SERIF,
  sanitizePlanRows,
  segmentCaptionLines,
  tokenizeCaption,
} from "./distill";
import {
  curveDrawProgress,
  DEFAULT_PRE_ROLL_MS,
  highlighterSweep,
  MIN_EXIT_MS,
  motion,
  odometerDigits,
  punchIntervals,
  springProgress,
  stampDropState,
} from "./motion";
import { presetForeground, presetLayout } from "./preset";
import { composition, selectActiveShots } from "./render";

const baseSettings = { title: "V4标杆测试", aspectRatio: "9:16" as const, fps: 30, paletteId: "editorial-cream" };

describe("V4 physics motion engine (spring, pre-roll, slow fade >=600ms, highlighter, odometer, curve)", () => {
  it("produces realistic spring overshoot and settles cleanly to 1.0", () => {
    expect(springProgress(0)).toBe(0);
    const samples = Array.from({ length: 40 }, (_, i) => springProgress((i + 1) * 20, 280, 18));
    expect(Math.max(...samples)).toBeGreaterThan(1.02);
    expect(springProgress(950, 280, 18)).toBeCloseTo(1, 2);
  });

  it("enforces >=600ms graceful slow fade-out with downward sink and -90ms pre-roll", () => {
    const shot = { startMs: 2000, endMs: 5600 };
    const pre = motion(shot, 1940);
    expect(pre.preRollMs).toBe(DEFAULT_PRE_ROLL_MS);
    expect(pre.visualStartMs).toBe(1910);
    expect(pre.exitMs).toBeGreaterThanOrEqual(MIN_EXIT_MS);
    expect(pre.exitMs).toBeLessThanOrEqual(750);
    expect(pre.opacity).toBeGreaterThan(0);

    const hold = motion(shot, 3600);
    expect(hold.opacity).toBeCloseTo(1, 2);
    expect(hold.sinkY).toBe(0);

    // 300ms before end is mid-fade (definitely NOT instant 180ms power-cut!)
    const midExit = motion(shot, 5300);
    expect(midExit.opacity).toBeGreaterThan(0.08);
    expect(midExit.opacity).toBeLessThan(0.85);
    expect(midExit.sinkY).toBeGreaterThan(2);
    expect(motion(shot, 5600).opacity).toBe(0);
  });

  it("drives Vox highlighter sweep (360ms easeOutQuart) and stamp drop with deterministic micro-shake", () => {
    expect(highlighterSweep(100, 140, 360)).toBe(0);
    const mid = highlighterSweep(240, 140, 360);
    expect(mid).toBeGreaterThan(0.5);
    expect(mid).toBeLessThan(0.95);
    expect(highlighterSweep(500, 140, 360)).toBe(1);

    expect(stampDropState(200, 380, 240).opacity).toBe(0);
    const slam = stampDropState(430, 380, 240);
    expect(slam.scale).toBeGreaterThan(1.2);
    const shakeFrame = stampDropState(520, 380, 240);
    expect(Math.abs(shakeFrame.shakeX) + Math.abs(shakeFrame.shakeY)).toBeGreaterThan(0);
    const settled = stampDropState(900, 380, 240);
    expect(settled.scale).toBe(1);
    expect(settled.shakeX).toBe(0);
    expect(settled.shakeY).toBe(0);
  });

  it("rolls KPI odometer digits with exponential deceleration while locking decimal punctuation", () => {
    const start = odometerDigits("6.5", 0, 620);
    expect(start.map(s => s.isDigit)).toEqual([true, false, true]);
    expect(start[1]!.char).toBe(".");
    expect(start[1]!.scrollPos).toBe(0);

    const mid = odometerDigits("6.5", 200, 620);
    const late = odometerDigits("6.5", 500, 620);
    const end = odometerDigits("6.5", 620, 620);
    // Exponential deceleration: more travel in first 200ms than last 120ms.
    expect(mid[0]!.scrollPos).toBeGreaterThan(end[0]!.scrollPos * 0.7);
    expect(end[0]!.scrollPos - late[0]!.scrollPos).toBeLessThan(end[0]!.scrollPos * 0.1);
    expect(Math.round(end[0]!.scrollPos) % 10).toBe(6);
    expect(Math.round(end[2]!.scrollPos) % 10).toBe(5);
  });

  it("animates payback curve stroke-dashoffset from 1000 to 0 with synced area clip", () => {
    expect(curveDrawProgress(100, 220, 1100)).toEqual({ progress: 0, dashOffset: 1000, areaRatio: 0 });
    const mid = curveDrawProgress(620, 220, 1100);
    expect(mid.dashOffset).toBeLessThan(400);
    expect(mid.areaRatio).toBeCloseTo(mid.progress, 3);
    expect(curveDrawProgress(1400, 220, 1100)).toEqual({ progress: 1, dashOffset: 0, areaRatio: 1 });
  });
});

describe("V4 semantic captions, anti-parrot distillation & zero-empty-row hygiene", () => {
  it("breaks captions semantically with zero orphan characters and highlights financial terms", () => {
    const lines1 = segmentCaptionLines("永明的星河尊享2，在我看来是现在6.5%时代非常强的一款产品。", 13);
    for (const l of lines1) {
      expect(Array.from(l).length).toBeGreaterThanOrEqual(4);
      expect(l).not.toMatch(/现$|6\.$/);
    }
    expect(lines1.some(l => l.includes("6.5%"))).toBe(true);

    const linesPension = segmentCaptionLines("那这样，香港储蓄险可以像是养老金一样源源不断地给我们现金流。", 13);
    expect(linesPension.some(l => l.includes("养老金一样"))).toBe(true);
    expect(linesPension.every(l => !l.endsWith("一"))).toBe(true);
    // Strict sequential order preservation: no reordered or dropped characters!
    expect(linesPension.join("").replace(/[，。]/g, "")).toBe("那这样香港储蓄险可以像是养老金一样源源不断地给我们现金流");

    const lines2 = segmentCaptionLines("那我也总结了几种提取的方式，有感兴趣的可以保存一下。", 13);
    expect(lines2.every(l => Array.from(l).length >= 4 && !/有$/.test(l))).toBe(true);

    const linesPrep = segmentCaptionLines("那市场上现在很多产品对于225提领啊，都是望而却步，", 13);
    expect(linesPrep.every(l => !/(?:对于|关于)$/.test(l))).toBe(true);
    expect(linesPrep.some(l => l.includes("对于225提领"))).toBe(true);

    const tokens = tokenizeCaption("剩余现金价值41万美元，避免断单风险");
    expect(tokens.some(t => t.text === "41万美元" && t.tier === "gold" && t.isNumeric)).toBe(true);
    expect(tokens.some(t => t.text === "断单风险" && t.tier === "alert")).toBe(true);
    expect(tokens.map(t => t.text).join("")).toBe("剩余现金价值41万美元，避免断单风险");
  });

  it("strips all-placeholder rows and empty trailing columns from PlanTable", () => {
    const sanitized = sanitizePlanRows(
      [
        ["225·两年交", "第二年起", "总保费5%", "—"],
        ["555·五年交", "第五年起", "总保费5%", "—"],
        ["567", "—", "—", "—"],
        ["236", "—", "—", "—"],
      ],
      1,
    );
    expect(sanitized.validRows).toEqual([
      ["225·两年交", "第二年起", "总保费5%"],
      ["555·五年交", "第五年起", "总保费5%"],
    ]);
    expect(sanitized.skippedCodes).toEqual(["567", "236"]);
    expect(sanitized.headers).toEqual(["方案", "开始提领", "每年提取"]);
    expect(sanitized.validRows.flat().join("")).not.toContain("—");
  });

  it("distills overlays into flagship motifs, suppresses transition fillers, and pairs contrast pivots", () => {
    const srt = [
      "1\n00:00:00,160 --> 00:00:04,160\n永明的星河尊享2，在我看来是现在6.5%时代非常强的一款产品。",
      "2\n00:00:11,990 --> 00:00:15,060\n那在我看来，这个产品它有三个非常大的优势。",
      "3\n00:00:17,790 --> 00:00:21,580\n那市场上现在很多产品对于225提领啊，都是望而却步，",
      "4\n00:00:23,840 --> 00:00:26,530\n但是星河尊享2啊，却能非常轻松地实现。",
      "5\n00:00:42,170 --> 00:00:46,480\n那这样，香港储蓄险可以像是养老金一样源源不断地给我们现金流。",
    ].join("\n\n");
    const transcript = parseSubtitles(srt);
    const timeline = productionBoard({
      ...baseSettings,
      shots: [
        {
          shotId: "s-hook", effectId: "hook-title-card", startMs: 160, endMs: 4160, layoutMode: "overlay",
          params: { headline: "永明的星河尊享2，在我看来是现在6.5%时代非常强的一款产品。", kicker: "开场", subheadline: "", align: "center", showGuides: false },
        },
        {
          shotId: "s-filler", effectId: "quote-spotlight-card", startMs: 11990, endMs: 15060, layoutMode: "overlay",
          params: { quote: "那在我看来，这个产品它有三个非常大的优势。", author: "讲述者", sourceLabel: "核心观点", accentBar: true },
        },
        {
          shotId: "s-contrast", effectId: "keyword-callout", startMs: 23840, endMs: 26530, layoutMode: "overlay",
          params: { leadText: "注意", keyword: "但是星河尊享2啊，却能非常轻松地实现。", annotation: "原文", badgeText: "注意", markerSkew: -8 },
        },
        {
          shotId: "s-paper", effectId: "keyword-callout", startMs: 42170, endMs: 46480, layoutMode: "overlay",
          params: { leadText: "要点", keyword: "那这样，香港储蓄险可以像是养老金一样源源不断地给我们现金流。", annotation: "原文", badgeText: "要点", markerSkew: -8 },
        },
      ],
    });

    expect(distillOverlayShot(timeline.resolvedShots[0]!, transcript)).toMatchObject({
      kind: "kpi-stamp",
      numberStr: "6.5",
    });
    expect(distillOverlayShot(timeline.resolvedShots[1]!, transcript)).toEqual({ kind: "skip" });
    expect(distillOverlayShot(timeline.resolvedShots[2]!, transcript)).toMatchObject({
      kind: "contrast",
      rightTag: "星河尊享2",
      rightHeadline: "轻松实现",
    });
    expect(distillOverlayShot(timeline.resolvedShots[3]!, transcript)).toMatchObject({
      kind: "paper-quote",
      highlightWord: "养老金",
    });
  });

  it("renders warm paper grain, 3-tier fonts, circular PiP, zero Hills, and FFmpeg punch-in", () => {
    const transcript = parseSubtitles("1\n00:00:00,000 --> 00:00:12,000\n16年末的时候，剩余现金价值41万美元，首次实现现价回本。");
    const timeline = productionBoard({
      ...baseSettings,
      shots: [
        {
          shotId: "s-hook", effectId: "hook-title-card", startMs: 200, endMs: 3600, layoutMode: "overlay",
          params: { headline: "永明的星河尊享2，6.5%时代强产品", kicker: "开场", subheadline: "", align: "center", showGuides: false },
        },
        {
          shotId: "s-table", effectId: "withdrawal-summary-table", startMs: 4000, endMs: 7500, layoutMode: "pip-br",
          params: {
            heading: "提领方案汇总",
            plans: ["225·两年交=第二年起=总保费5%=—", "555·五年交=第五年起=总保费5%=—", "567=—=—=—", "236=—=—=—"],
            highlight: 1,
          },
        },
        {
          shotId: "s-payback", effectId: "payback-milestones", startMs: 8000, endMs: 11800, layoutMode: "pip-br",
          params: { heading: "现价回本节点", metrics: ["保单年度=16年末", "现价回本=41万美元"] },
        },
      ],
    });
    const fg = presetForeground("finance-porcelain-v2", transcript);
    expect(presetLayout("host-evidence-dock")).toBe("overlay");
    expect(presetLayout("analogy-columns")).toBe("overlay");

    const hookSvg = fg.draw(timeline.resolvedShots[0], 1200);
    expect(hookSvg).toContain("Bahnschrift Condensed");
    expect(hookSvg).toContain("#FFE047");
    expect(hookSvg).toContain("mf-ink-rough");
    expect(hookSvg).not.toContain("Microsoft YaHei");
    expect(hookSvg).not.toContain("#DCE8FA");

    const tableSvg = fg.draw(timeline.resolvedShots[1], 5500);
    expect(tableSvg).toContain("feTurbulence");
    expect(tableSvg).toContain("#F5F0E6");
    expect(tableSvg).toContain('<circle cx="810" cy="1200" r="92"');
    expect(tableSvg).toContain("567 · 236");
    expect(tableSvg).not.toContain(">—<");

    const paybackSvg = fg.draw(timeline.resolvedShots[2], 9600);
    expect(paybackSvg).toContain('pathLength="1000"');
    expect(paybackSvg).toContain("stroke-dashoffset=");
    expect(paybackSvg).toContain("16");
    expect(paybackSvg).toContain("41");

    const punches = punchIntervals(timeline.resolvedShots, s => s.layoutMode === "overlay");
    expect(punches).toHaveLength(1);
    const graph = composition(timeline.resolvedShots, true, fg.windows, undefined, {
      cameraInterval: fg.cameraInterval,
      pipCrop: fg.pipCrop,
      punchIntervals: punches,
    }).join(" ");
    expect(graph).toContain("zoompan=z=");
    expect(graph).toContain("crop=860:860:110:200,scale=184:184");

    // Sanity check font constants match exact Windows commercial stack
    expect(FONT_DISPLAY).toContain("Source Han Sans SC Heavy");
    expect(FONT_NUM).toContain("Bahnschrift Condensed");
    expect(FONT_SERIF).toContain("Source Han Serif CN Heavy");
  });

  it("prevents financial distortion: preserves ranges, Unicode minus, and never fabricates 225 or default product names", () => {
    const emptyTranscript = { source: "", sentences: [], words: [], durationMs: 0, origin: "subtitle" as const };
    const makeHook = (headline: string) =>
      productionBoard({
        ...baseSettings,
        shots: [{
          shotId: "s-qa",
          effectId: "hook-title-card",
          startMs: 0,
          endMs: 3000,
          layoutMode: "overlay",
          params: { headline, kicker: "开场", subheadline: "", align: "center", showGuides: false },
        }],
      }).resolvedShots[0]!;

    // 1. Range "收益3-5%" must NOT become "-5%"
    const rangeRes = distillOverlayShot(makeHook("收益3-5%"), emptyTranscript);
    expect(rangeRes.kind).toBe("obsidian-highlight");
    if (rangeRes.kind === "obsidian-highlight") {
      expect(rangeRes.headline).toBe("收益3-5%");
      expect(rangeRes.highlightWord).toBe("3-5%");
    }

    // 2. Unicode minus U+2212 "收益−2.5%" must NOT drop the minus sign
    const minusRes = distillOverlayShot(makeHook("收益−2.5%"), emptyTranscript);
    expect(minusRes.kind).toBe("obsidian-highlight");
    if (minusRes.kind === "obsidian-highlight") {
      expect(minusRes.headline).toContain("−2.5%");
      expect(minusRes.highlightWord).toBe("−2.5%");
      expect(minusRes.tone).toBe("coral");
    }

    // 2b. Long (>16 char) headlines must NEVER bisect numeric ranges, signs, or units in the final rendered SVG
    const fg = presetForeground("finance-porcelain-v2", emptyTranscript);
    const longRangeShot = makeHook("根据本次测算今年预计年化收益为3-5%");
    const longRangeDistilled = distillOverlayShot(longRangeShot, emptyTranscript);
    expect(longRangeDistilled.kind).toBe("obsidian-highlight");
    if (longRangeDistilled.kind === "obsidian-highlight") {
      expect(longRangeDistilled.headline).toContain("3-5%");
      expect(longRangeDistilled.highlightWord).toBe("3-5%");
    }
    const longRangeSvg = fg.draw(longRangeShot, 1500);
    expect(longRangeSvg.replace(/<[^>]+>/g, "")).toContain("3-5%");
    expect(longRangeSvg).toContain(">3-5%<");

    const longMinusShot = makeHook("根据本次测算今年预计年化收益为−2.5%");
    const longMinusDistilled = distillOverlayShot(longMinusShot, emptyTranscript);
    expect(longMinusDistilled.kind).toBe("obsidian-highlight");
    if (longMinusDistilled.kind === "obsidian-highlight") {
      expect(longMinusDistilled.headline).toContain("−2.5%");
      expect(longMinusDistilled.highlightWord).toBe("−2.5%");
    }
    const longMinusSvg = fg.draw(longMinusShot, 1500);
    expect(longMinusSvg.replace(/<[^>]+>/g, "")).toContain("−2.5%");
    expect(longMinusSvg).toContain(">−2.5%<");

    // 3. "很多产品望而却步" must NEVER fabricate "225提领"
    const painRes = distillOverlayShot(makeHook("很多产品望而却步"), emptyTranscript);
    expect(painRes.kind).toBe("obsidian-highlight");
    if (painRes.kind === "obsidian-highlight") {
      expect(painRes.headline).toBe("很多产品望而却步");
      expect(painRes.headline).not.toContain("225");
    }

    // 4. Generic contrast pivot without product name must NEVER fabricate "星河尊享2" or "高比例提领"
    const genericTranscript = parseSubtitles(
      "1\n00:00:00,000 --> 00:00:03,000\n市场很多产品都望而却步。\n\n2\n00:00:03,500 --> 00:00:06,500\n但是这款方案却能轻松实现。",
    );
    const pivotShot = productionBoard({
      ...baseSettings,
      shots: [{
        shotId: "s-pivot",
        effectId: "keyword-callout",
        startMs: 3500,
        endMs: 6500,
        layoutMode: "overlay",
        params: { leadText: "对比", keyword: "但是这款方案却能轻松实现。", annotation: "原文", badgeText: "对比", markerSkew: -8 },
      }],
    }).resolvedShots[0]!;
    const contrastRes = distillOverlayShot(pivotShot, genericTranscript);
    expect(contrastRes.kind).toBe("contrast");
    if (contrastRes.kind === "contrast") {
      expect(contrastRes.rightTag).not.toContain("星河尊享2");
      expect(contrastRes.rightSub).not.toContain("225");
      expect(contrastRes.rightSub).not.toContain("高比例提领");
    }
  });

  it("hides empty table and renders footnote only when all PlanTable rows are placeholders", () => {
    const sanitized = sanitizePlanRows(
      [
        ["225", "—", "—", "—"],
        ["555", "—", "—", "—"],
      ],
      1,
    );
    expect(sanitized).toEqual({
      validRows: [],
      skippedCodes: ["225", "555"],
      headers: [],
      highlightIndex: -1,
    });

    const transcript = parseSubtitles("1\n00:00:00,000 --> 00:00:04,000\n测试。");
    const shot = productionBoard({
      ...baseSettings,
      shots: [{
        shotId: "s-empty-table",
        effectId: "withdrawal-summary-table",
        startMs: 0,
        endMs: 4000,
        layoutMode: "pip-br",
        params: { heading: "提领方案汇总", plans: ["225=—=—=—", "555=—=—=—"], highlight: 1 },
      }],
    }).resolvedShots[0]!;
    const svg = presetForeground("finance-porcelain-v2", transcript).draw(shot, 2000);
    expect(svg).toContain("225 · 555");
    expect(svg).toContain("原文提及方案代号");
    // Empty table header must NOT be rendered!
    expect(svg).not.toContain("开始提领");
    expect(svg).not.toContain(">—<");
  });

  it("preserves >=600ms exit floor on 800-1800ms shots and overlaps adjacent pre-roll transitions without truncating fade-out", () => {
    // 800ms shot (1000..1800ms) with default pre-roll and with zero pre-roll both hold >=600ms exit!
    const shortWithPre = motion({ startMs: 1000, endMs: 1800 }, 1400);
    expect(shortWithPre.exitMs).toBeGreaterThanOrEqual(MIN_EXIT_MS);
    const shortNoPre = motion({ startMs: 1000, endMs: 1800, timingProfile: { preRollMs: 0 } }, 1400);
    expect(shortNoPre.exitMs).toBeGreaterThanOrEqual(MIN_EXIT_MS);

    // Explicit ultra-short (<760ms) legacy cut allocates 72% to exit gracefully without NaN
    const micro = motion({ startMs: 0, endMs: 500, timingProfile: { preRollMs: 0 } }, 250);
    expect(micro.exitMs).toBeCloseTo(360, 1);
    expect(micro.enterMs).toBeCloseTo(140, 1);

    // Back-to-back adjacent shots (0..3000ms and 3000..6000ms): at ms=2940, BOTH shots overlap!
    const transcript = parseSubtitles("1\n00:00:00,000 --> 00:00:06,000\n测试连续镜头。");
    const timeline = productionBoard({
      ...baseSettings,
      shots: [
        {
          shotId: "s-prev",
          effectId: "keyword-callout",
          startMs: 0,
          endMs: 3000,
          layoutMode: "overlay",
          params: { leadText: "前镜", keyword: "保证收益", annotation: "原文", badgeText: "前镜", markerSkew: -8 },
        },
        {
          shotId: "s-next",
          effectId: "keyword-callout",
          startMs: 3000,
          endMs: 6000,
          layoutMode: "overlay",
          params: { leadText: "后镜", keyword: "归原红利", annotation: "原文", badgeText: "后镜", markerSkew: -8 },
        },
      ],
    });
    const activeAtOverlap = selectActiveShots(timeline.resolvedShots, 2940, 90);
    expect(activeAtOverlap.map(s => s.shotId)).toEqual(["s-prev", "s-next"]);
    const fg = presetForeground("finance-porcelain-v2", transcript);
    const overlapSvg = fg.drawLayers!(activeAtOverlap, 2940);
    expect(overlapSvg).toContain("保证收益");
    expect(overlapSvg).toContain("归原红利");

    // Defensive validation rejects invalid external pipCrop bounds
    const pipShot = { ...timeline.resolvedShots[0]!, layoutMode: "pip-br" as const };
    expect(() =>
      composition([pipShot], false, fg.windows, undefined, { pipCrop: { x: 800, y: 200, w: 600, h: 600 } }),
    ).toThrow(/Invalid pipCrop bounds/);
  });
});
