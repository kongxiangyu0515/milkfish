import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { PaletteSpecSchema } from "@milkfish/schema";
import type { EffectModule } from "../../core";
import neutral from "../../palettes/wireframe-neutral.json";
import kpi from "../data-viz/kpi-counter-card";
import duel from "../data-viz/spec-row-duel";
import table from "../data-viz/withdrawal-summary-table";
import payback from "../data-viz/payback-milestones";
import loupe from "../overlays/proof-loupe";
import rail from "../overlays/chapter-progress-bar";

const palette = PaletteSpecSchema.parse(neutral);
function frame<T>(effect: EffectModule<T>, p = .5, patch?: Partial<T>) {
  const timing = effect.spec.timing;
  const durationMs = timing.defaultDurationMs;
  return renderToStaticMarkup(<effect.Preview palette={palette} aspectRatio="9:16" timeMs={p*durationMs}
    durationMs={durationMs} timing={timing} params={{ ...effect.defaultParams, ...patch }} />);
}
function scrub<T>(effect: EffectModule<T>) {
  it(effect.spec.id + " replays exact frames on reverse scrubs", () => {
    const times = [0,.08,.3,.5,.7,.96,1];
    const forward = times.map(t => frame(effect,t));
    expect(times.reverse().map(t => frame(effect,t))).toEqual(forward.reverse());
    expect(new Set(forward).size).toBeGreaterThan(2);
    expect(forward.join("")).not.toMatch(/NaN|Infinity|参数无效/);
  });
}
scrub(loupe);
scrub(kpi);
scrub(table);
scrub(duel);
scrub(payback);
scrub(rail);

it("shows evidence at 1.28x and a progressive milestone path", () => {
  expect(frame(loupe)).toContain("scale(1.28)");
  expect(frame(payback)).toContain('pathLength="1000"');
  expect(frame(duel)).toContain(">VS<");
  expect(frame(rail)).toContain('rx="22"');
});

it("uses fixed digit slots and suppresses celebratory stamps on negative or non-guaranteed values", () => {
  const up = { trend: "up" as const, deltaText: "+5%", endValue: 105 };
  expect(frame(kpi,.5,up)).toContain("tabular-nums");
  expect(frame(kpi,.5,up)).toContain("rotate(-6)");
  expect(frame(kpi,.5,{...up,label: "100%保证"})).toContain("rotate(-6)");
  expect(frame(kpi,.5,{...up,label: "０．５％保證"})).toContain("rotate(-6)");
  expect(frame(kpi,.5,{...up,label: "不提供任何",suffix: "保证"})).not.toContain("rotate(-6)");
  expect(frame(kpi,.5,{...up,prefix: "－"})).not.toContain("rotate(-6)");
  for (const deltaText of ["−6.49%", "－３％", "没有保证", "无保证", "零保证", "非保证", "没有任何保证", "不构成保证", "未承诺"]) {
    expect(frame(kpi,.5,{...up,deltaText})).not.toContain("rotate(-6)");
  }
});

it.each(["不提供任何保证", "不作出任何保证", "没有任何固定保证", "难以保证", "很难保证", "不完全保证",
  "不再保证", "保证不了", "保不了本", "0%保证", "０％保证", "非保證", "無保證", "並不保證", "沒有保證",
  "零保證", "未必保证", "不一定保证", "红利部分并不一定保证", "不是保证", "不作保证", "不承諾", "無法確定",
  "不 提供 任何 固定 保證", "並非百分百保證", "不能100%保证", "不給予任何保障", "未承诺保证",
  "不提供任何形式的保證", "不作書面保 證", "０．０％保證", "不對本金作出保證"])("suppresses a positive stamp for %s", label => {
  expect(frame(kpi,.5,{ label, trend: "up", deltaText: "+5%", endValue: 105 })).not.toContain("rotate(-6)");
});

it("keeps positive ranges neutral and distinguishes negative endpoints", () => {
  const up = { trend: "up" as const, endValue: 105 };
  for (const deltaText of ["3-5%", "３－５％", "3% - 5%", "3～5%", "3%至5%", "演示5%", "3万元-5万元", "3个月-5个月"]) {
    const svg = frame(kpi,.5,{...up,deltaText});
    expect(svg).not.toContain("rotate(-6)");
    expect(svg).not.toContain(palette.tokens.danger);
  }
  for (const deltaText of ["−6.49%", "－３％", "3%至-5%", "3--5%", "3万元--5万元"]) {
    expect(frame(kpi,.5,{...up,deltaText})).toContain(palette.tokens.danger);
  }
});

it("removes placeholder rows and never labels a focused row as recommended", () => {
  const plans = ["空白=—=—=—","225=第2年=3-5%=终身"];
  const svg = frame(table,.65,{plans,highlight:2});
  expect(svg).toContain("3-5%");
  expect(svg).toContain("scale(1.28)");
  expect(svg).not.toMatch(/空白|推荐|参数无效/);
  expect(frame(table,.5,{plans: ["甲=—=—=—","乙=—=—=—"],highlight:1})).not.toMatch(/甲|乙|NaN|Infinity/);
});
