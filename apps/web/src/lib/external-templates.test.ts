import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { REGISTRY } from "@milkfish/catalog/registry";
import { expandStoryboardTemplate } from "@milkfish/schema";
import { GET as preview } from "../app/api/templates/preview/route";
import { GET as external } from "../app/api/templates/external/route";
import { POST as ingest } from "../app/api/templates/ingest/route";
import { POST as exportDraft } from "../app/api/jianying-draft/export/route";
import { fingerprint } from "../../../../scripts/render/v7-ae-engine/gallery-files";
import { makeShot, type Template } from "../../../../scripts/render/v7-ae-engine/gallery-contract";
import { withExternalShot } from "../components/ExternalAepGallery";
import { parseBoardJson, serializeBoardJson } from "./storyboard";
import { loadStoredBoard, saveStoredBoard } from "./storage";

const id = "b".repeat(24);
let dir: string, t: Template;
const request = (params: Record<string, string>, range?: string) =>
  new Request("http://localhost:3000/api/templates/preview?" + new URLSearchParams({ dir, ...params }), {
    headers: range ? { range } : {},
  });
function index(patch: Partial<Template> = {}) {
  writeFileSync(join(dir, "templates.json"), JSON.stringify([{ ...t, ...patch }]));
}
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "外部 模板-"));
  mkdirSync(join(dir, ".milkfish-previews"));
  t = {
    id,
    aepPath: join(dir, "模板.aep"),
    compName: "合成",
    code: "AEP-001",
    name: "模板.aep",
    fingerprint: "c".repeat(64),
    durationSec: 3,
    width: 1280,
    height: 720,
    lockLayoutAndEasing: true,
    sceneTags: ["title"],
    slots: [{ id: "text:1:1", type: "text", layerName: "标题", defaultText: "样例", maxChars: 5 }],
    compositions: [{ name: "合成", durationSec: 3, width: 1280, height: 720, startFrame: 0, fps: 30 }],
    allowedBrandPalettes: ["original"],
    previewVideoPath: join(dir, ".milkfish-previews", id + ".mp4"),
  };
  writeFileSync(t.aepPath, "");
  writeFileSync(t.previewVideoPath, "0123456789");
  index();
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

describe("external template API", () => {
  async function exportBasket(storyboard: unknown) {
    return exportDraft(new Request("http://localhost/api/jianying-draft/export", {
      method: "POST",
      headers: { "content-type": "application/json", origin: "http://localhost" },
      body: JSON.stringify({ storyboard, outputDir: dir, projectName: "basket", renderAe: false }),
    }));
  }

  it.each([false, true])("exports gallery cards from the basket into hybrid tracks (mixed=%s)", async (mixed) => {
    t.fingerprint = await fingerprint(t.aepPath);
    t.allowedBrandPalettes = ["original", "amber"];
    t.paletteSlot = "essential:1:2:3";
    index();
    const board = expandStoryboardTemplate(REGISTRY.templates[0]!, REGISTRY);
    board.shots = mixed ? [{ ...board.shots[0]!, shotId: "gallery-1", startMs: 0, endMs: 2000 }] : [];
    const first = makeShot(t, { "text:1:1": "新标题" }, 1.234567, "amber");
    const second = makeShot(t, { "text:1:1": "样例" }, 2, "original");
    const basket = withExternalShot(withExternalShot(board, first), second);
    const response = await exportBasket(basket);
    const result = await response.json();
    expect(response.status, JSON.stringify(result)).toBe(200);
    expect(result.summary.ae).toEqual({ count: 2, durationUs: 3234567 });
    const startUs = mixed ? 2000000 : 0;
    expect(result.manifest.shots.slice(-2)).toMatchObject([
      { startUs, durationUs: 1234567, externalAep: first, placeholder: true },
      { startUs: startUs + 1234567, durationUs: 2000000, externalAep: second, placeholder: true },
    ]);
  });

  it("rejects altered gallery facts, unsafe compositions, stale projects and oversized timelines", async () => {
    t.fingerprint = await fingerprint(t.aepPath);
    t.slots[0]!.defaultText = "最高5%";
    index();
    const card = makeShot(t, { "text:1:1": "最高5%" }, 3, "original");
    const basket = withExternalShot({ ...expandStoryboardTemplate(REGISTRY.templates[0]!, REGISTRY), shots: [] }, card);
    for (const [patch, code] of [
      [{ slots: { "text:1:1": "5%" } }, "INVALID_TEMPLATE"],
      [{ compName: "Main;calc" }, "INVALID_REQUEST"],
      [{ lockLayoutAndEasing: false }, "INVALID_REQUEST"],
    ] as const) {
      const response = await exportBasket({ ...basket, externalAep: [{ ...card, ...patch }] });
      expect(await response.json()).toEqual({ code });
    }
    expect((await exportBasket({ ...basket, externalAep: Array(301).fill(card) })).ok).toBe(false);
    writeFileSync(t.aepPath, "changed");
    expect(await (await exportBasket(basket)).json()).toEqual({ code: "INVALID_TEMPLATE" });
  });

  it("reads UTF-8 paths and restricts access to local origins", async () => {
    expect(await external(request({})).json()).toEqual({ root: dir, templates: [t] });
    expect(external(new Request("http://example.org")).status).toBe(403);
    expect(
      (await preview(new Request("http://localhost", { headers: { origin: "http://example.org" } })))
        .status,
    ).toBe(403);
    expect(
      (
        await ingest(
          new Request("http://localhost", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ dir: dir + "/../" }),
          }),
        )
      ).status,
    ).toBe(400);
  });
  it.each([
    [undefined, 200, "0123456789", null],
    ["bytes=2-5", 206, "2345", "bytes 2-5/10"],
    ["bytes=8-", 206, "89", "bytes 8-9/10"],
    ["bytes=-3", 206, "789", "bytes 7-9/10"],
    ["bytes=7-20", 206, "789", "bytes 7-9/10"],
    ["bytes=10-", 416, "", "bytes */10"],
    ["bytes=3-1", 416, "", "bytes */10"],
    ["bytes=-0", 416, "", "bytes */10"],
    ["bytes=1-2,3-4", 416, "", "bytes */10"],
  ] as const)("serves %s", async (range, status, body, contentRange) => {
    const response = await preview(request({ id }, range));
    expect(response.status).toBe(status);
    expect(response.headers.get("Content-Range")).toBe(contentRange);
    expect(response.headers.get("Accept-Ranges")).toBe("bytes");
    expect(response.headers.get("Content-Type")).toBe("video/mp4");
    expect(await response.text()).toBe(body);
  });
  it("rejects arbitrary paths, extensions and forged index records", async () => {
    for (const bad of ["../private.mp4", "%2e%2e", "a.mov", "bad\n"]) {
      expect((await preview(request({ id: bad }))).status).toBe(400);
    }
    expect((await preview(request({ id, path: "../x.mp4" }))).status).toBe(400);
    for (const patch of [
      { previewVideoPath: join(dir, "outside.mp4") },
      { previewVideoPath: t.previewVideoPath + ".exe" },
      { compName: "-project" },
      { aepPath: t.aepPath + "x" },
    ]) {
      index(patch);
      expect((await preview(request({ id }))).status).toBe(404);
    }
  });
  it("round trips standalone and mixed boards with the exact same project, slot IDs and palette", () => {
    const preset = expandStoryboardTemplate(REGISTRY.templates[0]!, REGISTRY);
    const shot = makeShot(t, { "text:1:1": "新标题" }, 4, "original");
    for (const shots of [[], preset.shots]) {
      const board = withExternalShot({ ...preset, shots }, shot);
      const raw = serializeBoardJson(board);
      expect(parseBoardJson(raw)).toEqual(board);
      expect(JSON.parse(raw).externalAep[0]).toMatchObject({
        templateId: id,
        aepPath: t.aepPath,
        compName: t.compName,
        slots: { "text:1:1": "新标题" },
        durationSec: 4,
        brandPalette: "original",
        lockLayoutAndEasing: true,
      });
      let stored = "";
      const storage = {
        getItem: () => stored,
        setItem: (_: string, v: string) => {
          stored = v;
        },
        removeItem: () => {
          stored = "";
        },
      };
      expect(saveStoredBoard(storage, board)).toBe(true);
      expect(loadStoredBoard(storage)).toEqual(board);
      for (const patch of [
        { easing: "linear" },
        { lockLayoutAndEasing: false },
        { compName: "-x" },
        { aepPath: "C:/../x.aep" },
      ])
        expect(() =>
          parseBoardJson(JSON.stringify({ ...board, externalAep: [{ ...shot, ...patch }] })),
        ).toThrow();
    }
  });
});
