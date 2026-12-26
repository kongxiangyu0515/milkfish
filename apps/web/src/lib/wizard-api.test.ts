import { describe, expect, it, vi } from "vitest";
import { PassThrough } from "node:stream";
import { EventEmitter } from "node:events";
import { execFile, spawn } from "node:child_process";

vi.mock("node:child_process", async importOriginal => ({
  ...await importOriginal<typeof import("node:child_process")>(),
  spawn: vi.fn(), execFile: vi.fn(),
}));
import { guard, jsonLimit, maxShots, multipartLimit, videoLimit } from "./local-api";
import { POST as direct } from "../app/api/director/plan/route";
import { POST as dryRun } from "../app/api/jianying/plan/route";
import { GET, POST as render } from "../app/api/render/mp4/route";
import { AI_CREATOR_EXAMPLE, FINANCE_PLAIN_EXAMPLE, SRT_EXAMPLE } from "./wizard";

function post(data: unknown, origin = "http://localhost") {
  return new Request("http://localhost/", {
    method: "POST", headers: { origin, "content-type": "application/json" }, body: JSON.stringify(data),
  });
}

const spec = { scriptText: FINANCE_PLAIN_EXAMPLE, domainPack: "finance-insurance",
  aspectRatio: "9:16", themeId: "finance-obsidian-gold" };

describe("local director", () => {
  it.each([
    ["finance-insurance", FINANCE_PLAIN_EXAMPLE],
    ["ai-creator", AI_CREATOR_EXAMPLE],
    ["general-knowledge", SRT_EXAMPLE],
  ])("directs %s from the original prose or timed captions", async (domainPack, scriptText) => {
    const response = await direct(post({ ...spec, domainPack, scriptText }));
    expect(response.status).toBe(200);
    const { summary, storyboard, factAudit } = await response.json();
    expect(summary.domainPack).toBe(domainPack);
    expect(storyboard.shots.length).toBeGreaterThan(0);
    expect(storyboard.paletteId).toBe("noir-amber");
    expect(factAudit.sourceOnly).toBe(true);
    for (const fact of factAudit.facts) expect(scriptText).toContain(fact.raw);
  });

  it("suppresses celebratory sound even when a projection is manually locked", async () => {
    const { shots } = await (await direct(post(spec))).json();
    const beatId = shots[0].beatId;
    const patches = [{ beatId, op: "set_sfx", sfxHint: "ding" }, { beatId, op: "lock_shot" }];
    const locked = await (await direct(post({ ...spec, patches }))).json();
    expect(locked.shots[0]).toMatchObject({ locked: true, sfxHint: null });
  });

  it("preserves locked direction, rejects edits through locks and never takes financial values from the client", async () => {
    const neutral = { ...spec, scriptText: FINANCE_PLAIN_EXAMPLE.replace("港险演示表", "港险资料") };
    const { shots } = await (await direct(post(neutral))).json();
    const beatId = shots[0].beatId;
    const patches = [{ beatId, op: "set_layout", layoutMode: "pip-bl" },
      { beatId, op: "set_sfx", sfxHint: "ding" }, { beatId, op: "lock_shot" }];
    const locked = await (await direct(post({ ...neutral, patches }))).json();
    expect(locked.shots[0]).toMatchObject({ locked: true, layoutMode: "pip-bl", sfxHint: "ding" });
    const existingShots = structuredClone(locked.shots);
    existingShots[0].params = { rate: "99.987%" };
    existingShots[0].entities = [{ raw: "99.987%" }];
    const again = await (await direct(post({ ...neutral, existingShots }))).json();
    expect(again.shots[0]).toEqual(locked.shots[0]);
    expect(JSON.stringify(again)).not.toContain("99.987%");
    expect((await direct(post({ ...neutral, existingShots, patches }))).status).toBe(400);
  });

  it("rejects bad domains, blank scripts, malformed captions, untrusted origins and unknown patches", async () => {
    for (const invalid of [{ domainPack: "any" }, { scriptText: " " }, { scriptText: "1 --> huh" },
      { patches: [{ beatId: "x", op: "eval" }] }])
      expect((await direct(post({ ...spec, ...invalid }))).status).toBe(400);
    expect((await direct(post(spec, "http://elsewhere"))).status).toBe(403);
  });
});

describe("render endpoint", () => {
  it("reports a worker launch error without leaking paths or leaving the queue blocked", async () => {
    const { storyboard } = await (await direct(post(spec))).json();
    for (let attempt = 0; attempt < 2; attempt++) {
      vi.mocked(spawn).mockImplementationOnce(() => { throw Error("private local path"); });
      const response = await render(post({ storyboard, aspectRatio: "9:16", preset: "test-portrait" }));
      expect(response.status).toBe(202);
      const { jobId } = await response.json();
      const endpoint = "http://localhost/?jobId=" + jobId;
      await vi.waitFor(async () => {
        const result = await (await GET(new Request(endpoint))).json();
        expect(result.status).toBe("error");
        expect(result.stage).toContain("合成失败");
        expect(result.stage).not.toContain("private");
      });
      expect((await GET(new Request(endpoint + "&download=1"))).status).toBe(409);
    }
  });

  it("rejects traversal, external locations, overrides, shell fragments and invalid boards", async () => {
    const { storyboard } = await (await direct(post(spec))).json();
    const data = { storyboard, aspectRatio: "9:16" };
    for (const sourceVideoPath of ["../secret.mp4", "..\\secret.mp4", "\\\\server\\video.mp4",
      "C:\\Windows\\video.mp4", "a.mp4; calc.exe", "https://remote/video.mp4", "clip.mp4:stream.mp4"])
      expect((await render(post({ ...data, sourceVideoPath }))).status).toBe(400);
    const demo = { ...data, preset: "test-portrait" };
    for (const invalid of [{ outputPath: "../escape.mp4" }, { sourceVideoPath: "original.mp4" },
      { storyboard: {} }, { durationMs: 480001 }, { aspectRatio: "1:1" }, { icons: { x: "unchecked" } }])
      expect((await render(post({ ...demo, ...invalid }))).status).toBe(400);
    expect((await render(post(data))).status).toBe(400);
    expect((await GET(new Request("http://localhost/?jobId=../video&download=1"))).status).toBe(404);
  });
});

describe("Jianying safety preflight", () => {
  it("executes the real simulator and reports unverified placeholder media", async () => {
    const { storyboard } = await (await direct(post(spec))).json();
    const data = { storyboard, draftTitle: "分镜预演" };
    const response = await dryRun(post(data));
    expect(response.status).toBe(200);
    const report = await response.json();
    expect(report).toMatchObject({ driver: "dry-run", mediaVerified: false });
    expect(report.steps.length).toBeGreaterThan(0);
    expect(report.steps[0].status).toBe("simulated");
    for (const invalid of [{ draftTitle: "" }, { storyboard: null }, { mainVideoPath: "\\\\host\\asset.mp4" },
      { driver: "desktop" }]) expect((await dryRun(post({ ...data, ...invalid }))).status).toBe(400);
  });
});

describe("request size boundaries", () => {
  it("checks actual bytes even without a length, and rejects malformed or conflicting headers", async () => {
    for (const handler of [direct, dryRun, render]) {
      for (const length of ["", "-1", "1e2", "5.6", "NaN", "12,12"]) {
        const request = post(spec);
        request.headers.set("content-length", length);
        expect((await handler(request)).status).toBe(400);
      }
      for (const length of [undefined, "2"]) {
        const request = post("测".repeat(Math.ceil(jsonLimit / 3)));
        if (length) request.headers.set("content-length", length);
        else request.headers.set("transfer-encoding", "chunked");
        expect((await handler(request)).status).toBe(413);
      }
    }
    const request = post(spec);
    request.headers.set("content-type", "Application/JSON ; Charset=UTF-8");
    request.headers.set("transfer-encoding", "chunked");
    expect((await direct(request)).status).toBe(200);
    request.headers.set("content-length", "1");
    expect(guard(request)?.status).toBe(400);
  });

  it("reserves space for metadata beyond the video limit", () => {
    const request = post({});
    request.headers.set("content-type", "Multipart/Form-Data ; boundary=XYZ");
    request.headers.set("content-length", String(videoLimit + 1024));
    expect(guard(request, true)).toBeUndefined();
    request.headers.set("content-length", String(multipartLimit + 1));
    expect(guard(request, true)?.status).toBe(413);
  });
});

describe("streaming and timeout recovery", () => {
  function upload(storyboard: unknown, name: string, bytes: BlobPart = "0000ftypisom") {
    const form = new FormData();
    form.set("request", JSON.stringify({ storyboard, aspectRatio: "9:16" }));
    form.set("video", new Blob([bytes], { type: "video/mp4" }), name);
    return new Request("http://localhost/", { method: "POST", body: form });
  }

  it("streams only allowlisted videos with valid container headers", async () => {
    const { storyboard } = await (await direct(post(spec))).json();
    for (const name of ["clip.bin", "clip.MKV", "clip.mp4.exe", "file", "a.heic"]) {
      const result = await render(upload(storyboard, name));
      expect(result.status).toBe(400);
      expect((await result.json()).error).toContain("WebM");
    }
    expect((await render(upload(storyboard, "file.mov", "#EXTM3U"))).status).toBe(400);
    for (const name of ["clip.MP4", "clip.mov", "clip.webm"]) {
      vi.mocked(spawn).mockImplementationOnce(() => { throw Error("worker"); });
      const request = upload(storyboard, name, name.endsWith("webm") ? new Uint8Array([26, 69, 223, 163]) : undefined);
      const parse = vi.spyOn(request, "formData");
      expect((await render(request)).status).toBe(202);
      expect(parse).not.toHaveBeenCalled();
    }
  });

  it("reserves the slot before parsing a stalled upload and releases it on timeout", async () => {
    vi.useFakeTimers();
    try {
      const stream = new ReadableStream({ start() {} });
      const req = new Request("http://localhost/", {
        method: "POST", headers: { "content-type": "multipart/form-data; boundary=stall" },
        body: stream, duplex: "half",
      } as RequestInit);
      const pending = render(req);
      expect((await render(post({}))).status).toBe(409);
      await vi.waitFor(() => expect(req.bodyUsed).toBe(true));
      await vi.advanceTimersByTimeAsync(120000);
      expect((await pending).status).toBe(408);
      expect((await render(post({}))).status).toBe(400);
    } finally { vi.useRealTimers(); }
  });

  it("terminates a hung process tree and frees the queue without waiting for close", async () => {
    const { storyboard } = await (await direct(post(spec))).json();
    const child = Object.assign(new EventEmitter(), {
      stdout: new PassThrough(), pid: 12345, unref: vi.fn(), kill: vi.fn(),
    });
    vi.mocked(spawn).mockReturnValueOnce(child as unknown as ReturnType<typeof spawn>);
    const kill = vi.spyOn(process, "kill").mockReturnValue(true);
    vi.useFakeTimers();
    try {
      const response = await render(post({ storyboard, aspectRatio: "9:16", preset: "test-portrait" }));
      const { jobId } = await response.json();
      const query = () => GET(new Request("http://localhost/?jobId=" + jobId));
      expect((await render(post({}))).status).toBe(409);
      await vi.advanceTimersByTimeAsync(600000);
      if (process.platform === "win32") expect(execFile).toHaveBeenCalledWith("taskkill.exe",
        ["/PID", "12345", "/T", "/F"], expect.any(Object), expect.any(Function));
      else expect(kill).toHaveBeenCalledWith(-12345, "SIGKILL");
      expect(child.stdout.destroyed).toBe(true);
      expect(await (await query()).json()).toMatchObject({ status: "error", stage: expect.stringContaining("超时") });
      expect((await render(post({}))).status).toBe(400);
      await vi.advanceTimersByTimeAsync(300000);
      expect((await query()).status).toBe(404);
    } finally { kill.mockRestore(); vi.useRealTimers(); }
  });
});

describe("dry-run limits and safety errors", () => {
  it("distinguishes unsafe actions from invalid input without revealing file paths", async () => {
    const { storyboard } = await (await direct(post(spec))).json();
    const result = await dryRun(post({ storyboard, draftTitle: "升级会员" }));
    expect(result.status).toBe(422);
    expect(await result.text()).not.toContain("source.mp4");
  });

  it("simulates a complete maxShots board and rejects exceeding maxShots", async () => {
    const { storyboard } = await (await direct(post(spec))).json();
    const template = storyboard.shots[0];
    storyboard.shots = Array.from({ length: maxShots + 1 }, (_, i) => ({
      ...template, shotId: "shot-" + i, beatId: "beat-" + i, startMs: i * 1500, endMs: (i + 1) * 1500,
    }));
    const simulate = () => dryRun(post({ storyboard, draftTitle: "长片预演" }));
    expect((await simulate()).status).toBe(400);
    storyboard.shots.pop();
    const response = await simulate();
    expect(response.status).toBe(200);
    expect((await response.json()).steps.length).toBeGreaterThan(maxShots * 4);
  });
});
