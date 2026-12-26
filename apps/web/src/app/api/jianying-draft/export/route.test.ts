import { expect, it } from "vitest";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { POST } from "./route";

const shot = { shotId: "one", startMs: 0, endMs: 2000, effectId: "chart" };
function post(dir: string, board: object, origin = "http://localhost") {
  return POST(
    new Request("http://localhost/api/jianying-draft/export", {
      method: "POST",
      headers: { "content-type": "application/json", origin },
      body: JSON.stringify({
        outputDir: dir,
        dryRun: true,
        storyboard: {
          title: "test",
          aspectRatio: "9:16",
          paletteId: "paper",
          fps: 30,
          ...board,
        },
      }),
    }),
  );
}
function send(dir: string, sourceText: string, text: string, origin?: string, compName = "Main") {
  return post(
    dir,
    {
      shots: [
        {
          ...shot,
          sourceText,
          trackMode: "ae_template",
          externalAep: {
            templateId: "market",
            compName,
            aepPath: join(tmpdir(), "demo.aep"),
            bindings: { "text:31:2": { kind: "text", text, cue: 0 } },
          },
        },
      ],
    },
    origin,
  );
}

async function rejected(board: object) {
  const dir = join(tmpdir(), "never-create-" + crypto.randomUUID());
  const result = await post(dir, board);
  expect(result.status).toBe(422);
  expect(await result.json()).toEqual({ code: "UNVERIFIED_FACT" });
  expect(existsSync(dir)).toBe(false);
}

it.each([
  ["收益12万元", "12"],
  ["收益5%", "15%"],
  ["不保证收益5%", "保证收益5%"],
  ["回报-5%", "5%"],
  ["最高5%", "5%"],
  ["not guaranteed", "guaranteed"],
  ["Returns are unguaranteed 5%", "guaranteed 5%"],
  ["Returns are unguaranteed 5%", "5%"],
  ["Return cannot be guaranteed 5%", "guaranteed 5%"],
  ["Return cannot be guaranteed 5%", "5%"],
  ["Returns won't guarantee 5%", "guarantee 5%"],
  ["Returns don’t guarantee 5%", "5%"],
  ["It isnʼt guaranteed", "guaranteed"],
  ["Max 5% return", "5%"],
  ["Returns capped at 5%", "5%"],
  ["At most 5% return", "5%"],
  ["ＭＡＸ５％", "５％"],
  ["Guaranteed: 0", "Guaranteed"],
  ["0 percent return", "return"],
  ["⑫%", "⑫%"],
  ["1²%", "1²%"],
  ["1⃣%", "1⃣%"],
  ...[
    "neither",
    "nor",
    "NON‑guaranteed",
    "minimum",
    "MAXIMUM",
    "at least",
    "limited",
    "limit",
    "below",
    "under",
    "over",
    "above",
    "approx.",
    "projected",
    "risk",
    "loss",
    "zero",
    "negative",
    "drop",
    "decline",
    "disclaimer",
    "illustrative",
    "hypothetical",
  ].map((word) => [word + " 5%", "5%"]),
])("blocks altered facts in %s before writing", async (source, text) => {
  const dir = join(tmpdir(), "never-create-" + crypto.randomUUID());
  const r = await send(dir, source, text);
  expect(r.status).toBe(422);
  expect(await r.json()).toEqual({ code: "UNVERIFIED_FACT" });
  expect(existsSync(dir)).toBe(false);
});
it.each([
  "稳赚不赔",
  "刚性兑付",
  "承诺回报",
  "承諾回報",
  "穩 賺",
  "剛性兌付",
  "保障",
  "保底",
  "确定",
  "兑现",
  "分紅",
  "年化",
  "利率",
  "guaranteed",
  "profits",
  "Yield",
  "Return",
])("rejects unsubstantiated title %s without a shot source", async (title) => {
  await rejected({ cues: ["本产品不保证任何收益"], shots: [{ ...shot, title }] });
});

it("checks independent captions against the overlapping source, even across a cut", async () => {
  const sourceText = "不保证收益5%";
  const caption = { startMs: 0, endMs: 2000, text: "保证收益5%" };
  await rejected({ shots: [{ ...shot, sourceText }], subtitles: [caption] });
  await rejected({ shots: [{ ...shot, params: { sourceText } }], subtitles: [caption] });
  await rejected({ shots: [{ ...shot, sourceText }], subtitles: [{ ...caption, sourceText: caption.text }] });
  await rejected({
    shots: [
      { ...shot, endMs: 1000 },
      { ...shot, shotId: "two", startMs: 1000, sourceText },
    ],
    subtitles: [{ ...caption, endMs: 1000.001 }],
  });
  await rejected({ shots: [{ ...shot, sourceText: "At most 5%" }], subtitles: [{ ...caption, text: "5%" }] });
});

it.each([
  "Main`whoami`",
  "Main;calc",
  "Main$(id)",
  "Main&",
  "A|B",
  "Main<",
  "Main>",
  "  -Main",
  "A".repeat(256),
])("rejects invalid AE composition %s at the API boundary", async (compName) => {
  const dir = join(tmpdir(), "never-create-" + crypto.randomUUID());
  const response = await send(dir, "5%", "5%", undefined, compName);
  expect(response.status).toBe(400);
  expect(await response.json()).toEqual({ code: "INVALID_REQUEST" });
  expect(existsSync(dir)).toBe(false);
});

it.each([
  ["每年可以领取总保费的5%。", "5%"],
  ["不保证收益", "不保证收益"],
  ["Returns won't guarantee 5%", "Returns won't guarantee 5%"],
  ["Notable growth １２％", "１２％"],
])("accepts supported extracts from %s", async (source, text) => {
  const dir = mkdtempSync(join(tmpdir(), "mf-valid-"));
  try {
    expect((await send(dir, source, text)).status).toBe(200);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
it.runIf(process.platform === "win32")(
  "rejects Startup output before creating parent directories",
  async () => {
    const dir = join(tmpdir(), "never-create-" + crypto.randomUUID());
    const response = await send(join(dir, "Start Menu", "Programs", "Startup"), "5%", "5%");
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ code: "INVALID_PATH" });
    expect(existsSync(dir)).toBe(false);
  },
);

it("requires local origin, validates output paths and returns an inline audit", async () => {
  const dir = mkdtempSync(join(tmpdir(), "mf-web-"));
  try {
    expect((await send(dir, "5%", "5%", "https://example.org")).status).toBe(403);
    expect((await send(dir + "/../escape", "5%", "5%")).status).toBe(400);
    const response = await send(dir, "收益5%", "5%");
    expect(response.status).toBe(200);
    const result = await response.json();
    expect(existsSync(result.manifestPath)).toBe(true);
    expect(result.manifest.dryRun).toBe(true);
    expect(result.summary.ae).toEqual({ count: 1, durationUs: 2000000 });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
