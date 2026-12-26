import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, beforeEach, expect, it, vi } from "vitest";
import { GET as health } from "../app/api/ae/health/route";
import { POST as inspect } from "../app/api/ae/inspect/route";
import { GET as read, POST as render } from "../app/api/ae/render/route";
import * as native from "./ae-native";

vi.mock("./ae-native", async importOriginal => ({
  ...await importOriginal<typeof native>(), health: vi.fn(), inspect: vi.fn(), render: vi.fn(),
}));
const base = "http://localhost:3000/api/ae/";
const post = (data: unknown, origin = "http://localhost:3000") => new Request(base + "render", {
  method: "POST", headers: { "Content-Type": "application/json", origin }, body: JSON.stringify(data),
});
let dir: string, templatePath: string;
beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), "ae-test-"));
  templatePath = join(dir, "标题.aep");
  await writeFile(templatePath, "RIFX0000Egg!");
  await writeFile(join(dir, "fake.aep"), "not an AE project");
});
beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(native.render).mockResolvedValue(undefined);
  vi.mocked(native.health).mockResolvedValue({ available: true, aerender: true, version: "18.4.1" });
});
afterAll(() => rm(dir, { recursive: true, force: true }));

it("only probes deeply on demand and offers a browser fallback", async () => {
  vi.mocked(native.health).mockResolvedValue({ available: false, aerender: false });
  const response = await health(new Request(base + "health?lang=en"));
  expect(await response.json()).toMatchObject({ available: false, message: expect.stringContaining("browser") });
  expect(native.health).toHaveBeenCalledWith(false);
  await health(new Request(base + "health?probe=deep"));
  expect(native.health).toHaveBeenLastCalledWith(true);
  expect((await inspect(post({ templatePath }))).status).toBe(503);
  expect(native.inspect).not.toHaveBeenCalled();
});

it("keeps all native operations local and same-origin", async () => {
  expect((await inspect(post({ templatePath }, "https://example.org"))).status).toBe(403);
  expect((await health(new Request("https://example.org/api/ae/health?probe=deep"))).status).toBe(403);
  expect((await read(new Request("https://example.org/api/ae/render"))).status).toBe(403);
  expect((await render(post({}, "null"))).status).toBe(403);
  expect(native.health).not.toHaveBeenCalled();
});

it("rejects traversal even to a real template, network paths, injection, invalid and missing files", async () => {
  for (const path of ["file.aep", dir + "/sub/../标题.aep", "//host/share/a.aep", dir,
    templatePath + ".jsx", templatePath + ":stream.aep", templatePath + ";whoami.aep",
    join(dir, "fake.aep"), join(dir, "missing.aep")]) {
    expect((await inspect(post({ templatePath: path }))).status, path).toBe(400);
  }
  expect(native.inspect).not.toHaveBeenCalled();
});

it("returns composition, essential property and slot metadata", async () => {
  const scan = { compositions: [{ name: "Main", id: "comp:1", duration: 5 }],
    slots: [{ name: "Size", id: "essential:1:1:2", type: "number" as const, editable: true, value: "12" }] };
  vi.mocked(native.inspect).mockResolvedValue(scan);
  expect(await (await inspect(post({ templatePath }))).json()).toEqual(scan);
});

it("serializes deep probes, template scans and renders, releasing the host on failure", async () => {
  let rejectScan!: () => void;
  const waiting = new Promise<never>((_, reject) => { rejectScan = () => reject(Error("AE failed")); });
  vi.mocked(native.inspect).mockReturnValueOnce(waiting);
  const scan = inspect(post({ templatePath }));
  await vi.waitFor(() => expect(native.inspect).toHaveBeenCalled());
  try {
    expect((await health(new Request(base + "health?probe=deep"))).status).toBe(409);
    expect((await health(new Request(base + "health"))).status).toBe(200);
    expect((await render(post(input()))).status).toBe(409);
  } finally { rejectScan(); }
  expect((await scan).status).toBe(502);
  expect((await health(new Request(base + "health?probe=deep"))).status).toBe(200);
});

function input(source = "收益１２％", text = source) {
  return { templatePath, compName: "Main", cues: [source], mode: "alpha",
    bindings: { "text:1:2": { kind: "text", cue: 0, text } } };
}
it.each(["-project", "--help", "-", " -project", "\u3000--help", "   ", "\u3000", "`whoami`",
  "Main\n", "Main\x7f", "Main\u0085", "Main\u200b", "Main\u202e", "\ufeffMain", "Main\u2028"])
("rejects unsafe composition name %j before probing AE", async compName => {
  const result = await render(post({ ...input(), compName }));
  expect(result.status).toBe(400);
  expect(await result.json()).toEqual({ code: "INVALID_REQUEST" });
  expect(native.health).not.toHaveBeenCalled();
  expect(native.render).not.toHaveBeenCalled();
});

it.each([["收益１２％", "２％"], ["不保证收益", "保证收益"], ["Not guaranteed", "guaranteed"],
  ["0%保证", "保证"], ["NO guarantee", "guarantee"], ["0% guaranteed", "guaranteed"],
  ["guarantee: 0%", "guarantee"], ["guarantee: 0.0%", "guarantee"], ["guaranteed：００．００ ％", "guaranteed"],
  ["guarantee: 0", "guarantee"], ["guarantee is 0 percent", "guarantee"], ["returns: 0,00%", "returns"],
  ["收益３－５％", "５％"], ["收益1²%", "收益1²%"], ["第⑫年", "第⑫年"],
  ["收益１２％", "收益12%"], ["最高收益１２％", "１２％"], ["收益１２％", "收益１３％"]])
("rejects unverified text from %s → %s", async (source, text) => {
  const result = await render(post(input(source, text)));
  expect(result.status).toBe(422);
  expect(await result.json()).toEqual({ code: "UNVERIFIED_FACT" });
  expect(native.health).not.toHaveBeenCalled();
  expect(native.render).not.toHaveBeenCalled();
});

it.each([["guarantee: ０．０％", "guarantee: ０．０％"], ["Growth 10%", "10%"],
  ["Growth 1.0%", "1.0%"], ["guarantee: ０．１０％", "０．１０％"]])
("preserves the exact composition name and permits %s → %s", async (source, text) => {
  const payload = { ...input(source, text), compName: " 中文 - Main 01 " };
  const response = await render(post(payload));
  expect(response.status).toBe(202);
  const { jobId } = await response.json();
  const job = native.jobs.get(jobId)!;
  try {
    expect(native.render).toHaveBeenCalledWith(job, payload);
  } finally { await native.jobs.discard(job); }
});

it("rejects scripts, unrecognized bindings, output overrides and disguised overlay inputs", async () => {
  for (const extra of [{ compName: '");alert(1);//' }, { font: "bad\n#include" }, { output: templatePath },
    { bindings: { "media:3": { kind: "footage", file: templatePath } } }, { mode: "overlay" },
    { mode: "overlay", sourceVideoPath: templatePath }, { hide: [1, -2] }]) {
    expect((await render(post({ ...input(), ...extra }))).status).toBe(400);
  }
  expect(native.render).not.toHaveBeenCalled();
});

it("accepts complete full-width cues and only serves the reserved artifact", async () => {
  const response = await render(post(input()));
  expect(response.status).toBe(202);
  const { jobId } = await response.json();
  const job = native.jobs.get(jobId)!;
  try {
    expect(native.render).toHaveBeenCalledWith(job, input());
    expect((await read(new Request(base + "render?jobId=../x"))).status).toBe(404);
    job.file = join(job.dir, "alpha.mov");
    await writeFile(job.file, "test");
    job.status = "done";
    const metadata = await (await read(new Request(base + "render?jobId=" + jobId))).json();
    expect(metadata.bytes).toBe(4);
    expect(JSON.stringify(metadata)).not.toContain(job.dir);
    const download = await read(new Request(new URL(metadata.download, base)));
    expect(download.headers.get("Content-Type")).toBe("video/quicktime");
    expect(await download.text()).toBe("test");
  } finally { await native.jobs.discard(job); }
});

it("binds a numeric control and produces an MP4 attachment for overlay jobs", async () => {
  const sourceVideoPath = join(dir, "source.mp4");
  await writeFile(sourceVideoPath, "0000ftypisom");
  const payload = { ...input("12"), sourceVideoPath, mode: "overlay", font: "HarmonyOS Sans SC",
    bindings: { "essential:8:3:1.2": { kind: "number", cue: 0, text: "12" } } };
  expect((await render(post({ ...payload, cues: ["最高12%"] }))).status).toBe(422);
  const response = await render(post(payload));
  expect(response.status).toBe(202);
  const { jobId } = await response.json();
  const job = native.jobs.get(jobId)!;
  try {
    expect(native.render).toHaveBeenCalledWith(job, payload);
    job.file = join(job.dir, "overlay.mp4");
    await writeFile(job.file, "output");
    job.status = "done";
    const download = await read(new Request(base + "render?jobId=" + jobId + "&download=1"));
    expect(download.headers.get("content-type")).toBe("video/mp4");
    expect(await download.text()).toBe("output");
  } finally { await native.jobs.discard(job); }
});
