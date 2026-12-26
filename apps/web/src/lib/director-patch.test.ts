import { describe, expect, it } from "vitest";
import type { DirectorShot } from "@milkfish/director";
import {
  assertNoFabricatedNumbers,
  extractNumericTokens,
  isShotFactVerified,
  normalizeNumericText,
} from "./director-patch";

function shotWithKeyword(keyword: string, entities: DirectorShot["entities"] = []): DirectorShot {
  return {
    beatId: "b-test-1",
    startMs: 0,
    endMs: 4000,
    text: "本次演示收益率为-6.49%",
    sourceSpan: { start: 0, end: 1 },
    entities,
    effectId: "keyword-callout",
    intent: "explain",
    params: { leadText: "核心要点", keyword, annotation: "口播原文", badgeText: "重点", markerSkew: -8 },
    layoutMode: "overlay",
    sfxHint: null,
    locked: false,
  };
}

describe("full-width numeric normalization for fact verification", () => {
  it("normalizes full-width digits, symbols, percent signs and decimal points into ASCII tokens", () => {
    expect(normalizeNumericText("保证收益９９％，演示－６．４９％")).toBe("保证收益99%,演示-6.49%");
    expect(normalizeNumericText("＋１２．５％")).toBe("+12.5%");
    expect(normalizeNumericText("−６．４９％")).toBe("-6.49%");
    expect(extractNumericTokens("保证收益９９％，演示-6.49%")).toEqual(["99%", "-6.49%"]);
    expect(extractNumericTokens("本次演示收益率为－６．４９％，请谨慎评估")).toEqual(["-6.49%"]);
    expect(extractNumericTokens("收益−９９％")).toEqual(["-99%"]);
    expect(extractNumericTokens("增长＋１２．５％")).toEqual(["+12.5%"]);
    expect(extractNumericTokens("速度９９ｔｏｋｅｎｓ／ｓ")).toEqual(["99tokens/s"]);
  });

  it("rejects full-width numbers that do not exist in the source script", () => {
    const source = "本次演示收益率为-6.49%，请谨慎评估保险计划。";
    expect(() =>
      assertNoFabricatedNumbers(source, { keyword: "保证收益９９％，演示-6.49%" }),
    ).toThrow(/99%/);
    expect(() =>
      assertNoFabricatedNumbers(source, { keyword: "保证收益９９％" }),
    ).toThrow(/99%/);
    // Same numeric value as the source is accepted once normalized.
    expect(() =>
      assertNoFabricatedNumbers(source, { keyword: "本次演示收益率为－６．４９％" }),
    ).not.toThrow();
  });

  it("marks shots containing unverifiable numeric representations as not verified", () => {
    const source = "本次演示收益率为-6.49%，请谨慎评估保险计划。";
    const entity = { kind: "quantity", raw: "-6.49%", sourceSpan: { start: 7, end: 13 } };

    expect(isShotFactVerified(source, shotWithKeyword("本次演示收益率为-6.49%", [entity]))).toBe(true);
    expect(isShotFactVerified(source, shotWithKeyword("本次演示收益率为－６．４９％", [entity]))).toBe(true);
    // Fabricated full-width digits must fail verification even when the original entity is still present.
    expect(isShotFactVerified(source, shotWithKeyword("保证收益９９％，演示-6.49%", [entity]))).toBe(false);
    // Unrecognized numeric scripts (Arabic-Indic digits) are conservatively unverifiable.
    expect(isShotFactVerified(source, shotWithKeyword("演示-6.49%，收益٩٩％", [entity]))).toBe(false);
  });
});