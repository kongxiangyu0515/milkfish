import { describe, expect, it } from "vitest";
import {
  auditV6Layouts, balanceV6Layouts, buildV6RhythmScore, compileV6RhythmScore, directStoryboard,
  V6_HANDOFFS, V6_CURSORS, type V6Cue,
} from "./index";

const cues = (count: number): V6Cue[] => Array.from({ length: count }, (_, i) => ({
  shotId: String(i), startMs: i * 3000, endMs: (i + 1) * 3000, text: "关键步骤",
  preferredCard: "metric", onsetMs: i * 3000 + 340, beatAnchorText: "步骤",
}));

describe("V6 layout rotation", () => {
  it.each([1, 2, 3, 4, 5, 6, 7, 8, 20, 41, 100])("balances %i identical requests", n => {
    const result = balanceV6Layouts(cues(n), n * 3000);
    expect(result.blocking).toEqual([]);
    expect(result.cleanTalkingHeadRatio).toBe(.3);
    for (const [i, shot] of result.shots.entries()) {
      for (const key of ["master", "anchor", "framing", "presenterForm", "cardType"] as const)
        expect(shot[key]).not.toBe(result.shots[i - 1]?.[key]);
      expect(result.shots.slice(Math.max(0, i - 2), i).map(s => s.containerKind)).not.toContain(shot.containerKind);
      if (n >= 4) expect(result.shots.filter(s => s.cardType === shot.cardType).length * 3).toBeLessThanOrEqual(n);
    }
  });

  it("keeps constrained excerpt and comparison cards while rotating the presenter", () => {
    const { shots, blocking } = balanceV6Layouts([
      { startMs: 0, endMs: 3000, preferredCard: "excerpt", allowedContainers: ["evidence-window"] },
      { startMs: 3000, endMs: 6000, preferredCard: "comparison", allowedContainers: ["glass-split"] },
    ], 6000);
    expect(blocking).toEqual([]);
    expect(shots.map(s => s.cardType)).toEqual(["excerpt", "comparison"]);
    expect(shots[0]!.presenterForm).not.toBe(shots[1]!.presenterForm);
    for (const key of ["cardType", "containerKind", "presenterForm"] as const) {
      const repeated = [shots[0]!, { ...shots[1]!, [key]: shots[0]![key] }];
      expect(auditV6Layouts(repeated, 6000).blocking.map(b => b.code)).toContain("adjacent-card");
    }
  });
  it("prevents clean footage from diluting a four-card run", () => {
    const { shots, blocking } = balanceV6Layouts(cues(12).map((c, i) => i % 3 ? { ...c, preferredCard: "none" } : c), 36000);
    expect(blocking).toEqual([]);
    expect(new Set(shots.filter(s => s.cardType !== "none").map(s => s.cardType)).size).toBe(4);
    shots[3]!.cardType = shots[0]!.cardType;
    expect(auditV6Layouts(shots, 36000).blocking.map(b => b.code)).toContain("card-share");
  });

  it("counts milliseconds and restores clean footage at demotion, including gaps", () => {
    const { shots, cleanTalkingHeadRatio } = balanceV6Layouts([
      { startMs: 100, endMs: 8100 }, { startMs: 8100, endMs: 8200, preferredCard: "none" },
    ], 10000);
    expect(cleanTalkingHeadRatio).toBe(.3);
    expect(shots.map(s => s.demoteAtMs)).toEqual([7100, 8100]);
    shots[0]!.demoteAtMs++;
    expect(auditV6Layouts(shots, 10000).blocking).toContainEqual(expect.objectContaining({ code: "clean-time" }));
  });

  it("blocks constrained alternatives, three-way collisions and share inflation", () => {
    const constrained = balanceV6Layouts(cues(3).map(c => ({ ...c, allowedContainers: ["canvas"] })), 9000);
    expect(constrained.blocking[0]?.code).toBe("no-alternative");
    const { shots } = balanceV6Layouts(cues(4), 12000);
    const repeated = shots.map(s => ({ ...shots[0]!, startMs: s.startMs, endMs: s.endMs, demoteAtMs: s.demoteAtMs }));
    expect(auditV6Layouts(repeated, 12000).blocking.map(b => b.code))
      .toEqual(expect.arrayContaining(["repeat-layout", "adjacent", "card-share"]));
  });
});

describe("V6 physical clock", () => {
  it("shares a simultaneous cut and cursor peak and reports pre-roll separately", () => {
    const input = cues(2).map(c => ({ ...c, onsetMs: c.startMs }));
    const { shots } = compileV6RhythmScore(input, 6000);
    expect(shots[0]?.foleyCues[0]).toMatchObject({ mixSample: 0, preRollSamples: 2048 });
    expect(shots[1]?.events).toHaveLength(1);
    expect(shots[1]?.events[0]).toMatchObject({ kind: shots[1]?.cursor, handoff: shots[1]?.handoff });
  });
  it.each([0, 1, 41, 42, 43, 44])("retains sample accuracy at %i ms without negative delays", onsetMs => {
    const { shots } = compileV6RhythmScore([{ ...cues(1)[0]!, onsetMs }], 3000);
    expect(shots[0]!.foleyCues[0]).toMatchObject({ atMs: onsetMs,
      mixSample: Math.max(0, onsetMs * 48 - 2048), preRollSamples: Math.max(0, 2048 - onsetMs * 48) });
  });
  it("pairs every event with its audible peak and a nonnegative AAC mix sample", () => {
    const input = cues(9).map((c, i) => ({ ...c, handoff: V6_HANDOFFS[i - 1] }));
    const score = compileV6RhythmScore(input, 27000);
    expect(score).toEqual(compileV6RhythmScore(input, 27000));
    expect(score.aac).toMatchObject({ primingSamples: 2048, advanceFrames: 1.28, advanceMs: 42.67 });
    expect(score.shots.slice(1).map(s => s.handoff)).toEqual(V6_HANDOFFS);
    expect(score.shots.slice(0, 4).map(s => s.cursor)).toEqual(V6_CURSORS);
    for (const shot of score.shots) {
      expect(shot.rhythmScore).toMatch(/^~?!--$/);
      expect(shot.demoteAtMs - shot.onsetMs).toBeGreaterThanOrEqual(1000);
      expect(shot.events.at(-1)?.atMs).toBe(shot.onsetMs);
      expect(shot.foleyCues.map(f => f.atMs)).toEqual(shot.events.map(e => e.atMs));
      for (const cue of shot.foleyCues) {
        expect(cue.mixSample).toBeGreaterThanOrEqual(0);
        expect(cue.mixSample - cue.preRollSamples + 2048).toBe(cue.atMs * 48);
      }
    }
  });
  it.each(["约5%", "至少5%", "最高5%", "5%左右", "3%〜5%", "3%——5%"])("uses the full bounded cue for %s", part => {
    const text = "收益" + part + "，方案清晰";
    for (const beatAnchorText of [undefined, part, "5%"]) {
      const shot = compileV6RhythmScore([{ ...cues(1)[0]!, text, beatAnchorText }], 3000).shots[0];
      expect(shot).toMatchObject({ isRiskOrNegative: true, rhythmScore: "_", beatAnchorText: text, events: [] });
    }
  });
  it("preserves source tabs without admitting invisible control characters", async () => {
    const board = await directStoryboard("方案12\t很棒。");
    expect(buildV6RhythmScore(board).shots[0]!.text).toBe(board.shots[0]!.text);
    for (const text of ["\t", "\uFEFF方案12", "方案\u200B12", "方案\u000012"]) {
      expect(() => compileV6RhythmScore([{ shotId: "a", startMs: 0, endMs: 3000, text }], 3000)).toThrow();
    }
  });
  it.each(["slidePush", "nakedHardCut", "irisReveal", "fade"])("rejects %s even on a muted shot", handoff => {
    expect(() => compileV6RhythmScore([{ ...cues(1)[0]!, isRiskOrNegative: true, handoff } as V6Cue], 3000)).toThrow();
  });
  it.each(["无保证", "非保證", "不提供任何保证", "0%保证", "０％保證", "並不提供任何形式的保證",
    "断单", "望而卻步", "負５％", "５％～７％", "预计收益5%"])("silences %s", text => {
    const shot = compileV6RhythmScore([{ shotId: "r", startMs: 0, endMs: 3000, text, isRiskOrNegative: false }], 3000).shots[0]!;
    expect(shot).toMatchObject({ rhythmScore: "_", isRiskOrNegative: true, beatAnchorText: text,
      handoff: null, cursor: null, events: [], foleyCues: [] });
  });
  it("refuses zero, overlaps and late peaks and produces no false reading hold on a tiny cut", () => {
    for (const n of [0, -1, NaN, Infinity]) expect(() => compileV6RhythmScore(cues(1), n)).toThrow();
    const first = cues(1)[0]!;
    expect(() => compileV6RhythmScore([first, { ...first, shotId: "b" }], 6000)).toThrow();
    expect(() => compileV6RhythmScore([{ ...first, onsetMs: 3000 }], 3000)).toThrow();
    for (const endMs of [1, 33, 999, 1428]) {
      const score = compileV6RhythmScore([{ ...first, endMs, onsetMs: 0 }], endMs);
      expect(score.shots[0]).toMatchObject({ rhythmScore: "_", events: [] });
      expect(score.cleanTalkingHeadRatio).toBeGreaterThanOrEqual(.3);
    }
  });
  it("accepts real director output and rejects edited source spans", async () => {
    const board = await directStoryboard("每年领取总保费的5%。这并不是保证收益。");
    expect(buildV6RhythmScore(board).shots.at(-1)?.isRiskOrNegative).toBe(true);
    board.shots[0]!.text = "9%";
    expect(() => buildV6RhythmScore(board)).toThrow(/source span/);
  });
});
