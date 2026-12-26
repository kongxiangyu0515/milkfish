import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { StoryboardSpec } from "@milkfish/schema";
import { validateNexrenderJob } from "@milkfish/jianying-cua";
import { POST } from "../app/api/export/nexrender/route";
import { MasterPicker, StudioProvider, JobControls, NexrenderDownload } from "../components/StudioMasters";
import { I18nProvider } from "./i18n";
import { hasNumber, invalidInlineEdit, invalidNarration, isRotation, masters, styleBoard } from "./masters";

const source = "收益１２％";
const board: StoryboardSpec = {
  title: "Demo", aspectRatio: "9:16", fps: 30, paletteId: "obsidian-kpi-pro",
  shots: [{ shotId: "one", notes: source, effectId: "keyword-callout", startMs: 0, endMs: 2800 }],
};
const edit = { shotId: "one", source, numberLabel: "12%", showBadge: false };
const body = { storyboard: board, edits: [edit] };
function post(data: unknown, origin = "http://localhost:3000") {
  return POST(new Request("http://localhost:3000/api/export/nexrender", {
    method: "POST", headers: { origin, "content-type": "application/json" }, body: JSON.stringify(data),
  }));
}

describe("offline AE export", () => {
  let root: string;
  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), "milkfish-web-ae-"));
    vi.stubEnv("MILKFISH_AE_ROOT", root);
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    rmSync(root, { recursive: true, force: true });
  });
  it("downloads the verified job with authored text, variant and badge, without writing a job", async () => {
    writeFileSync(join(root, "milkfish.aep"), "fixture");
    const res = await post(body);
    const job = await res.json();
    expect(job).toHaveProperty("template.composition", "Main");
    expect(validateNexrenderJob(job)).toBe(true);
    expect(res.headers.get("content-disposition")).toContain("nexrender-job.json");
    expect(job.assets).toEqual(expect.arrayContaining([
      expect.objectContaining({ layerName: "MF_1_Caption", value: source }),
      expect.objectContaining({ layerName: "MF_1_NumberLabel", value: "12%" }),
      expect.objectContaining({ layerName: "MF_1_Badge", value: [0, 0] }),
      expect.objectContaining({ layerName: "MF_1_Variant_obsidian-kpi-pro" }),
    ]));
    expect(readdirSync(root)).toEqual(["milkfish.aep"]);
  });
  it("fails closed for missing templates, occupied output and cross-site callers", async () => {
    expect((await post(body, "https://evil.example")).status).toBe(403);
    expect(await (await post(body)).json()).toEqual({ code: "TEMPLATE_MISSING" });
    writeFileSync(join(root, "milkfish.mp4"), "occupied");
    expect((await post(body)).status).toBe(409);
  });
  it("rejects a directory posing as the template and never leaks local paths", async () => {
    mkdirSync(join(root, "milkfish.aep"));
    expect(await (await post(body)).json()).toEqual({ code: "UNSAFE_PATH" });
  });
  it("requires per-shot narration and exact shot order", async () => {
    const blank = { ...board, shots: [{ ...board.shots[0], notes: "" }] };
    expect(await (await post({ ...body, storyboard: blank })).json()).toEqual({ code: "MISSING_SOURCE" });
    expect((await post({ ...body, edits: [{ ...edit, shotId: "wrong" }] })).status).toBe(400);
  });
  it("preserves English bounds even with a normalized figure", async () => {
    const original = "Up to １２％";
    const storyboard = { ...board, shots: [{ ...board.shots[0], notes: original }] };
    const res = await post({ storyboard, edits: [{ ...edit, source: original }] });
    expect(await res.json()).toEqual({ code: "UNVERIFIED_FACT" });
  });
  async function expectRejected(original: string, notes: string, numberLabel?: string) {
    const storyboard = { ...board, shots: [{ ...board.shots[0], notes }] };
    const res = await post({ storyboard, edits: [{ shotId: "one", source: original, numberLabel }] });
    expect(res.status, JSON.stringify({ original, notes, numberLabel })).toBe(422);
    expect(await res.json()).toEqual({ code: "UNVERIFIED_FACT" });
  }
  it.each([
    "NO", "NON-", "NEVER", "CANNOT", "can't", "DON'T", "doesn't", "won’t", "WITHOUT",
    "neither", "nor", "BELOW", "UNDER", "over", "above", "MAX", "min", "approx.",
    "zero", "negative", "decline", "drop", "capped", "limit", "limited", "disclaimer",
    "illustrative", "hypothetical", "unguaranteed", "NON‑guaranteed", "up   to",
  ])("preserves %s in captions and labels, including full-width forms", async word => {
    writeFileSync(join(root, "milkfish.aep"), "fixture");
    const wide = word.replace(/[!-~]/g, c => String.fromCharCode(c.charCodeAt(0) + 0xfee0));
    for (const prefix of [word, wide]) {
      const caption = word === "NON-" ? "guaranteed 12%" : "guarantee 12%";
      const original = prefix + (word === "NON-" ? "" : " ") + caption;
      await expectRejected(original, caption);
      await expectRejected(original, original, "12%");
    }
  });
  it.each(["不保证收益，可能亏损", "不保证收益", "ＮＯ guarantee", "ＣＡＮ’Ｔ guarantee"])(
    "guards nonnumeric risk statements in the API: %s", async original => {
      writeFileSync(join(root, "milkfish.aep"), "fixture");
      await expectRejected(original, original.startsWith("不") ? "保证收益" : "guarantee");
    },
  );
  it.each(["¹²%", "1²%", "₁₂%", "①②%", "⑫%", "𝟙𝟚%", "½%"])(
    "rejects ambiguous numeral glyphs before normalization: %s", async label => {
      writeFileSync(join(root, "milkfish.aep"), "fixture");
      await expectRejected(source, source, label);
      await expectRejected(source, "收益" + label);
      await expectRejected("收益" + label, "收益" + label, "12%");
    },
  );
  it.each(["ＮＯ guarantee １２％", "NON-guaranteed 12%", "Notable growth １２％"])(
    "preserves legitimate full-width glyphs and complete qualifiers: %s", async original => {
      writeFileSync(join(root, "milkfish.aep"), "fixture");
      const storyboard = { ...board, shots: [{ ...board.shots[0], notes: original }] };
      const numberLabel = original.startsWith("Notable") ? "１２％" : original;
      const res = await post({ storyboard, edits: [{ ...edit, source: original, numberLabel }] });
      expect(res.status).toBe(200);
      expect((await res.json()).assets).toContainEqual(expect.objectContaining({
        layerName: "MF_1_NumberLabel", value: numberLabel,
      }));
    },
  );
  it.each([{ templatePath: "../unsafe.aep" }, { workspaceRoot: "C:\\outside" }, { outputDir: ".." },
    { edits: [{ ...edit, easing: "linear" }] }, { edits: [] }, { storyboard: { ...board, fps: 25 } }])
  ("rejects untrusted settings %o", async (patch) => {
    expect((await post({ ...body, ...patch })).status).toBe(400);
  });
  it.each(["１３％", "１２", "5%", "12％ guaranteed"])("blocks invented or incomplete figures %s", async numberLabel => {
    expect(hasNumber(numberLabel)).toBe(true);
    const res = await post({ ...body, edits: [{ ...edit, numberLabel }] });
    expect(await res.json()).toEqual({ code: "UNVERIFIED_FACT" });
  });
  it("keeps risk qualifiers and checks edited narration independently", async () => {
    for (const original of ["最高收益１２％", "收益１５％"]) {
      const res = await post({ ...body, edits: [{ ...edit, source: original }] });
      expect(res.status).toBe(422);
    }
  });
});

describe("wizard step two", () => {
  it.each([
    ["不保证收益，可能亏损", "保证收益"],
    ["不保证收益", "保证收益"],
    ["ＮＯ guarantee", "guarantee"],
    ["NON-guaranteed", "guaranteed"],
    ["ＤＯＮ’Ｔ expect returns", "expect returns"],
  ])("blocks removing a qualifier from %s without any digits", (original, edited) => {
    expect(invalidNarration(original, edited)).toBe(true);
    expect(invalidNarration(original, original)).toBe(false);
    expect(invalidInlineEdit(original, "提示", edited, false)).toBe(true);
    expect(invalidInlineEdit("说明", original, edited, false)).toBe(true);
    expect(invalidInlineEdit(original, "提示", original, false)).toBe(false);
  });
  it("allows normal design copy and width changes, but not ambiguous digits", () => {
    expect(invalidInlineEdit("主题介绍", "标题", "产品介绍", false)).toBe(false);
    expect(invalidNarration(source, "收益12%")).toBe(false);
    expect(invalidNarration(source, "收益1²%")).toBe(true);
    expect(invalidInlineEdit(source, "12%", "①②%", true)).toBe(true);
    expect(invalidNarration(undefined, "收益⑫%")).toBe(true);
    expect(invalidNarration("不保证收益", "")).toBe(true);
  });
});

it("round-trips rotation through ordinary storyboard palettes", () => {
  const rotated = styleBoard({ ...board, shots: Array.from({ length: 4 }, (_, i) =>
    ({ ...board.shots[0]!, shotId: String(i) })) }, "auto");
  expect(isRotation(rotated)).toBe(true);
  expect(rotated.shots.map(s => s.paletteOverrideId)).toEqual([...masters.slice(1), masters[1]]);
  expect(styleBoard(rotated, masters[2]).shots.every(s => !s.paletteOverrideId)).toBe(true);
});

it.each(["zh", "en"] as const)("localizes studio controls in %s", lang => {
  const html = renderToStaticMarkup(React.createElement(I18nProvider, {
    initialLang: lang, children: React.createElement(StudioProvider, {
      board, selectMaster: vi.fn(), rotation: false,
      children: React.createElement(React.Fragment, null, React.createElement(MasterPicker),
        React.createElement(JobControls, { shot: board.shots[0]! }), React.createElement(NexrenderDownload, { board })),
    }),
  }));
  for (const id of masters) expect(html).toContain('data-master="' + id + '"');
  expect(html.split(lang === "zh" ? "黑曜石数据大屏" : "Obsidian KPI Pro")).toHaveLength(3);
  expect(html).toContain(lang === "zh" ? "编辑部证据窗" : "Editorial Evidence Studio");
  expect(html).toContain(lang === "zh" ? "导出后期合成作业包" : "Export AE (Nexrender) Job");
  expect(html.replace(/<[^>]+>/g, "")).not.toMatch(lang === "zh" ? /[a-z]/i : /\p{Script=Han}/u);
});
