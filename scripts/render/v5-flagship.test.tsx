import { expect, it } from "vitest";
import { directStoryboard, parseSubtitles, toStoryboardSpec } from "@milkfish/director";
import { productionBoard } from "./art";
import { distillOverlayShot, estimateTextWidth, extractAnchorWindow, segmentCaptionLines, tokenizeCaption } from "./distill";
import { loupePanOffset, motion, tableFocusProgress, wordBounceScale } from "./motion";
import { deriveFallbackV5Plan, resolveCommercialRender, timedLines, verifyNumbers } from "./v5-contract";
import { presetForeground } from "./preset";

function sample(notes: string, plans?: string[]) {
  const t = parseSubtitles("1\n00:00:00,000 --> 00:00:04,000\n" + notes);
  const board = {
    title: "测试",
    aspectRatio: "9:16" as const,
    fps: 30,
    paletteId: "editorial-cream",
    shots: [
      {
        shotId: "example",
        startMs: 0,
        endMs: 4000,
        notes,
        effectId: plans ? "withdrawal-summary-table" : "keyword-callout",
        layoutMode: plans ? ("pip-br" as const) : ("overlay" as const),
        params: plans
          ? { heading: "提领方案汇总", plans, highlight: 1 }
          : { leadText: "注意", keyword: "很多产品", annotation: "口播", badgeText: "摘录", markerSkew: 0 },
      },
    ],
  };
  const shot = productionBoard(board).resolvedShots[0]!;
  const plan = deriveFallbackV5Plan(board, t);
  const foreground = presetForeground("finance-porcelain-v2", t, plan);
  return { board, plan, t, shot, draw: (ms: number) => foreground.draw(shot, ms), d: plan.shotDirectives.example! };
}

it("reserves a long fade on all five clocks and shortens sticker pre-roll", () => {
  const times = {
    "punch-kpi": 300,
    "steady-data": 320,
    "crisp-sticker": 220,
    "editorial-paper": 340,
    "calm-risk": 320,
  };
  for (const rhythmTier of Object.keys(times) as (keyof typeof times)[]) {
    const d = { rhythmTier, isRiskOrNegative: false };
    const clock = motion({ startMs: 500, endMs: 3500 }, 900, d);
    expect(clock.enterMs).toBe(times[rhythmTier]);
    expect(clock.preRollMs).toBe(rhythmTier === "crisp-sticker" ? 60 : 90);
    expect(motion({ startMs: 0, endMs: 760 }, 700, d).exitMs).toBeGreaterThanOrEqual(600);
    expect(clock.exitMs).toBeGreaterThanOrEqual(600);
  }
});

it("animates chapter fills and switches labels without entering the face band", () => {
  const { draw } = sample("我们的提领能力");
  expect(draw(400)).toContain("translate(64 246)");
  expect(draw(400)).toContain("开篇");
  expect(draw(1600)).toContain("解读");
  expect(draw(3200)).toContain("回顾");
  const rail = (ms: number) => draw(ms).split("translate(64 246)")[1]!.split("开篇")[0];
  expect(rail(550)).not.toEqual(rail(750));
});

it("separates the card, main caption and compliance baselines", () => {
  const svg = sample("我们的提领能力").draw(1400);
  expect(svg).toContain("translate(82 1020)");
  expect(svg).toContain("translate(490 1414)");
  expect(svg).toContain('y="1530" font-size="21"');
  expect(1414 - 38 - (1020 + 282 + 8)).toBeGreaterThanOrEqual(66);
  expect(1530 - 21 - (1414 + 38)).toBeGreaterThanOrEqual(56);
  expect(svg).toContain('data-skin="dark-pill"');
});

it("maps word times to a bounded caption bounce", () => {
  const { t } = sample("每年可以领取总保费的5%");
  const words = timedLines(t.sentences[0]!).flatMap((l) => l.tokens);
  expect(words.at(-1)!.startMs).toBeGreaterThan(words[0]!.startMs);
  expect(wordBounceScale(969, 1000)).toBe(1);
  expect(wordBounceScale(1090, 1000)).toBeGreaterThan(1.12);
  expect(wordBounceScale(1390, 1000)).toBeCloseTo(1.12);
});

it("reserves prefix space before magnification and suppresses celebratory cues for risk", () => {
  const { d, draw, plan } = sample("那市场上现在很多产品对于225提领啊，都是望而却步，");
  expect(d.rhythmTier).toBe("calm-risk");
  expect(d.allowStamp).toBe(false);
  expect(plan.metrics.burstCount).toBe(0);
  expect(plan.cameraBeats).toHaveLength(0);
  const svg = draw(2600);
  expect(svg).toBe(draw(2600));
  for (const seed of [7, 11, 19]) expect(svg).toContain('seed="' + seed + '"');
  expect(svg).toContain("市场观察");
  expect(svg).toContain("scale(1.28)");
  expect(d.evidenceCard?.loupeWord).toBe("望而却步");
  expect(svg).toContain(">望而却步</text>");
  expect(svg).toContain("url(#brush)");
  expect(svg).not.toContain("提领演示");
});

it("rotates adjacent dark surfaces using verbatim excerpt lines", () => {
  const { board, t } = sample("我们来看提领能力");
  board.shots.push({ ...board.shots[0]!, shotId: "second", startMs: 4100, endMs: 6100 });
  const { shotDirectives: d } = deriveFallbackV5Plan(board, t);
  expect(d.example!.materialVariant).toBe("obsidian-glass");
  expect(d.second!.materialVariant).toBe("paper-excerpt");
  for (const line of d.second!.evidenceCard!.excerptLines) expect(t.source).toContain(line);
});

it("focuses only populated rows and uses the light caption skin on data pages", () => {
  const { draw, d } = sample("225两年交，第二年起总保费5%，555五年交，第五年起总保费5%，还有567、236", [
    "225·两年交=第二年起=总保费5%=—",
    "555·五年交=第五年起=总保费5%=—",
    "567=—=—=—",
    "236=—=—=—",
  ]);
  const steps = d.tableFocusSteps!;
  expect(steps).toHaveLength(2);
  expect(tableFocusProgress(400, steps)).toBe(0);
  expect(tableFocusProgress(2800, steps)).toBe(1);
  const svg = draw(2800);
  expect(svg).toContain("scale(1.28)");
  expect(svg).toContain('data-skin="editorial-stroke"');
  expect(svg).toContain("口播另提及");
  expect(svg).not.toContain(">—</text>");
});

it("rejects lost signs, endpoints and unit changes before rendering", () => {
  const source = "这里尤其要注意，实际回报非保证，可能落在−1.25%至3.5%区间，另有41万美元";
  expect(extractAnchorWindow(source, "1.25", 12)).toContain("−1.25%至3.5%");
  verifyNumbers("−1.25%至3.5%", source);
  for (const invalid of ["1.25%至3.5%", "3.5%", "41万港元", "4万美元"]) {
    expect(() => verifyNumbers(invalid, source)).toThrow(/Unverified/);
  }
});

it.each(["预期区间为2.5%至4%", "演示数字不保证为6.5%", "可能亏损−3.1%"])(
  "keeps %s out of the KPI roller",
  (notes) => {
    const { d, draw } = sample(notes);
    expect(d.allowStamp).toBe(false);
    expect(d.rhythmTier).toBe("calm-risk");
    expect(draw(2000)).not.toContain("提领演示");
  },
);

it.each(["无保证", "零保证", "没有保证", "非保证", "并不保证", "并非保证", "未保证", "无保底", "不保底", "不能保证", "无法保证"])(
  "preserves %s from the source through the lens, captions and distillation", (prefix) => {
    for (const noun of ["收益", "回报"]) {
      const phrase = prefix + noun;
      const notes = "这是一段很长很长的金融合规说明文案告诉大家这部分" + phrase + "6.5%";
      const { shot, plan, t, d, draw } = sample(notes);
      expect(extractAnchorWindow(notes, "6.5%", 12)).toContain(phrase);
      expect(segmentCaptionLines(notes, 9).some(line => line.includes(phrase))).toBe(true);
      const tokens = tokenizeCaption(notes);
      expect(tokens.some(w => w.text === phrase && w.tier === "alert")).toBe(true);
      expect(tokens.some(w => w.tier === "gold" && w.text.includes(noun))).toBe(false);
      expect(distillOverlayShot(shot, t)).toMatchObject({ kind: "paper-quote", highlightWord: phrase });
      expect(d).toMatchObject({ rhythmTier: "calm-risk", allowStamp: false });
      expect(plan.metrics.burstCount).toBe(0);
      expect(plan.cameraBeats).toHaveLength(0);
      Object.assign(d, { allowStamp: true, isRiskOrNegative: false, motifKind: "kpi-stamp", evidenceCard: undefined });
      expect(draw(1900)).not.toContain("wheel-example");
    }
  },
);

it.each(["－6.49%", "－６．４９％", "３－５％", "－３％至＋５％", "3%～5％", "９９％", "１，２００万元"])(
  "never slices or fabricates %s", token => {
    const notes = "产品今年录得金融演示数据参考值为" + token + "仅供参考";
    for (const n of [14, 15, 16]) {
      expect(segmentCaptionLines(notes, n).some(l => l.includes(token))).toBe(true);
      expect(extractAnchorWindow(notes, undefined, n)).toContain(token);
    }
    expect(() => verifyNumbers(token, "无数字")).toThrow(/Unverified/);
    verifyNumbers(token.normalize("NFKC"), notes);
    if (/－|～/.test(token)) {
      const { shot, d, t } = sample(notes);
      expect(d).toMatchObject({ allowStamp: false, rhythmTier: "calm-risk" });
      expect(distillOverlayShot(shot, t)).toMatchObject({ kind: "obsidian-highlight", highlightWord: token });
      expect(tokenizeCaption(token)).toMatchObject([{ text: token, tier: "alert" }]);
    }
  },
);

it("rejects sign removal, range endpoints and false ASCII range prefixes", () => {
  for (const [display, source] of [["６．４９％", "－6.49%"], ["－6.49%", "6.49%"], ["5%", "３－５％"]] as const)
    expect(() => verifyNumbers(display, source)).toThrow(/Unverified/);
  for (const token of ["A5-B3%", "X1至2年"]) {
    const { shot, t } = sample("今年" + token + "收益演示");
    shot.mergedParams.keyword = shot.notes;
    expect(distillOverlayShot(shot, t)).not.toMatchObject({ highlightWord: token });
  }
});

it("draws a finite rail at a zero-duration boundary and skips an absent directive", () => {
  const { plan, draw } = sample("我们的提领能力");
  plan.chapters[0]!.endMs = 0;
  delete plan.shotDirectives.example;
  const svg = draw(0);
  expect(svg).toContain("开篇");
  expect(svg).not.toMatch(/NaN|Infinity/);
  expect(draw(1000)).toContain('data-skin="dark-pill"');
});

it("clamps stale focus indices and limits the lens to four pixels of travel", () => {
  const { d, draw } = sample("225两年交，第二年起总保费5%，还有567", ["225·两年交=第二年起=总保费5%=—", "567=—=—=—"]);
  d.tableFocusSteps = [{ rowIndex: 9, atMs: 0, colIndex: 2 }];
  expect(tableFocusProgress(1400, d.tableFocusSteps, 1)).toBe(0);
  expect(draw(1400)).toContain("translate(0 82)");
  expect(draw(1400)).toContain("scale(1.28)");
  expect(loupePanOffset(1500)).toBe(4);
});

it("fits long browser titles and a full-line lens within the card", () => {
  const { d, draw } = sample("望而却步");
  const word = "证".repeat(16), title = "窗".repeat(60);
  d.evidenceCard = { windowTitle: title, excerptLines: [word], loupeWord: word, sourceTag: "原稿" };
  d.highlightAnchors = [{ word, startMs: 0, durationMs: 360, tone: "coral" }];
  const svg = draw(2000);
  const titleSize = Number(svg.match(/y="30" font-size="([\d.]+)" text-anchor="middle"/)?.[1]);
  expect(estimateTextWidth(title, titleSize)).toBeLessThanOrEqual(581);
  const width = Number(svg.match(/text-anchor="middle" textLength="([\d.]+)" lengthAdjust="spacingAndGlyphs">证/)?.[1]);
  expect(48 + 44 + width * 1.28).toBeLessThan(800);
  expect(estimateTextWidth("\u200B\u200C\u200D\uFEFF", 44)).toBe(0);
});

it("keeps four milestone labels above the summary and the long heading clear of the PiP", () => {
  const { d, shot, draw } = sample("现价回本");
  d.motifKind = "growth-milestones";
  d.pipAnchor = "pip-tr";
  const heading = "现价回本节点".repeat(4);
  shot.mergedParams = { heading, metrics: ["年度=一年末", "年度=二年末", "年度=三年末", "年度=四年末"] };
  const svg = draw(2500);
  const titleSize = Number(svg.match(/y="396" font-size="([\d.]+)"/)?.[1]);
  expect(estimateTextWidth(heading, titleSize) + 80).toBeLessThan(705);
  expect(svg).toContain("translate(810 400)");
  expect(svg.match(/y="66" text-anchor="middle"/g)).toHaveLength(4);
  expect(982 - 30 / 4 - 232 / 16 + 28 + 54).toBeLessThan(1060);
});

it("keeps captions contiguous and compacts the spoken conclusion", () => {
  const { t } = sample("对于225提领啊，都是望而却步");
  const lines = timedLines(t.sentences[0]!);
  expect(lines.map(l => l.text).join("")).not.toContain("提领啊");
  const speech = sample("那在我看来，这个产品它有三个非常大的优势。");
  const plan = deriveFallbackV5Plan({ ...speech.board, shots: [] }, speech.t, 24000);
  expect(plan.captionAnnotations[0]!.burstWord?.text).toBe("三个优势");
  expect(plan.defaultComplianceText).toContain("非保证");
  expect(motion({ startMs: 0, endMs: 660 }, 350).exitMs).toBe(600);
});

it("keeps only the nearest qualifier and normalizes positive KPI labels", () => {
  const source = "不要轻信过往分红演示说明此部分零保证收益6.5%";
  expect(extractAnchorWindow(source, "6.5%", 10)).toBe("零保证收益6.5%");
  const { shot, t } = sample("占比９９％");
  shot.mergedParams.keyword = shot.notes;
  expect(distillOverlayShot(shot, t)).toMatchObject({ kind: "kpi-stamp", numberStr: "99", label: "占比" });
});

it("uses the spoken pain point for the lens and verified structured data for dark cards", () => {
  const pain = sample("很多产品对于225提领啊，都是望而却步");
  expect(pain.d.evidenceCard?.loupeWord).toBe("望而却步");
  const metrics = sample("像我说的225提领，就是两年交，从第二年开始");
  metrics.shot.effect = { ...metrics.shot.effect, id: "insurance-metrics" };
  metrics.shot.mergedParams = { heading: "提领安排", metrics: ["提领方案=225", "缴费期=两年交", "起领时间=第二年"] };
  expect(metrics.draw(2000)).toContain("提领安排");
  expect(metrics.draw(2000)).toContain("起领时间");
  metrics.shot.mergedParams.metrics = ["提领方案=９９％"];
  expect(() => metrics.draw(2000)).toThrow(/Unverified/);
  const keyword = sample("而555提领啊，就是五年交，第五年起年领总保费5%");
  keyword.shot.mergedParams = { keyword: "555方案", leadText: "五年交", annotation: "第五年起 · 年领总保费5%" };
  expect(keyword.draw(2000)).toContain("555方案  ·  五年交");
  expect(keyword.draw(2000)).toContain("第五年起 · 年领总保费5%");
});

it("unions occupied time for overlapping shots even without table params", () => {
  const { board, t } = sample("我们的提领能力");
  const first = { ...board.shots[0]!, startMs: -1, effectId: "withdrawal-summary-table", params: undefined };
  const plan = deriveFallbackV5Plan({ ...board, shots: [first, { ...first, shotId: "copy" }] }, t, 4000);
  expect(plan.metrics.cleanTalkingHeadRatio).toBe(0);
});

it("uses the director shot IDs and keeps the rail moving after the last cue without mutating the plan", async () => {
  const t = parseSubtitles("1\n00:00:00,000 --> 00:00:05,520\n永明的星河尊享2，在我看来是现在6.5%时代非常强的一款产品。");
  const director = await directStoryboard(t, { domainPack: "finance-insurance" });
  const board = toStoryboardSpec(director, { title: "test", aspectRatio: "9:16", fps: 30 });
  const plan = director.v5Plan!;
  const result = resolveCommercialRender(board, t, 5700, plan);
  expect(result.board).toBe(board);
  expect(result.v5Plan.shotDirectives).toBe(plan.shotDirectives);
  expect(result.v5Plan.shotDirectives[board.shots[0]!.shotId]?.motifKind).toBe("kpi-stamp");
  expect(result.v5Plan.captionAnnotations).toBe(plan.captionAnnotations);
  expect(plan.chapters.at(-1)?.endMs).toBe(5520);
  expect(result.v5Plan.totalDurationMs).toBe(5700);
  expect(result.v5Plan.chapters.at(-1)?.endMs).toBe(5700);
  expect(result.v5Plan.chapters.slice(0, -1)).toEqual(plan.chapters.slice(0, -1));
  const fg = presetForeground("finance-porcelain-v2", t, result.v5Plan);
  expect(fg.draw(undefined, 5520)).not.toEqual(fg.draw(undefined, 5680));
  expect(resolveCommercialRender(board, t, 5520, plan).v5Plan).toBe(plan);
});

it("retains a renderable legacy board when there is no director plan", () => {
  const { board, t } = sample("很多产品望而却步");
  const { v5Plan } = resolveCommercialRender(board, t, 4180);
  expect(v5Plan.chapters.at(-1)?.endMs).toBe(4180);
  expect(v5Plan.shotDirectives.example).toBeDefined();
});

it("shows both verified IDs without implying growth, even with an older generic PiP hint", () => {
  const { d, shot, draw, t, plan } = sample("分别是225和567提取");
  shot.mergedParams = { metrics: ["方案编号=225", "方案编号=567"] };
  d.motifKind = "contrast-vs";
  d.pipAnchor = "pip-br";
  expect(presetForeground("finance-porcelain-v2", t, plan).cameraMode!(shot)).toBe("overlay");
  const svg = draw(2000);
  for (const text of [">225<", ">567<", ">VS<"]) expect(svg).toContain(text);
  expect(svg).not.toContain("趋势示意");
  shot.mergedParams.metrics = ["方案编号=225", "方案编号=999"];
  expect(() => draw(2000)).toThrow("Unverified financial token");
});

it("does not render a withdrawal table for metrics without plans", () => {
  const { d, shot, draw, t, plan } = sample("从第二年开始每年可以领取5%");
  d.motifKind = "spotlight-table";
  d.pipAnchor = "pip-tr";
  expect(presetForeground("finance-porcelain-v2", t, plan).cameraMode!(shot)).toBe("overlay");
  expect(draw(2000)).not.toContain("提领方案汇总");
});
