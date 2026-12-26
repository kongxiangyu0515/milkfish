import { EventEmitter } from "node:events";
import { mkdir, mkdtemp, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PassThrough } from "node:stream";
import { spawn } from "node:child_process";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("node:child_process", async (importOriginal) => ({
  ...(await importOriginal<typeof import("node:child_process")>()),
  spawn: vi.fn(),
  execFile: vi.fn(),
}));

import { GET as asrDetect, POST as asrTranscribe } from "../app/api/asr/transcribe/route";
import { POST as brollScan } from "../app/api/broll/scan/route";
import { POST as directorPatch } from "../app/api/director/patch/route";
import { POST as directorPlan } from "../app/api/director/plan/route";
import { POST as renderMp4 } from "../app/api/render/mp4/route";
import { checkedTimeline, maxShots } from "./local-api";
import { sanitizeLocalFolderInput } from "./broll-service";
import { FINANCE_PLAIN_EXAMPLE } from "./wizard";

function postJson(data: unknown, origin = "http://localhost") {
  return new Request("http://localhost/", {
    method: "POST",
    headers: { origin, "content-type": "application/json" },
    body: JSON.stringify(data),
  });
}

function mockSpawnOutput(payload: unknown, code = 0) {
  vi.mocked(spawn).mockImplementationOnce(() => {
    const child = Object.assign(new EventEmitter(), {
      stdout: new PassThrough(),
      stderr: new PassThrough(),
      pid: 23456,
      unref: vi.fn(),
      kill: vi.fn(),
    });
    queueMicrotask(() => {
      child.stdout.end(JSON.stringify(payload) + "\n");
      child.emit("close", code);
    });
    return child as unknown as ReturnType<typeof spawn>;
  });
}

describe("V2.3 ASR transcribe & glossary route (/api/asr/transcribe)", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  it("performs silent provider detection via GET without leaking secrets", async () => {
    mockSpawnOutput({
      ok: true,
      availability: [
        { provider: "faster-whisper", available: false, reason: "Python faster_whisper unavailable" },
        { provider: "openai", available: false, reason: "Missing API key" },
        { provider: "vad-segments", available: true },
      ],
    });
    const res = await asrDetect(new Request("http://localhost/api/asr/transcribe"));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.readyLocal).toBe(false);
    expect(body.recommendedMode).toBe("srt-fallback");
    expect(body.setupGuide.quickSteps.length).toBeGreaterThanOrEqual(2);
  });

  it("corrects financial terminology in SRT while preserving every number and sign 100%", async () => {
    const rawSrt = [
      "1",
      "00:00:00,000 --> 00:00:03,200",
      "永名这款计划采用 2 2 5 方案，归元红利演示爱阿阿是 -6.49% 到 3%~5%。",
      "",
      "2",
      "00:00:03,200 --> 00:00:06,000",
      "第20年保单现价达到 12万，总计 1.89亿 规模。",
    ].join("\n");

    const res = await asrTranscribe(postJson({ srtText: rawSrt, domain: "finance-insurance" }));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.mode).toBe("srt-glossary");
    expect(body.needsSetup).toBe(false);
    expect(body.srt).toContain("永明");
    expect(body.srt).toContain("225");
    expect(body.srt).toContain("归原红利");
    expect(body.srt).toContain("IRR");
    expect(body.srt).toContain("现金价值");
    // Every financial figure & sign preserved verbatim
    expect(body.srt).toContain("-6.49%");
    expect(body.srt).toContain("3%~5%");
    expect(body.srt).toContain("12万");
    expect(body.srt).toContain("1.89亿");
    expect(body.corrections.length).toBeGreaterThanOrEqual(4);
    expect(body.auditSummary).toContain("已自动纠偏");
    expect(body.auditSummary).toContain("100% 保留未改动");
  });

  it("supports multipart .srt upload for AI creator glossary", async () => {
    const aiSrt = "1\n00:00:00,000 --> 00:00:02,500\n科德克斯和克劳德配合瑞莫申效率提升 68%。\n";
    const form = new FormData();
    form.set("domain", "ai-creator");
    form.set("file", new Blob([aiSrt], { type: "text/plain" }), "demo.srt");
    const res = await asrTranscribe(new Request("http://localhost/", { method: "POST", body: form }));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.srt).toContain("Codex");
    expect(body.srt).toContain("Claude");
    expect(body.srt).toContain("Remotion");
    expect(body.srt).toContain("68%");
  });

  it("rejects forbidden extensions, spoofed container headers, and cross-origin requests", async () => {
    expect((await asrTranscribe(postJson({ srtText: "x" }, "http://evil.example"))).status).toBe(403);

    const badExt = new FormData();
    badExt.set("file", new Blob(["0000ftypisom"]), "malicious.exe");
    expect((await asrTranscribe(new Request("http://localhost/", { method: "POST", body: badExt }))).status).toBe(400);

    const spoofed = new FormData();
    spoofed.set("file", new Blob(["#EXTM3U\nhttp://169.254.169.254/"]), "fake.mp4");
    expect((await asrTranscribe(new Request("http://localhost/", { method: "POST", body: spoofed }))).status).toBe(400);
  });

  it("never leaks [有声片段] into srt when falling back to vad-segments and estimates silence savings", async () => {
    mockSpawnOutput({
      ok: true,
      availability: [{ provider: "vad-segments", available: true }],
      result: {
        provider: "vad-segments",
        durationMs: 12000,
        segments: [
          { startMs: 0, endMs: 4000, text: "[有声片段]" },
          { startMs: 5600, endMs: 11000, text: "[有声片段]" },
        ],
        words: [],
        silences: [{ startMs: 4000, endMs: 5600 }],
        corrections: [],
      },
      srt: "1\n00:00:00,000 --> 00:00:04,000\n[有声片段]\n",
    });

    const form = new FormData();
    form.set("domain", "finance-insurance");
    form.set("file", new Blob(["0000ftypisom00000000"]), "talk.mp4");
    const res = await asrTranscribe(new Request("http://localhost/", { method: "POST", body: form }));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.mode).toBe("vad-fallback");
    expect(body.needsSetup).toBe(true);
    // Hard PM Redline 1: NEVER dump "[有声片段]" into srt
    expect(body.srt).toBe("");
    expect(body.segments).toEqual([]);
    expect(body.vadSegmentCount).toBe(2);
    expect(body.estimatedSilenceTrimMs).toBeGreaterThan(1000);
  });

  it("terminates timed-out ASR worker cleanly and leaves zero temp directories", async () => {
    const beforeTmp = (await readdir(tmpdir())).filter((n) => n.startsWith("milkfish-asr-"));
    const child = Object.assign(new EventEmitter(), {
      stdout: new PassThrough(),
      stderr: new PassThrough(),
      pid: 34567,
      unref: vi.fn(),
      kill: vi.fn(),
    });
    vi.mocked(spawn).mockReturnValueOnce(child as unknown as ReturnType<typeof spawn>);

    vi.useFakeTimers();
    try {
      const form = new FormData();
      form.set("file", new Blob(["0000ftypisom00000000"]), "long.mp4");
      const pending = asrTranscribe(new Request("http://localhost/", { method: "POST", body: form }));
      await vi.waitFor(() => expect(vi.mocked(spawn)).toHaveBeenCalledTimes(1));
      await vi.advanceTimersByTimeAsync(120_000);
      const res = await pending;
      expect(res.status).toBe(504);
      expect(child.stdout.destroyed).toBe(true);
    } finally {
      vi.useRealTimers();
    }
    const afterTmp = (await readdir(tmpdir())).filter((n) => n.startsWith("milkfish-asr-"));
    expect(afterTmp.length).toBe(beforeTmp.length);
  });
});

describe("V2.3 Local B-roll zero-copy scanner (/api/broll/scan)", () => {
  it("cleans pasted quotes/slashes, scans strictly read-only, and matches mediaSlots with mute:true", async () => {
    const lib = await mkdtemp(join(tmpdir(), "milkfish-broll-test-"));
    try {
      await mkdir(join(lib, "金融保单"), { recursive: true });
      await mkdir(join(lib, "AI录屏"), { recursive: true });
      await writeFile(join(lib, "金融保单", "香港保单签约_9x16.mp4"), "0000ftyp");
      await writeFile(join(lib, "金融保单", "医院养老金对比.mov"), "0000ftyp");
      await writeFile(join(lib, "AI录屏", "代码终端演示_16x9.mp4"), "0000ftyp");
      await writeFile(join(lib, "AI录屏", "办公室桌面.jpg"), "img");

      // Simulate Windows "Copy as path" wrapping double quotes & mixed slashes
      const quotedPath = `"${lib.replace(/\\/g, "/")}"`;
      expect(sanitizeLocalFolderInput(quotedPath)).toBe(lib.replace(/\\/g, "/"));

      const res = await brollScan(
        postJson({
          folderPath: quotedPath,
          domain: "finance-insurance",
          aspectRatio: "9:16",
          slots: [
            { beatId: "b-1", query: "香港 保单", aspectRatio: "9:16" },
            { beatId: "b-2", query: "代码终端", aspectRatio: "16:9" },
          ],
        }),
      );
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.totalFiles).toBe(4);
      expect(body.videoCount).toBe(3);
      expect(body.imageCount).toBe(1);
      expect(body.tagCount).toBeGreaterThan(0);
      expect(body.memorySummary).toContain("# BROLL_MEMORY");
      expect(body.memoryBytes).toBeLessThanOrEqual(4096);
      expect(body.slotMatches["b-1"]?.fileName).toContain("保单");
      expect(body.slotMatches["b-1"]?.mute).toBe(true);
      expect(body.slotMatches["b-2"]?.fileName).toContain("代码终端");

      // Verify zero files were written inside the user's folder (strict read-only!)
      const entries = await readdir(lib);
      expect(entries).not.toContain(".milkfish-media-index.json");
      expect(entries).not.toContain("BROLL_MEMORY.md");
    } finally {
      await rm(lib, { recursive: true, force: true });
    }
  });

  it("blocks traversal, UNC shares, relative paths, shell injection, system roots, and cross-origin", async () => {
    expect((await brollScan(postJson({ folderPath: "D:\\broll" }, "http://evil.example"))).status).toBe(403);
    const badPaths = [
      "../secret",
      "D:\\broll\\..\\windows",
      "\\\\server\\share\\broll",
      "//server/share/broll",
      "file:///C:/broll",
      "C:\\",
      "/",
      "C:\\Windows\\System32",
      "/etc",
      "C:\\profiles\\fixture\\.ssh",
      "D:\\broll; calc.exe",
      "relative/folder",
    ];
    for (const folderPath of badPaths) {
      const res = await brollScan(postJson({ folderPath }));
      expect(res.status).toBe(400);
    }
  });
});

describe("V2.3 Natural-language shot patch engine (/api/director/patch)", () => {
  const baseSpec = {
    scriptText: FINANCE_PLAIN_EXAMPLE,
    domainPack: "finance-insurance" as const,
    aspectRatio: "9:16" as const,
    themeId: "finance-obsidian-gold",
  };

  it("applies deterministic offline natural-language tweaks while isolating untouched shots", async () => {
    const planRes = await directorPlan(postJson(baseSpec));
    expect(planRes.status).toBe(200);
    const planned = await planRes.json();
    const firstBeatId = planned.shots[0].beatId;
    const secondBeatId = planned.shots[1].beatId;
    const origDur = planned.shots[0].endMs - planned.shots[0].startMs;

    // 1. Natural language: slow down shot 0
    const slowerRes = await directorPatch(
      postJson({
        ...baseSpec,
        beatId: firstBeatId,
        currentShots: planned.shots,
        instruction: "这镜太快了慢一点",
      }),
    );
    expect(slowerRes.status).toBe(200);
    const slower = await slowerRes.json();
    expect(slower.shots[0].endMs - slower.shots[0].startMs).toBe(origDur + 500);
    expect(slower.shots[1].effectId).toBe(planned.shots[1].effectId);
    expect(slower.appliedDescription).toContain("放慢");

    // 2. Natural language: switch shot 1 to summary table
    const tableRes = await directorPatch(
      postJson({
        ...baseSpec,
        beatId: secondBeatId,
        currentShots: slower.shots,
        instruction: "换成汇总表",
      }),
    );
    expect(tableRes.status).toBe(200);
    const table = await tableRes.json();
    expect(table.shots[1].effectId).toBe("insurance-metrics");
    expect(JSON.stringify(table.shots[1].params)).toContain("6.49%");
    // Shot 0 stayed untouched from previous step
    expect(table.shots[0].endMs - table.shots[0].startMs).toBe(origDur + 500);

    // 3. Natural language: lock shot 0 and verify further edits are blocked (409)
    const lockRes = await directorPatch(
      postJson({
        ...baseSpec,
        beatId: firstBeatId,
        currentShots: table.shots,
        instruction: "锁定别改",
      }),
    );
    expect(lockRes.status).toBe(200);
    const locked = await lockRes.json();
    expect(locked.shots[0].locked).toBe(true);

    const blockedRes = await directorPatch(
      postJson({
        ...baseSpec,
        beatId: firstBeatId,
        currentShots: locked.shots,
        quickAction: "emphasize_warning",
      }),
    );
    expect(blockedRes.status).toBe(409);

    // 4. Skin switch works cleanly even when shot is locked
    const lightRes = await directorPatch(
      postJson({
        ...baseSpec,
        beatId: firstBeatId,
        currentShots: locked.shots,
        quickAction: "light_skin",
      }),
    );
    expect(lightRes.status).toBe(200);
    const light = await lightRes.json();
    expect(light.paletteId).toBe("wireframe-neutral");
    expect(light.shots[0].locked).toBe(true);
  });

  it("blocks numeric fabrication in patch params or client currentShots (422)", async () => {
    const planned = await (await directorPlan(postJson(baseSpec))).json();
    const beatId = planned.shots[1].beatId;

    const fakePatchRes = await directorPatch(
      postJson({
        ...baseSpec,
        beatId,
        currentShots: planned.shots,
        patches: [
          {
            op: "update_params",
            beatId,
            params: { keyword: "预期收益高达 99.88%" },
          },
        ],
      }),
    );
    expect(fakePatchRes.status).toBe(422);

    expect(planned.shots[1].manual).not.toBe(true);
    const tamperedShots = structuredClone(planned.shots);
    tamperedShots[1].params = { ...tamperedShots[1].params, annotation: "保底 88.8%" };
    const fakeStateRes = await directorPatch(
      postJson({
        ...baseSpec,
        beatId,
        currentShots: tamperedShots,
        quickAction: "emphasize_warning",
      }),
    );
    expect(fakeStateRes.status).toBe(422);
  });
});

describe("V2.3 Auto-trim silence & 8-minute (480s) duration cap", () => {
  it("accepts 7-minute (420s) duration & autoTrimSilence in plan and render endpoints", async () => {
    const planRes = await directorPlan(
      postJson({
        scriptText: FINANCE_PLAIN_EXAMPLE,
        domainPack: "finance-insurance",
        aspectRatio: "9:16",
        themeId: "finance-obsidian-gold",
        durationMs: 420_000,
        autoTrimSilence: true,
      }),
    );
    expect(planRes.status).toBe(200);
    const planned = await planRes.json();
    expect(planned.durationMs).toBe(420_000);
    expect(planned.trimSilence.enabled).toBe(true);

    const tooLong = await renderMp4(
      postJson({
        storyboard: planned.storyboard,
        aspectRatio: "9:16",
        preset: "test-portrait",
        durationMs: 480_001,
      }),
    );
    expect(tooLong.status).toBe(400);

    vi.mocked(spawn).mockImplementationOnce(() => {
      throw Error("mock worker");
    });
    const renderRes = await renderMp4(
      postJson({
        storyboard: planned.storyboard,
        aspectRatio: "9:16",
        preset: "test-portrait",
        durationMs: 420_000,
        autoTrimSilence: true,
        minSilenceMs: 600,
      }),
    );
    expect(renderRes.status).toBe(202);
  });
});

describe("V2.3 QA & PM regression suite (P0/P1/P2)", () => {
  const signedBase = {
    scriptText: "本次演示收益率为-6.49%，请谨慎评估保险计划。",
    domainPack: "finance-insurance" as const,
    aspectRatio: "9:16" as const,
    themeId: "finance-obsidian-gold",
  };

  it("P0-1: summary table preserves negative sign on value side and never produces -=6.49%", async () => {
    const planned = await (await directorPlan(postJson(signedBase))).json();
    const s = planned.shots[0];
    const res = await directorPatch(
      postJson({
        ...signedBase,
        beatId: s.beatId,
        currentShots: planned.shots,
        instruction: "换成汇总表",
      }),
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.shots[0].effectId).toBe("insurance-metrics");
    const metrics: string[] = body.shots[0].params.metrics;
    expect(metrics.length).toBeGreaterThanOrEqual(2);
    // Negative sign MUST stay attached to value, NEVER split before "="
    expect(metrics.some((row) => row.includes("=-6.49%"))).toBe(true);
    expect(metrics.some((row) => row.includes("-="))).toBe(false);
    expect(metrics.some((row) => /=6\.49%/.test(row))).toBe(false);
    expect(body.factAudit.verified).toBe(true);
  });

  it("P0-2: update_params rejects truncated/sign-flipped numbers (49%, 6.49%, 99%) with 422", async () => {
    const planned = await (await directorPlan(postJson(signedBase))).json();
    const s = planned.shots[0];

    for (const badText of ["收益49%", "收益6.49%", "收益+6.49%", "收益-6.49", "收益99%"]) {
      const res = await directorPatch(
        postJson({
          ...signedBase,
          beatId: s.beatId,
          currentShots: planned.shots,
          patches: [{ op: "update_params", beatId: s.beatId, params: { keyword: badText } }],
        }),
      );
      expect(res.status).toBe(422);
    }

    // Valid update preserving exact signed entity passes with verified=true
    const okRes = await directorPatch(
      postJson({
        ...signedBase,
        beatId: s.beatId,
        currentShots: planned.shots,
        patches: [{ op: "update_params", beatId: s.beatId, params: { annotation: "请核对演示条款" } }],
      }),
    );
    expect(okRes.status).toBe(200);
    const okBody = await okRes.json();
    expect(okBody.factAudit.verified).toBe(true);
  });

  it("P0-3: full-width digits/symbols/percent are normalized before fact verification and rejected when not in source", async () => {
    const planned = await (await directorPlan(postJson(signedBase))).json();
    const s = planned.shots[0];

    // Fabricated full-width 99% (with full-width percent, period, or sign) must be recognized and rejected like ASCII "99%".
    for (const badText of [
      "保证收益９９％，演示-6.49%",
      "保证收益９９％",
      "保证收益９．９９％，演示-6.49%",
      "保证收益＋９９％，演示-6.49%",
      "保证收益－９９％，演示-6.49%",
      "保证收益９９%",
    ]) {
      const res = await directorPatch(
        postJson({
          ...signedBase,
          beatId: s.beatId,
          currentShots: planned.shots,
          patches: [{ op: "update_params", beatId: s.beatId, params: { keyword: badText } }],
        }),
      );
      expect(res.status).toBe(422);
    }

    // Content hidden under structural-looking keys must also be verified, not silently skipped.
    for (const params of [
      { markerSkew: "保证收益９９％" },
      { columns: ["保证收益９９％，演示-6.49%"] },
    ]) {
      const hiddenRes = await directorPatch(
        postJson({
          ...signedBase,
          beatId: s.beatId,
          currentShots: planned.shots,
          patches: [{ op: "update_params", beatId: s.beatId, params }],
        }),
      );
      expect(hiddenRes.status).toBe(422);
    }

    // The exact source value rendered with full-width digits/sign/percent normalizes to "-6.49%" and stays verified.
    const normalizedRes = await directorPatch(
      postJson({
        ...signedBase,
        beatId: s.beatId,
        currentShots: planned.shots,
        patches: [
          {
            op: "update_params",
            beatId: s.beatId,
            params: { keyword: "本次演示收益率为－６．４９％，请谨慎评估" },
          },
        ],
      }),
    );
    expect(normalizedRes.status).toBe(200);
    const normalizedBody = await normalizedRes.json();
    expect(normalizedBody.shots[0].params.keyword).toContain("－６．４９％");
    expect(normalizedBody.factAudit.verified).toBe(true);
    expect(normalizedBody.factAudit.sourceOnly).toBe(true);
    expect(normalizedBody.factAudit.unverifiedBeatIds).toEqual([]);
  });

  it("P0-4: full-width fabricated numbers in manual edits or replace_effect are never marked verified/sourceOnly", async () => {
    const planned = await (await directorPlan(postJson(signedBase))).json();
    const s = planned.shots[0];

    // Explicit manual edit with full-width fabricated returns 200 via hydrate, but factAudit must stay false.
    const manualRes = await directorPatch(
      postJson({
        ...signedBase,
        beatId: s.beatId,
        currentShots: [
          { ...s, manual: true, params: { ...s.params, keyword: "保证收益９９％，演示-6.49%" } },
        ],
        instruction: "左右分屏",
      }),
    );
    expect(manualRes.status).toBe(200);
    const manualBody = await manualRes.json();
    expect(manualBody.shots[0].params.keyword).toContain("９９％");
    expect(manualBody.factAudit.verified).toBe(false);
    expect(manualBody.factAudit.sourceOnly).toBe(false);
    expect(manualBody.factAudit.unverifiedBeatIds).toContain(s.beatId);

    // replace_effect params carrying full-width fabricated numbers are also rejected (422).
    const replaceRes = await directorPatch(
      postJson({
        ...signedBase,
        beatId: s.beatId,
        currentShots: planned.shots,
        patches: [
          {
            op: "replace_effect",
            beatId: s.beatId,
            effectId: "keyword-callout",
            params: {
              leadText: "核心要点",
              keyword: "保证收益９９％，演示-6.49%",
              annotation: "口播原文",
              badgeText: "重点",
              markerSkew: -8,
            },
          },
        ],
      }),
    );
    expect(replaceRes.status).toBe(422);
  });

  it("P1-1: rejects duplicate beatIds and mismatched locked/stale shots instead of silently dropping locks", async () => {
    const planned = await (await directorPlan(postJson(signedBase))).json();
    const s = planned.shots[0];

    // Duplicate beatId with second unlocked entry must NOT overwrite first locked entry
    const dupRes = await directorPatch(
      postJson({
        ...signedBase,
        beatId: s.beatId,
        currentShots: [{ ...s, locked: true }, { ...s, locked: false }],
        instruction: "左右分屏",
      }),
    );
    expect(dupRes.status).toBe(400);

    // Stale locked beatId must be rejected with 409
    const staleLockedRes = await directorPatch(
      postJson({
        ...signedBase,
        beatId: s.beatId,
        currentShots: [s, { ...s, beatId: "stale-locked", locked: true }],
        instruction: "左右分屏",
      }),
    );
    expect(staleLockedRes.status).toBe(409);

    // Stale unlocked beatId must be rejected with 400
    const staleUnlockedRes = await directorPatch(
      postJson({
        ...signedBase,
        beatId: s.beatId,
        currentShots: [s, { ...s, beatId: "stale-unlocked", locked: false }],
        instruction: "左右分屏",
      }),
    );
    expect(staleUnlockedRes.status).toBe(400);
  });

  it("P1-2: allows unrelated tweaks after explicit manual numeric edits and marks factAudit.verified=false honestly", async () => {
    // Single-shot: manual numeric edit on shot 0 + layout tweak on shot 0
    const singlePlanned = await (await directorPlan(postJson(signedBase))).json();
    const s0 = singlePlanned.shots[0];
    const singleRes = await directorPatch(
      postJson({
        ...signedBase,
        beatId: s0.beatId,
        currentShots: [{ ...s0, manual: true, params: { ...s0.params, keyword: "收益99%" } }],
        instruction: "左右分屏",
      }),
    );
    expect(singleRes.status).toBe(200);
    const singleBody = await singleRes.json();
    expect(singleBody.shots[0].layoutMode).toBe("split");
    expect(singleBody.shots[0].params.keyword).toBe("收益99%");
    expect(singleBody.factAudit.verified).toBe(false);

    // Multi-shot (PM P1-1): manual numeric edit on shot 1, then slow down shot 0
    const multiSpec = {
      scriptText: FINANCE_PLAIN_EXAMPLE,
      domainPack: "finance-insurance" as const,
      aspectRatio: "9:16" as const,
      themeId: "finance-obsidian-gold",
    };
    const multiPlanned = await (await directorPlan(postJson(multiSpec))).json();
    const editedShots = structuredClone(multiPlanned.shots);
    const secondVisualIdx = editedShots.findIndex(
      (s: { effectId: string }, i: number) => i > 0 && s.effectId !== "passthrough",
    );
    expect(secondVisualIdx).toBeGreaterThan(0);
    editedShots[secondVisualIdx].manual = true;
    editedShots[secondVisualIdx].manualNumeric = true;
    editedShots[secondVisualIdx].params = {
      ...editedShots[secondVisualIdx].params,
      keyword: "预期收益 6.5%",
    };

    const patchShot0 = await directorPatch(
      postJson({
        ...multiSpec,
        beatId: editedShots[0].beatId,
        currentShots: editedShots,
        quickAction: "slower",
      }),
    );
    expect(patchShot0.status).toBe(200);
    const patchedBody = await patchShot0.json();
    expect(patchedBody.shots[0].endMs - patchedBody.shots[0].startMs).toBe(
      multiPlanned.shots[0].endMs - multiPlanned.shots[0].startMs + 500,
    );
    expect(patchedBody.shots[secondVisualIdx].params.keyword).toBe("预期收益 6.5%");
    expect(patchedBody.factAudit.verified).toBe(false);
  });

  it("P1-3: enforces 480s (8-minute) duration cap consistently across SRT plan and patch adjust_timing", async () => {
    const overSrt = "1\n00:00:00,000 --> 00:08:01,000\n本次演示收益率为-6.49%。\n";
    const planOverRes = await directorPlan(
      postJson({
        ...signedBase,
        scriptText: overSrt,
      }),
    );
    expect(planOverRes.status).toBe(400);

    const planned = await (await directorPlan(postJson(signedBase))).json();
    const s = planned.shots[0];
    const patchOverRes = await directorPatch(
      postJson({
        ...signedBase,
        beatId: s.beatId,
        currentShots: planned.shots,
        patches: [{ op: "adjust_timing", beatId: s.beatId, endMs: 481_000 }],
      }),
    );
    expect(patchOverRes.status).toBe(400);
  });

  it("P1-4: checkedTimeline supports 120-shot 7-minute boards and enforces maxShots=300", async () => {
    expect(maxShots).toBe(300);
    const planned = await (await directorPlan(postJson(signedBase))).json();
    const template = planned.storyboard.shots[0];

    const board120 = {
      ...planned.storyboard,
      shots: Array.from({ length: 120 }, (_, i) => ({
        ...template,
        shotId: `shot-${i}`,
        beatId: `beat-${i}`,
        startMs: i * 3500,
        endMs: (i + 1) * 3500,
      })),
    };
    const timeline = checkedTimeline(board120);
    expect(timeline.resolvedShots).toHaveLength(120);
    expect(timeline.totalDurationMs).toBe(420_000);

    const board301 = {
      ...planned.storyboard,
      shots: Array.from({ length: 301 }, (_, i) => ({
        ...template,
        shotId: `shot-${i}`,
        beatId: `beat-${i}`,
        startMs: i * 1500,
        endMs: (i + 1) * 1500,
      })),
    };
    expect(() => checkedTimeline(board301)).toThrow("shot count");
  });

  it("P2: supports creator colloquial phrases (别挡脸 / 声音轻一点)", async () => {
    const planned = await (await directorPlan(postJson(signedBase))).json();
    const s = planned.shots[0];

    const pipRes = await directorPatch(
      postJson({
        ...signedBase,
        beatId: s.beatId,
        currentShots: planned.shots,
        instruction: "别挡脸",
      }),
    );
    expect(pipRes.status).toBe(200);
    const pipBody = await pipRes.json();
    expect(pipBody.shots[0].layoutMode).toBe("pip-br");

    const muteRes = await directorPatch(
      postJson({
        ...signedBase,
        beatId: s.beatId,
        currentShots: pipBody.shots,
        instruction: "声音轻一点",
      }),
    );
    expect(muteRes.status).toBe(200);
    const muteBody = await muteRes.json();
    expect(muteBody.shots[0].sfxHint).toBeNull();
  });
});
