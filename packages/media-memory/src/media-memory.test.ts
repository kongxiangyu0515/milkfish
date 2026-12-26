import { execFile } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm, stat, symlink, unlink, utimes, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { promisify } from "node:util";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  BrollMemoryStore,
  DEFAULT_HOT_MEMORY_MAX_BYTES,
  DryRunProbe,
  FfmpegFrameProbe,
  HARD_MAX_PROBE_CANDIDATES,
  MediaMemoryLibrary,
  computeSampleTimestampsMs,
  createEmptyBrollMemory,
  extractPathSemantics,
  loadColdIndex,
  matchMediaSlot,
  parseBrollMemory,
  probeTopCandidates,
  resolveSafeLibraryPath,
  saveBrollMemory,
  saveColdIndex,
  scanMediaLibrary,
  serializeBrollMemory,
  type FrameProbeAdapter,
  type IndexedMediaItem,
  type ProbeInspectionResult,
} from "./index.js";

const execFileAsync = promisify(execFile);

async function createTempFile(root: string, relPath: string, content = "placeholder-bytes"): Promise<string> {
  const fullPath = join(root, ...relPath.split("/"));
  await mkdir(dirname(fullPath), { recursive: true });
  await writeFile(fullPath, content, "utf8");
  return fullPath;
}

async function createDirLink(target: string, linkPath: string): Promise<boolean> {
  try {
    await symlink(target, linkPath, process.platform === "win32" ? "junction" : "dir");
    return true;
  } catch {
    try {
      await symlink(target, linkPath, "dir");
      return true;
    } catch {
      return false;
    }
  }
}

describe("@milkfish/media-memory", () => {
  let workDir: string;
  let libraryDir: string;
  let stateDir: string;
  let outsideDir: string;

  beforeEach(async () => {
    workDir = await mkdtemp(join(tmpdir(), "milkfish-media-memory-"));
    libraryDir = join(workDir, "library");
    stateDir = join(workDir, "state");
    outsideDir = join(workDir, "outside");
    await mkdir(libraryDir, { recursive: true });
    await mkdir(stateDir, { recursive: true });
    await mkdir(outsideDir, { recursive: true });
  });

  afterEach(async () => {
    await rm(workDir, { recursive: true, force: true });
  });

  async function seedCreatorLibrary(): Promise<void> {
    // Finance / Insurance multi-level media tree
    await createTempFile(libraryDir, "医院/病房_03.mp4", "video-ward-03");
    await createTempFile(libraryDir, "医院/急诊走廊_竖屏_9x16.mov", "video-er-vertical");
    await createTempFile(libraryDir, "医院/医院大门_16x9_横屏.mp4", "video-hospital-wide");
    await createTempFile(libraryDir, "医院/带水印样片_医院病房.mp4", "video-watermarked-sample");
    await createTempFile(libraryDir, "商务谈判/会议室握手.mov", "video-handshake");
    await createTempFile(libraryDir, "香港中环/写字楼航拍_16x9.mkv", "video-hk-central-aerial");
    await createTempFile(libraryDir, "保单/合同签字特写_竖屏.jpg", "image-policy-sign");
    await createTempFile(libraryDir, "养老社区/家庭聚餐_竖屏.png", "image-family-dinner");

    // AI Creator multi-level media tree
    await createTempFile(libraryDir, "AI算力/数据中心机房_9x16.mp4", "video-ai-datacenter");
    await createTempFile(libraryDir, "录屏演示/终端代码工作流_竖屏.mov", "video-terminal-workflow");
    await createTempFile(libraryDir, "评测对比/GPU跑分基准测试.webp", "image-gpu-benchmark");

    // Non-media files and hidden files should be ignored
    await createTempFile(libraryDir, "医院/说明文档.txt", "ignore-me");
    await createTempFile(libraryDir, ".hidden/secret.mp4", "ignore-hidden");
  }

  it("extracts bilingual semantic tags from folder hierarchy and filenames", () => {
    const ward = extractPathSemantics("医院/病房_03.mp4");
    expect(ward.rawTokens).toEqual(expect.arrayContaining(["医院", "病房"]));
    expect(ward.tags).toEqual(expect.arrayContaining(["医院", "病房", "医疗"]));
    expect(ward.rawTokens).not.toContain("03");

    const negotiation = extractPathSemantics("商务谈判/会议室握手.mov");
    expect(negotiation.rawTokens).toEqual(expect.arrayContaining(["商务谈判", "会议室", "握手"]));
    expect(negotiation.tags).toEqual(expect.arrayContaining(["商务谈判", "会议室", "握手", "合作"]));

    const english = extractPathSemantics("Medical/HospitalWard_9x16_02.mp4");
    expect(english.tags).toEqual(expect.arrayContaining(["hospital", "ward", "医院", "病房", "医疗"]));
    expect(english.inferredAspectRatio).toBe("9:16");
  });

  it("performs zero-copy scanning and incremental mtimeMs + sizeBytes reuse", async () => {
    await seedCreatorLibrary();

    const first = await scanMediaLibrary(libraryDir);
    expect(first.stats.totalFiles).toBe(11);
    expect(first.stats.added).toBe(11);
    expect(first.stats.reused).toBe(0);
    expect(first.stats.skippedUnsupported).toBe(1);
    expect(first.index.items["医院/病房_03.mp4"]?.tags).toEqual(
      expect.arrayContaining(["医院", "病房", "医疗"]),
    );
    expect(first.index.items["商务谈判/会议室握手.mov"]?.tags).toEqual(
      expect.arrayContaining(["商务谈判", "会议室", "握手"]),
    );
    expect(first.index.directoryMap["医院"]?.count).toBe(4);

    // Attach lazy probe metadata to verify incremental scan preserves cached probe results
    first.index.items["医院/病房_03.mp4"]!.probeMeta = {
      width: 1080,
      height: 1920,
      durationMs: 4200,
      aspectRatio: "9:16",
      hasAudio: true,
      probedAt: "2026-12-24T00:00:00.000Z",
    };

    // Incremental rescan with no changes: 100% reused
    const second = await scanMediaLibrary(libraryDir, { previousIndex: first.index });
    expect(second.stats.totalFiles).toBe(11);
    expect(second.stats.reused).toBe(11);
    expect(second.stats.added).toBe(0);
    expect(second.stats.updated).toBe(0);
    expect(second.stats.removed).toBe(0);
    expect(second.index.items["医院/病房_03.mp4"]?.probeMeta?.durationMs).toBe(4200);

    // Modify 1 file, add 1 file, remove 1 file
    const editedPath = join(libraryDir, "医院", "病房_03.mp4");
    await writeFile(editedPath, "video-ward-03-updated-payload", "utf8");
    const futureTime = new Date(Date.now() + 5000);
    await utimes(editedPath, futureTime, futureTime);

    await createTempFile(libraryDir, "香港中环/维多利亚港夜景_9x16.mp4", "video-hk-night");
    await unlink(join(libraryDir, "保单", "合同签字特写_竖屏.jpg"));

    const third = await scanMediaLibrary(libraryDir, { previousIndex: second.index });
    expect(third.stats.totalFiles).toBe(11);
    expect(third.stats.added).toBe(1);
    expect(third.stats.updated).toBe(1);
    expect(third.stats.removed).toBe(1);
    expect(third.stats.reused).toBe(9);
    expect(third.index.items["香港中环/维多利亚港夜景_9x16.mp4"]).toBeDefined();
    expect(third.index.items["保单/合同签字特写_竖屏.jpg"]).toBeUndefined();
  });

  it("defends against symlink cycles and out-of-root directory traversal", async () => {
    await seedCreatorLibrary();
    await createTempFile(outsideDir, "机密文件_医院.mp4", "outside-secret");

    // 1. Safe path helper rejects traversal & null bytes
    expect(() => resolveSafeLibraryPath(libraryDir, "../outside/机密文件_医院.mp4")).toThrow(/traversal|escapes/i);
    expect(() => resolveSafeLibraryPath(libraryDir, "医院/../../etc/passwd")).toThrow(/traversal|escapes/i);
    expect(() => resolveSafeLibraryPath(libraryDir, "医院/bad\0.mp4")).toThrow(/null byte/i);
    expect(resolveSafeLibraryPath(libraryDir, "医院/病房_03.mp4")).toContain("病房_03.mp4");

    // 2. Symlink cycle inside library + symlink escaping root
    const loopCreated = await createDirLink(libraryDir, join(libraryDir, "医院", "loop_to_root"));
    const escapeCreated = await createDirLink(outsideDir, join(libraryDir, "escape_outside"));

    // Both followSymlinks=false and followSymlinks=true must terminate safely and never index outsideDir
    for (const followSymlinks of [false, true]) {
      const result = await scanMediaLibrary(libraryDir, { followSymlinks });
      expect(result.stats.totalFiles).toBe(11);
      const indexedRelPaths = Object.keys(result.index.items);
      expect(indexedRelPaths.some((p) => p.includes("机密文件"))).toBe(false);
      expect(indexedRelPaths.some((p) => p.includes("escape_outside"))).toBe(false);
      expect(indexedRelPaths.some((p) => p.includes("loop_to_root"))).toBe(false);

      if (loopCreated) {
        expect(result.stats.skippedSymlinks).toBeGreaterThanOrEqual(1);
      }
      if (escapeCreated) {
        expect(result.stats.skippedUnsafePaths).toBeGreaterThanOrEqual(1);
      }
    }
  });

  it("matches Chinese finance-insurance and AI-creator queries, respects aspect ratio, approval, anti-repeat, and blacklist", async () => {
    await seedCreatorLibrary();
    const { index } = await scanMediaLibrary(libraryDir);

    const store = new BrollMemoryStore(createEmptyBrollMemory(new Date("2026-12-24T08:00:00.000Z")));
    store.blacklistAsset("医院/带水印样片_医院病房.mp4", "带视觉中国水印", {
      hasWatermark: true,
    });
    store.approveAsset("医院/急诊走廊_竖屏_9x16.mov", {
      tags: ["冷色调", "港险", "理赔"],
      notes: "质感极佳，竖屏居中构图稳",
      preferredInMs: 500,
      preferredOutMs: 3200,
    });

    const financeMatch = matchMediaSlot(
      {
        query: "港险医院理赔场景",
        domain: "finance-insurance",
        aspectRatio: "9:16",
        maxCandidates: 5,
      },
      index,
      store.getState(),
    );

    expect(financeMatch.usedHotMemory).toBe(true);
    expect(financeMatch.excludedBlacklisted).toBe(1);
    expect(financeMatch.candidates.length).toBeGreaterThanOrEqual(2);

    // Blacklisted watermarked asset must never appear
    expect(
      financeMatch.candidates.some((c) => c.item.relativePath === "医院/带水印样片_医院病房.mp4"),
    ).toBe(false);

    // Approved 9:16 vertical hospital clip should rank #1 with mute=true & preferred trim
    const top1 = financeMatch.candidates[0]!;
    expect(top1.item.relativePath).toBe("医院/急诊走廊_竖屏_9x16.mov");
    expect(top1.memoryStatus).toBe("approved");
    expect(top1.assetRef.mute).toBe(true);
    expect(top1.assetRef.inMs).toBe(500);
    expect(top1.assetRef.outMs).toBe(3200);
    expect(top1.recommendedPlacement).toBe("cover");

    // 16:9 horizontal hospital clip for 9:16 slot should recommend split placement
    const wideHospital = financeMatch.candidates.find(
      (c) => c.item.relativePath === "医院/医院大门_16x9_横屏.mp4",
    );
    expect(wideHospital).toBeDefined();
    expect(wideHospital!.recommendedPlacement).toBe("split");
    expect(top1.score).toBeGreaterThan(wideHospital!.score);

    // Anti-repeat cooldown: recording recent usage reduces score on subsequent query
    const scoreBeforeUse = top1.score;
    store.recordUsage("医院/急诊走廊_竖屏_9x16.mov", { query: "港险医院理赔场景" });
    const afterRecent = matchMediaSlot(
      {
        query: "港险医院理赔场景",
        domain: "finance-insurance",
        aspectRatio: "9:16",
        avoidRecent: true,
      },
      index,
      store.getState(),
    );
    const sameClipAfter = afterRecent.candidates.find(
      (c) => c.item.relativePath === "医院/急诊走廊_竖屏_9x16.mov",
    );
    expect(sameClipAfter).toBeDefined();
    expect(sameClipAfter!.reasons.some((r) => r.includes("防撞衫"))).toBe(true);
    expect(sameClipAfter!.score).toBeLessThan(scoreBeforeUse);

    // AI creator query
    const aiMatch = matchMediaSlot(
      {
        query: "AI算力机房和代码终端录屏",
        domain: "ai-creator",
        aspectRatio: "9:16",
      },
      index,
      store.getState(),
    );
    const topAiPaths = aiMatch.candidates.slice(0, 2).map((c) => c.item.relativePath);
    expect(topAiPaths).toEqual(
      expect.arrayContaining(["AI算力/数据中心机房_9x16.mp4", "录屏演示/终端代码工作流_竖屏.mov"]),
    );
    expect(aiMatch.candidates[0]!.assetRef.mute).toBe(true);
  });

  it("persists BROLL_MEMORY.md with round-trip fidelity and strict <=4KB / custom byte ceiling", async () => {
    const store = new BrollMemoryStore(createEmptyBrollMemory(new Date("2026-12-24T09:30:00.000Z")));
    store.addPreference("港险理赔段落优先使用冷色调医院空镜");
    store.approveAsset("医院/病房_03.mp4", {
      tags: ["医院", "病房", "医疗"],
      notes: "光线干净无杂物",
      preferredInMs: 1000,
      preferredOutMs: 3500,
    });
    store.recordUsage("医院/病房_03.mp4", { query: "港险医院理赔" });
    store.recordUsage("医院/病房_03.mp4", { query: "重疾住院空镜" });
    store.blacklistAsset("医院/带水印样片_医院病房.mp4", "带水印且竖屏裁切差", {
      hasWatermark: true,
      verticalCropSafe: false,
    });

    const memoryPath = join(stateDir, "BROLL_MEMORY.md");
    const saved = await store.saveToFile(memoryPath);
    expect(saved.bytes).toBeLessThanOrEqual(DEFAULT_HOT_MEMORY_MAX_BYTES);

    const diskContent = await readFile(memoryPath, "utf8");
    const parsed = parseBrollMemory(diskContent);
    expect(parsed.preferences).toContain("港险理赔段落优先使用冷色调医院空镜");
    expect(parsed.assets["医院/病房_03.mp4"]?.status).toBe("approved");
    expect(parsed.assets["医院/病房_03.mp4"]?.useCount).toBe(2);
    expect(parsed.assets["医院/病房_03.mp4"]?.preferredInMs).toBe(1000);
    expect(parsed.assets["医院/病房_03.mp4"]?.preferredOutMs).toBe(3500);
    expect(parsed.assets["医院/带水印样片_医院病房.mp4"]?.status).toBe("blacklisted");
    expect(parsed.assets["医院/带水印样片_医院病房.mp4"]?.qualityFlags?.hasWatermark).toBe(true);
    expect(parsed.assets["医院/带水印样片_医院病房.mp4"]?.qualityFlags?.verticalCropSafe).toBe(false);
    expect(parsed.recentUsed[0]?.relativePath).toBe("医院/病房_03.mp4");

    // Stress test with 160 assets + 30 blacklisted items: must strictly obey 4KB and 2KB caps
    const heavyStore = new BrollMemoryStore(createEmptyBrollMemory(new Date("2026-12-24T10:00:00.000Z")));
    for (let i = 0; i < 160; i++) {
      const p = `金融素材/场景_${String(i).padStart(3, "0")}_商务写字楼空镜.mp4`;
      heavyStore.approveAsset(p, {
        tags: ["金融", "商务", "写字楼", "香港"],
        notes: `高复用金融口播空镜编号${i}，画面质感干净稳定适合竖屏`,
      });
      for (let u = 0; u < (i % 5) + 1; u++) {
        heavyStore.recordUsage(p, { query: `金融口播第${i}段` });
      }
    }
    for (let b = 0; b < 30; b++) {
      heavyStore.blacklistAsset(`废片/水印样片_${b}.mp4`, "带平台水印且分辨率低于480p", {
        hasWatermark: true,
        resolutionOk: false,
      });
    }

    const md4kb = serializeBrollMemory(heavyStore.getState(), { maxBytes: 4096 });
    expect(Buffer.byteLength(md4kb, "utf8")).toBeLessThanOrEqual(4096);
    expect(md4kb).toContain("# BROLL_MEMORY");
    expect(md4kb).toContain("## Blacklist");

    const md2kb = serializeBrollMemory(heavyStore.getState(), { maxBytes: 2048 });
    expect(Buffer.byteLength(md2kb, "utf8")).toBeLessThanOrEqual(2048);
    expect(md2kb).toContain("# BROLL_MEMORY");

    const savedHeavy = await saveBrollMemory(join(stateDir, "BROLL_MEMORY_2K.md"), heavyStore.getState(), {
      maxBytes: 2048,
    });
    expect(savedHeavy.bytes).toBeLessThanOrEqual(2048);
  });

  it("enforces on-demand Top-K probing cap (never probes full library) and caches metadata", async () => {
    await seedCreatorLibrary();
    // Add extra hospital clips to produce > 5 candidates
    for (let i = 4; i <= 10; i++) {
      await createTempFile(libraryDir, `医院/病房_0${i}.mp4`, `video-ward-${i}`);
    }
    const { index } = await scanMediaLibrary(libraryDir);
    const match = matchMediaSlot(
      { query: "医院病房理赔", aspectRatio: "9:16", maxCandidates: 10 },
      index,
    );
    expect(match.candidates.length).toBeGreaterThanOrEqual(8);

    // 1. Default DryRunProbe inspects ONLY Top-3 candidates
    const defaultProbe = await probeTopCandidates(match.candidates, {
      frameCount: 3,
      outputDir: join(stateDir, "thumbs"),
    });
    expect(defaultProbe.maxProbeCap).toBe(3);
    expect(defaultProbe.probed).toHaveLength(3);
    expect(defaultProbe.skippedCount).toBe(match.candidates.length - 3);
    expect(defaultProbe.probed[0]!.dryRun).toBe(true);
    expect(defaultProbe.probed[0]!.frames).toHaveLength(3);
    expect(defaultProbe.probed[0]!.commandLog.length).toBe(4); // 1 ffprobe + 3 ffmpeg
    // Metadata cached back onto probed items only
    expect(match.candidates[0]!.item.probeMeta).toBeDefined();
    expect(match.candidates[5]!.item.probeMeta).toBeUndefined();

    // 2. Hard guardrail clamps abusive requests (e.g. 5000) down to HARD_MAX_PROBE_CANDIDATES (5)
    let inspectedCount = 0;
    const countingAdapter: FrameProbeAdapter = {
      name: "counting-mock",
      async inspectAsset(item: IndexedMediaItem): Promise<ProbeInspectionResult> {
        inspectedCount += 1;
        return {
          assetPath: item.absolutePath,
          relativePath: item.relativePath,
          kind: item.kind,
          metadata: {
            width: 1080,
            height: 1920,
            durationMs: 5000,
            aspectRatio: "9:16",
            hasAudio: false,
            probedAt: "2026-12-24T00:00:00.000Z",
          },
          frames: [{ timestampMs: 2500, outputPath: "thumb.jpg", width: 320, dryRun: true }],
          warnings: [],
          dryRun: true,
          commandLog: [],
        };
      },
    };

    const capped = await probeTopCandidates(match.candidates, {
      adapter: countingAdapter,
      maxProbeCount: 5000,
    });
    expect(capped.maxProbeCap).toBe(HARD_MAX_PROBE_CANDIDATES);
    expect(inspectedCount).toBe(HARD_MAX_PROBE_CANDIDATES);
    expect(capped.skippedCount).toBe(match.candidates.length - HARD_MAX_PROBE_CANDIDATES);

    // 3. Timestamp helper clamps to 1..3 frames
    expect(computeSampleTimestampsMs(10000, 1)).toEqual([5000]);
    expect(computeSampleTimestampsMs(10000, 2)).toEqual([2500, 7500]);
    expect(computeSampleTimestampsMs(10000, 99)).toEqual([2000, 5000, 8000]);
  });

  it("supports full MediaMemoryLibrary facade lifecycle without modifying source media files", async () => {
    await seedCreatorLibrary();
    const originalStat = await stat(join(libraryDir, "医院", "病房_03.mp4"));

    const lib = new MediaMemoryLibrary({
      rootDir: libraryDir,
      stateDir,
      hotMemoryMaxBytes: 3072,
    });

    const scan1 = await lib.scan();
    expect(scan1.stats.totalFiles).toBe(11);

    await lib.blacklist("医院/带水印样片_医院病房.mp4", "水印样片", { hasWatermark: true });
    await lib.approve("医院/病房_03.mp4", { notes: "清晰稳重" });

    const { match, probe } = await lib.matchAndProbe(
      {
        query: "港险医院理赔场景",
        domain: "finance-insurance",
        aspectRatio: "9:16",
      },
      { maxProbeCount: 2, frameCount: 2 },
    );

    expect(match.candidates[0]!.item.relativePath).toBe("医院/病房_03.mp4");
    expect(probe.probed).toHaveLength(2);
    expect(probe.probed[0]!.frames).toHaveLength(2);

    // Verify cold index & hot memory persisted cleanly in stateDir and reloadable
    const reloadedIndex = await loadColdIndex(lib.coldIndexPath);
    expect(reloadedIndex?.totalFiles).toBe(11);
    expect(reloadedIndex?.items["医院/病房_03.mp4"]?.probeMeta).toBeDefined();

    const lib2 = new MediaMemoryLibrary({ rootDir: libraryDir, stateDir });
    await lib2.loadState();
    expect(lib2.memory.isBlacklisted("医院/带水印样片_医院病房.mp4")).toBe(true);
    expect(lib2.memory.getAsset("医院/病房_03.mp4")?.status).toBe("approved");

    // Verify zero-copy: original source file untouched and cold index saved separately
    const afterStat = await stat(join(libraryDir, "医院", "病房_03.mp4"));
    expect(afterStat.size).toBe(originalStat.size);
    expect(afterStat.mtimeMs).toBe(originalStat.mtimeMs);
    await saveColdIndex(lib.coldIndexPath, reloadedIndex!);
  });

  it("supports cross-lingual matching (English queries matching Chinese media folders) and fast batch incremental scan", async () => {
    await seedCreatorLibrary();
    // Create 300 additional files across 6 domain buckets to validate fast incremental reuse
    const dirs = ["医院", "商务谈判", "香港中环", "养老社区", "AI算力", "录屏演示"];
    await Promise.all(
      Array.from({ length: 300 }, (_, i) => {
        const dir = dirs[i % dirs.length]!;
        return createTempFile(libraryDir, `${dir}/素材_${String(i).padStart(4, "0")}.mp4`, "m");
      }),
    );

    const fullScan = await scanMediaLibrary(libraryDir);
    expect(fullScan.stats.totalFiles).toBe(311);
    expect(fullScan.stats.added).toBe(311);

    const incScan = await scanMediaLibrary(libraryDir, { previousIndex: fullScan.index });
    expect(incScan.stats.totalFiles).toBe(311);
    expect(incScan.stats.reused).toBe(311);
    expect(incScan.stats.added).toBe(0);
    expect(incScan.stats.durationMs).toBeLessThan(3000);

    // Cross-lingual match: English query hits Chinese folder/file tags
    const enMatch = matchMediaSlot(
      { query: "business meeting handshake", domain: "finance-insurance" },
      incScan.index,
    );
    expect(enMatch.candidates[0]!.item.relativePath).toBe("商务谈判/会议室握手.mov");
  });

  it("runs real FfmpegFrameProbe on a tiny synthesized clip when local ffmpeg/ffprobe binaries are available", async () => {
    let ffmpegPath: string | undefined = process.env.FFMPEG_PATH;
    let ffprobePath: string | undefined = process.env.FFPROBE_PATH;

    if (!ffmpegPath) {
      try {
        const pkgName = "@ffmpeg-installer/ffmpeg";
        const mod = (await import(pkgName)) as { default?: { path?: string }; path?: string };
        ffmpegPath = mod.default?.path ?? mod.path;
      } catch {
        ffmpegPath = undefined;
      }
    }
    if (!ffprobePath) {
      try {
        const pkgName = "@ffprobe-installer/ffprobe";
        const mod = (await import(pkgName)) as { default?: { path?: string }; path?: string };
        ffprobePath = mod.default?.path ?? mod.path;
      } catch {
        ffprobePath = undefined;
      }
    }

    if (!ffmpegPath || !ffprobePath) {
      // Gracefully skip real binary execution if binaries are absent
      return;
    }

    const clipPath = join(libraryDir, "医院", "真实探针样片_9x16.mp4");
    await mkdir(dirname(clipPath), { recursive: true });
    await execFileAsync(
      ffmpegPath,
      [
        "-hide_banner",
        "-loglevel",
        "error",
        "-y",
        "-f",
        "lavfi",
        "-i",
        "color=c=0x1e3a5f:s=360x640:d=1.2",
        "-c:v",
        "libx264",
        "-pix_fmt",
        "yuv420p",
        clipPath,
      ],
      { windowsHide: true, timeout: 15000 },
    );

    const { index } = await scanMediaLibrary(libraryDir);
    const match = matchMediaSlot({ query: "医院", aspectRatio: "9:16" }, index);
    const probeDir = join(stateDir, "real-thumbs");

    const result = await probeTopCandidates(match.candidates, {
      adapter: new FfmpegFrameProbe({ ffmpegPath, ffprobePath }),
      maxProbeCount: 1,
      frameCount: 2,
      thumbnailWidth: 180,
      outputDir: probeDir,
    });

    expect(result.probed).toHaveLength(1);
    const info = result.probed[0]!;
    expect(info.dryRun).toBe(false);
    expect(info.metadata.width).toBe(360);
    expect(info.metadata.height).toBe(640);
    expect(info.metadata.aspectRatio).toBe("9:16");
    expect(info.metadata.durationMs).toBeGreaterThan(800);
    expect(info.frames).toHaveLength(2);

    // Verify extracted thumbnail files exist and are non-empty JPEGs
    for (const frame of info.frames) {
      const fStat = await stat(frame.outputPath);
      expect(fStat.size).toBeGreaterThan(100);
    }
  });
});
