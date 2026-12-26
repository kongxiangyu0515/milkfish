import { link, mkdir, mkdtemp, open, readdir, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { directStoryboard, estimateTranscript, parseSubtitles, type DirectorStoryboard } from "@milkfish/director";
import { runBatchPipeline } from "./batch.js";
import { CHECKPOINT_FILENAME, loadCheckpoint } from "./checkpoint.js";
import { main } from "./cli.js";
import { auditStoryboardCompliance } from "./compliance.js";
import { discoverBatchJobs } from "./discover.js";
import { formatDoctorReportZh, runDoctor } from "./doctor.js";
import { SecurityPathError, redactSecrets, sanitizeUserPath } from "./security.js";
import type { BatchRenderRequest, BatchSummaryReport, DoctorReport } from "./types.js";

const tempDirs: string[] = [];

async function makeTempDir(prefix = "milkfish-batch-test-"): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

afterEach(async () => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!;
    await rm(dir, { recursive: true, force: true }).catch(() => undefined);
  }
});

const SAMPLE_FINANCE_SRT = `1
00:00:00,000 --> 00:00:03,200
你看懂这份香港储蓄分红险演示表了吗？

2
00:00:03,400 --> 00:00:08,500
非保证收益率为3.5%~6.2%。

3
00:00:08,800 --> 00:00:13,500
前期退保收益率为-15%。

4
00:00:13,800 --> 00:00:18,500
注意风险提示：历史分红不代表未来表现，一切以保单条款为准。
`;

const SAMPLE_AI_SRT = `1
00:00:00,000 --> 00:00:03,500
为什么最近大家都在把 DeepSeek 和 Claude 接入本地 Agent 工作流？

2
00:00:03,800 --> 00:00:09,000
实测对比：同样跑终端代码任务，吞吐速度达到120 tokens/s，响应耗时低至350ms。

3
00:00:09,300 --> 00:00:14,000
操作分三步：首先打开终端，然后运行自检命令，最后一键批量出片。
`;

const SAMPLE_KNOWLEDGE_MD = `# 认知升级与复利思维

2020年到2026年，内容创作的核心竞争正在发生变化。

首先建立标准化模板，其次用数据验证反馈，最后形成长期复利。

总之，记住一句话：工具替你省下的时间，应该用来打磨观点。
`;

describe("@milkfish/batch-cli: security & doctor", () => {
  it("sanitizes Windows quoted paths and PowerShell drag-and-drop syntax", () => {
    expect(sanitizeUserPath('  "C:\\profiles\\demo\\clips"  ')).toBe("C:\\profiles\\demo\\clips");
    expect(sanitizeUserPath("'D:\\口播素材\\港险'")).toBe("D:\\口播素材\\港险");
    expect(sanitizeUserPath("& 'C:\\Videos\\batch 01'")).toBe("C:\\Videos\\batch 01");
    expect(() => sanitizeUserPath("C:\\bad\0path")).toThrow(SecurityPathError);
    expect(() => sanitizeUserPath("   ")).toThrow(SecurityPathError);
  });

  it("redacts API keys, bearer tokens, and secret environment variables", () => {
    const mockKey = "sk-live-" + "x".repeat(28);
    const fakeEnv: NodeJS.ProcessEnv = {
      OPENAI_API_KEY: mockKey,
      ASR_API_KEY: "custom_asr_secret_value_abcdef",
      CUSTOM_ACCESS_TOKEN: "tok_998877665544332211",
    };
    const raw =
      "Failed calling https://api.example.com/v1?api_key=abc123456 with Header Bearer eyJhbGciOiJIUzI1NiJ9.payload.sig " +
      "and OPENAI_API_KEY=" + mockKey + " and custom_asr_secret_value_abcdef and tok_998877665544332211";
    const scrubbed = redactSecrets(raw, fakeEnv);

    expect(scrubbed).not.toContain(mockKey);
    expect(scrubbed).not.toContain("custom_asr_secret_value_abcdef");
    expect(scrubbed).not.toContain("tok_998877665544332211");
    expect(scrubbed).not.toContain("eyJhbGciOiJIUzI1NiJ9.payload.sig");
    expect(scrubbed).not.toContain("abc123456");
    expect(scrubbed).toContain("[REDACTED]");
  });

  it("runs real local runDoctor() probe with full checks and strict secret redaction", async () => {
    const workDir = await makeTempDir("milkfish-doctor-");
    const secretOpenAi = "sk-proj-" + "y".repeat(28);
    const secretAsr = "asr-secret-token-never-expose-554433";
    const testEnv: NodeJS.ProcessEnv = {
      ...process.env,
      OPENAI_API_KEY: secretOpenAi,
      ASR_API_KEY: secretAsr,
    };

    const report = await runDoctor({
      outputDir: join(workDir, "nested-out"),
      env: testEnv,
      detectAsr: async () => [
        { provider: "faster-whisper", available: false, reason: "Python faster_whisper unavailable" },
        { provider: "openai", available: true, reason: `Using Bearer ${secretOpenAi} / ${secretAsr}` },
        { provider: "vad-segments", available: true },
      ],
    });

    const ids = report.checks.map((c) => c.id);
    expect(ids).toEqual(["node", "ffmpeg", "ffprobe", "browser", "asr", "outputDir", "diskSpace"]);
    expect(report.checks.find((c) => c.id === "node")?.status).toBe("READY");
    expect(report.checks.find((c) => c.id === "ffmpeg")?.status).toBe("READY");
    expect(report.checks.find((c) => c.id === "ffprobe")?.status).toBe("READY");
    expect(report.checks.find((c) => c.id === "outputDir")?.status).toBe("READY");
    expect(report.dryRunReady).toBe(true);

    const jsonText = JSON.stringify(report);
    const zhReport = formatDoctorReportZh(report, testEnv);

    expect(jsonText).not.toContain(secretOpenAi);
    expect(jsonText).not.toContain(secretAsr);
    expect(zhReport).not.toContain(secretOpenAi);
    expect(zhReport).not.toContain(secretAsr);
    expect(zhReport).toContain("Milkfish 本机环境一键体检报告");
    expect(zhReport).toContain("[READY]");
  });

  it("reports MISSING with actionable Chinese fix advice when browser or ffmpeg override is invalid", async () => {
    const workDir = await makeTempDir("milkfish-doctor-missing-");
    const report = await runDoctor({
      outputDir: workDir,
      env: {
        ...process.env,
        FFMPEG_PATH: join(workDir, "nonexistent-ffmpeg.exe"),
        MILKFISH_CHROMIUM: join(workDir, "nonexistent-browser.exe"),
      },
      detectAsr: async () => [
        { provider: "vad-segments", available: false, reason: "FFmpeg unavailable" },
      ],
    });

    expect(report.ready).toBe(false);
    expect(report.dryRunReady).toBe(true);
    expect(report.checks.find((c) => c.id === "ffmpeg")?.status).toBe("MISSING");
    expect(report.checks.find((c) => c.id === "browser")?.status).toBe("MISSING");
    expect(report.checks.find((c) => c.id === "browser")?.fixZh).toContain("MILKFISH_CHROMIUM");
    expect(report.checks.find((c) => c.id === "asr")?.status).toBe("MISSING");

    const zh = formatDoctorReportZh(report);
    expect(zh).toContain("[MISSING]");
    expect(zh).toContain("修复建议：");
  });

  it("blocks short secret keys and non-whitelisted diagnostic strings from leaking in runDoctor() JSON (QA P1-1)", async () => {
    const workDir = await makeTempDir("milkfish-doctor-short-secret-");
    const testEnv: NodeJS.ProcessEnv = {
      ...process.env,
      FOO_API_KEY: "ab123",
      OTHER_API_KEY: "secretABC123",
      PUBLIC_QA: "plainSentinel",
    };

    // Layer 1: redactSecrets itself scrubs short sensitive env keys (< 6 chars)
    expect(redactSecrets("key: xy", { FOO_API_KEY: "xy" })).toBe("key: [REDACTED]");
    const scrubbed = redactSecrets("leaked ab123 and secretABC123", testEnv);
    expect(scrubbed).not.toContain("ab123");
    expect(scrubbed).not.toContain("secretABC123");

    // Layer 2: runDoctor strictly whitelists ASR diagnostic reasons so arbitrary echoed strings never leak
    const report = await runDoctor({
      outputDir: workDir,
      env: testEnv,
      detectAsr: async () => [
        {
          provider: "openai",
          available: false,
          reason: "ab123 secretABC123 plainSentinel",
        },
        {
          provider: "vad-segments",
          available: true,
        },
      ],
    });

    const jsonText = JSON.stringify(report);
    const zhReport = formatDoctorReportZh(report, testEnv);
    expect(jsonText).not.toContain("ab123");
    expect(jsonText).not.toContain("secretABC123");
    expect(jsonText).not.toContain("plainSentinel");
    expect(zhReport).not.toContain("ab123");
    expect(zhReport).not.toContain("secretABC123");
    expect(zhReport).not.toContain("plainSentinel");
    expect(report.asrProviders[0]?.reason).toBe("provider_unavailable:openai");
  });
});

describe("@milkfish/batch-cli: discoverBatchJobs", () => {
  it("pairs mixed finance + AI files, supports script-only & video-only, and rejects symlink escapes/loops", async () => {
    const sandbox = await makeTempDir("milkfish-discover-");
    const inputDir = join(sandbox, "input");
    const outsideDir = join(sandbox, "outside-secret");
    await mkdir(join(inputDir, "finance"), { recursive: true });
    await mkdir(join(inputDir, "ai"), { recursive: true });
    await mkdir(join(inputDir, "knowledge"), { recursive: true });
    await mkdir(outsideDir, { recursive: true });

    // 1. Exact pair (finance)
    await writeFile(join(inputDir, "finance", "01-港险分红.mp4"), "fake-mp4-bytes-1");
    await writeFile(join(inputDir, "finance", "01-港险分红.srt"), SAMPLE_FINANCE_SRT, "utf8");

    // 2. Normalized near-name pair (finance .mov + _字幕.srt)
    await writeFile(join(inputDir, "finance", "02-养老金避坑_原片.mov"), "fake-mov-bytes-2");
    await writeFile(join(inputDir, "finance", "02_养老金避坑_字幕.srt"), SAMPLE_FINANCE_SRT, "utf8");

    // 3. AI exact pair with both .txt and .md (should pick .txt as primary, .md as alternate)
    await writeFile(join(inputDir, "ai", "03-Agent实测.mp4"), "fake-mp4-bytes-3");
    await writeFile(join(inputDir, "ai", "03-Agent实测.txt"), "实测对比 Claude 与 DeepSeek，吞吐达到120 tokens/s。", "utf8");
    await writeFile(join(inputDir, "ai", "03-Agent实测.md"), "# 备选脚本", "utf8");

    // 4. Script-only mode (general-knowledge .md)
    await writeFile(join(inputDir, "knowledge", "04-复利思维.md"), SAMPLE_KNOWLEDGE_MD, "utf8");

    // 5. Video-only mode (must be marked needsTranscript: true)
    await writeFile(join(inputDir, "ai", "05-待听写口播.mp4"), "fake-mp4-no-srt");

    // 6. Outside secret file + symlink/junction escape + loop back to inputDir
    await writeFile(join(outsideDir, "escaped.srt"), SAMPLE_FINANCE_SRT, "utf8");
    await writeFile(join(outsideDir, "escaped.mp4"), "outside-video");

    const junctionType = process.platform === "win32" ? "junction" : "dir";
    await symlink(outsideDir, join(inputDir, "escape-link"), junctionType);
    await symlink(inputDir, join(inputDir, "ai", "loop-back"), junctionType);

    // Also test Windows-quoted path input
    const result = await discoverBatchJobs(`"${inputDir}"`);

    expect(result.stats.totalJobs).toBe(5);
    expect(result.stats.paired).toBe(3);
    expect(result.stats.scriptOnly).toBe(1);
    expect(result.stats.videoOnly).toBe(1);
    expect(result.stats.rejected).toBeGreaterThanOrEqual(2);

    // Ensure escaped directory contents were never included
    expect(result.jobs.some((j) => j.title.includes("escaped"))).toBe(false);
    expect(result.rejected.some((r) => r.reason === "symlink-escape")).toBe(true);
    expect(result.rejected.some((r) => r.reason === "symlink-loop")).toBe(true);

    // Verify near-name pairing
    const nearJob = result.jobs.find((j) => j.title === "02-养老金避坑_原片");
    expect(nearJob?.mode).toBe("paired");
    expect(nearJob?.matchType).toBe("normalized");
    expect(nearJob?.scriptKind).toBe("srt");
    expect(nearJob?.suggestedDomain).toBe("finance-insurance");

    // Verify primary script priority & alternates
    const aiJob = result.jobs.find((j) => j.title === "03-Agent实测");
    expect(aiJob?.mode).toBe("paired");
    expect(aiJob?.scriptKind).toBe("txt");
    expect(aiJob?.alternateScriptPaths.length).toBe(1);
    expect(aiJob?.suggestedDomain).toBe("ai-creator");

    // Verify script-only and video-only flags
    const scriptOnly = result.jobs.find((j) => j.title === "04-复利思维");
    expect(scriptOnly?.mode).toBe("script-only");
    expect(scriptOnly?.needsTranscript).toBe(false);

    const videoOnly = result.jobs.find((j) => j.title === "05-待听写口播");
    expect(videoOnly?.mode).toBe("video-only");
    expect(videoOnly?.needsTranscript).toBe(true);

    // Strict mode throws SecurityPathError on symlink escape
    await expect(discoverBatchJobs(inputDir, { strictSymlinks: true })).rejects.toThrow(SecurityPathError);

    // allowedRoot blocks path traversal
    await expect(
      discoverBatchJobs(join(inputDir, "..", "outside-secret"), { allowedRoot: inputDir }),
    ).rejects.toThrow(SecurityPathError);
  });

  it("supports clean prefix pairing and blocks outputDir nested inside inputDir", async () => {
    const sandbox = await makeTempDir("milkfish-prefix-");
    const inputDir = join(sandbox, "clips");
    await mkdir(inputDir, { recursive: true });
    await writeFile(join(inputDir, "ep07-macro.mp4"), "mp4-bytes");
    await writeFile(join(inputDir, "ep07-macro-douyin-edit.srt"), SAMPLE_FINANCE_SRT, "utf8");

    const discovery = await discoverBatchJobs(inputDir);
    expect(discovery.jobs).toHaveLength(1);
    expect(discovery.jobs[0]!.mode).toBe("paired");
    expect(discovery.jobs[0]!.matchType).toBe("prefix");

    await expect(
      runBatchPipeline({
        inputDir,
        outputDir: join(inputDir, "nested-output"),
        dryRun: true,
      }),
    ).rejects.toThrow(SecurityPathError);
  });
});

describe("@milkfish/batch-cli: compliance audit", () => {
  it("passes valid finance storyboard preserving negative numbers, ranges, and qualifiers", async () => {
    const transcript = parseSubtitles(SAMPLE_FINANCE_SRT);
    const board = await directStoryboard(transcript, { domainPack: "finance-insurance" });
    const audit = auditStoryboardCompliance(board, "finance-insurance");

    expect(audit.passed).toBe(true);
    expect(audit.violations).toHaveLength(0);
    expect(audit.disclaimerRecommended).toBe(true);
    expect(audit.hasSourceDisclaimer).toBe(true);
  });

  it("binds a bare range to its callout label but rejects a displaced qualifier", async () => {
    const board = await directStoryboard(parseSubtitles(SAMPLE_FINANCE_SRT), { domainPack: "finance-insurance" });
    const shot = board.shots.find(s => s.params.keyword === "3.5%~6.2%")!;
    expect(shot.params.leadText).toBe("非保证收益率");
    expect(auditStoryboardCompliance(board, "finance-insurance").passed).toBe(true);
    shot.params.leadText = "收益率";
    shot.params.annotation = "其他项目非保证";
    expect(auditStoryboardCompliance(board, "finance-insurance").violations).toContainEqual(
      expect.objectContaining({ beatId: shot.beatId, code: "missing-qualifier" }),
    );
  });

  it("detects fabricated numbers, dropped negative signs, truncated ranges, and missing qualifiers", async () => {
    const transcript = parseSubtitles(SAMPLE_FINANCE_SRT);
    const board = await directStoryboard(transcript, { domainPack: "finance-insurance" });

    // Tamper with active shots to simulate hallucinations / compliance violations
    const tampered = structuredClone(board);
    const activeShots = tampered.shots.filter((s) => s.effectId !== "passthrough");
    expect(activeShots.length).toBeGreaterThanOrEqual(2);

    // Shot with range & qualifier: fabricate "8.88%", truncate "3.5%~6.2%" to "6.2%", strip "非保证"
    const rangeShot = tampered.shots.find((s) => s.text.includes("3.5%~6.2%"))!;
    rangeShot.effectId = "keyword-callout";
    rangeShot.intent = "evidence";
    rangeShot.params = {
      leadText: "收益亮点",
      keyword: "最高可达6.2%，赠送8.88%额外奖励，第9年回本，第20年累计12万",
      annotation: "保本稳赚",
    };

    // Shot with negative number "-15%": drop the minus sign
    const negShot = tampered.shots.find((s) => s.text.includes("-15%"))!;
    negShot.effectId = "keyword-callout";
    negShot.intent = "evidence";
    negShot.params = {
      leadText: "提示",
      keyword: "前期退保变动15%",
    };

    const audit = auditStoryboardCompliance(tampered, "finance-insurance");
    expect(audit.passed).toBe(false);
    const codes = new Set(audit.violations.map((v) => v.code));
    expect(codes.has("fabricated-number")).toBe(true);
    expect(codes.has("truncated-range")).toBe(true);
    expect(codes.has("missing-qualifier")).toBe(true);
    expect(codes.has("dropped-negative-sign")).toBe(true);
  });

  it("emits disclaimer warning when finance yield script omits risk language and isolates strict compliance failures in batch", async () => {
    const sandbox = await makeTempDir("milkfish-compliance-batch-");
    const inputDir = join(sandbox, "in");
    const outDir = join(sandbox, "out");
    await mkdir(inputDir, { recursive: true });

    const noDisclaimerSrt = `1
00:00:00,000 --> 00:00:04,500
这份储蓄计划30年预期收益6.49%，第20年累计12万。
`;
    await writeFile(join(inputDir, "01-合规通过.srt"), noDisclaimerSrt, "utf8");
    await writeFile(join(inputDir, "02-模拟编造.srt"), SAMPLE_FINANCE_SRT, "utf8");

    const transcript = parseSubtitles(noDisclaimerSrt);
    const baseBoard = await directStoryboard(transcript, { domainPack: "finance-insurance" });
    const warnAudit = auditStoryboardCompliance(baseBoard, "finance-insurance");
    expect(warnAudit.passed).toBe(true);
    expect(warnAudit.disclaimerRecommended).toBe(true);
    expect(warnAudit.hasSourceDisclaimer).toBe(false);
    expect(warnAudit.warnings.length).toBeGreaterThan(0);

    // Inject fabricated number on job 2 only while job 1 passes
    let callIdx = 0;
    const summary = await runBatchPipeline({
      inputDir,
      outputDir: outDir,
      domain: "finance-insurance",
      dryRun: true,
      strictCompliance: true,
      directorFn: async (tr, domain) => {
        callIdx += 1;
        const board = await directStoryboard(tr, { domainPack: domain });
        if (callIdx === 2) {
          const hacked = structuredClone(board);
          const target = hacked.shots.find((s) => s.effectId !== "passthrough")!;
          target.params = { ...target.params, keyword: "额外编造99.9%高额回报" };
          return hacked;
        }
        return board;
      },
    });

    expect(summary.counts.succeeded).toBe(1);
    expect(summary.counts.failed).toBe(1);
    const failed = summary.results.find((r) => r.status === "failed")!;
    expect(failed.error).toContain("金融/数字合规校验拦截");
    expect(failed.compliance?.passed).toBe(false);
  });

  function makeSingleShotBoard(
    sourceText: string,
    params: Record<string, unknown>,
    effectId = "keyword-callout",
  ): DirectorStoryboard {
    const transcript = estimateTranscript(sourceText);
    const sentence = transcript.sentences[0]!;
    return {
      domainPack: "finance-insurance",
      paletteId: "studio-sage",
      minSpacingMs: 5000,
      transcript,
      audit: [],
      mode: "rules",
      shots: [
        {
          beatId: "b-qa-1",
          startMs: sentence.startMs,
          endMs: sentence.endMs,
          text: sourceText,
          sourceSpan: { start: 0, end: sourceText.length },
          entities: [],
          effectId,
          intent: "evidence",
          params,
          layoutMode: "overlay",
          sfxHint: "ding",
          locked: false,
        },
      ],
    };
  }

  it.each([
    ["收益3%", { label: "收益3% ９９％" }, "fabricated-number"],
    ["收益-5%", { label: "收益5%", foot: "-5%" }, "dropped-negative-sign"],
    ["收益−５％", { label: "收益-5% / 5%" }, "dropped-negative-sign"],
    ["收益-1,000元", { label: "收益-1,000元", value: 1000 }, "dropped-negative-sign"],
    ["收益3%", { label: "收益3%", foot: "收益3元" }, "fabricated-number"],
    ["收益3%", { label: "收益3%", foot: "收益-3%" }, "fabricated-number"],
    ["收益3%至6%", { label: "收益3%至6%", foot: "６％" }, "truncated-range"],
    ["收益3%至6%", { label: "收益3%至6%", value: 6 }, "truncated-range"],
    ["非保证收益3%", { label: "收益3%", foot: "非保证" }, "missing-qualifier"],
    ["预期收益3%", { label: "预期收益3% / 收益3%" }, "missing-qualifier"],
    ["非保证收益3%", { label: "保证3%", foot: "非保证" }, "fabricated-qualifier"],
    ["保证2%，预期6%", { label: "保证2%，预期6% / 保证6%" }, "fabricated-qualifier"],
    ["收益3%", { label: "收益3%", value: 999 }, "fabricated-number"],
    ["收益3%", { label: "收益3%", rows: [{ value: 999 }] }, "fabricated-number"],
    ["收益3%", { label: "收益3%", zoom: 999 }, "fabricated-number"],
  ] as const)("rejects misleading figures in %s %j (%s)", (text, params, code) => {
    const audit = auditStoryboardCompliance(makeSingleShotBoard(text, params));
    expect(audit.passed).toBe(false);
    expect(audit.violations.map((v) => v.code)).toContain(code);
  });

  it("flags both cherry-picking and the new guarantee when the original range remains", () => {
    const board = makeSingleShotBoard("收益3%至6%", { label: "收益3%至6% / 保证6%" });
    expect(auditStoryboardCompliance(board).violations.map((v) => v.code))
      .toEqual(expect.arrayContaining(["truncated-range", "fabricated-qualifier"]));
  });

  it("accepts equivalent signs, grouped amounts, range units and effect-specific layout numbers", () => {
    const board = makeSingleShotBoard("非保证收益－３％至６％，金额1,000元", {
      keyword: "非保证收益负3~6%，金额1000元",
      markerSkew: -8,
    });
    expect(auditStoryboardCompliance(board).violations).toEqual([]);
    const tracker = makeSingleShotBoard("收益3%", { chunks: ["收益3%"], cueFractions: [0, 1] }, "phrase-tracker");
    expect(auditStoryboardCompliance(tracker).violations).toEqual([]);
  });
});

describe("@milkfish/batch-cli: runBatchPipeline (resume, hash invalidation, failure isolation, render)", () => {
  it("supports --resume skipping unchanged jobs, auto-reruns when source content changes, and isolates failures", async () => {
    const sandbox = await makeTempDir("milkfish-resume-");
    const inputDir = join(sandbox, "in");
    const outDir = join(sandbox, "out");
    await mkdir(inputDir, { recursive: true });

    const srt1Path = join(inputDir, "01-港险.srt");
    const vid1Path = join(inputDir, "01-港险.mp4");
    const md2Path = join(inputDir, "02-科普.md");
    const vid3Path = join(inputDir, "03-无字幕.mp4");

    await writeFile(vid1Path, "video-bytes-v1");
    await writeFile(srt1Path, SAMPLE_FINANCE_SRT, "utf8");
    await writeFile(md2Path, SAMPLE_KNOWLEDGE_MD, "utf8");
    await writeFile(vid3Path, "video-only-bytes");

    const directorSpy = vi.fn((transcript, domain) => directStoryboard(transcript, { domainPack: domain }));
    const renderSpy = vi.fn(async (req: BatchRenderRequest) => ({
      outputMp4Path: req.outputMp4Path,
      commandArgs: [],
    }));

    // Run 1: dry-run
    const first = await runBatchPipeline({
      inputDir,
      outputDir: outDir,
      domain: "finance-insurance",
      dryRun: true,
      directorFn: directorSpy,
      renderer: renderSpy,
    });

    expect(first.counts.total).toBe(3);
    expect(first.counts.succeeded).toBe(2);
    expect(first.counts.needsTranscript).toBe(1);
    expect(first.counts.failed).toBe(0);
    expect(directorSpy).toHaveBeenCalledTimes(2);
    expect(renderSpy).not.toHaveBeenCalled();

    const ckpt = await loadCheckpoint(join(outDir, CHECKPOINT_FILENAME));
    expect(ckpt?.version).toBe(1);
    expect(Object.keys(ckpt?.entries ?? {})).toHaveLength(3);

    // Run 2: --resume with NO changes -> skips both completed jobs
    directorSpy.mockClear();
    const second = await runBatchPipeline({
      inputDir,
      outputDir: outDir,
      domain: "finance-insurance",
      dryRun: true,
      resume: true,
      directorFn: directorSpy,
      renderer: renderSpy,
    });

    expect(second.counts.skipped).toBe(2);
    expect(second.counts.succeeded).toBe(0);
    expect(second.counts.needsTranscript).toBe(1);
    expect(directorSpy).not.toHaveBeenCalled();

    // Run 3: modify source SRT of job 1 -> job 1 MUST re-run while job 2 remains skipped!
    await writeFile(srt1Path, SAMPLE_FINANCE_SRT + "\n", "utf8");
    const third = await runBatchPipeline({
      inputDir,
      outputDir: outDir,
      domain: "finance-insurance",
      dryRun: true,
      resume: true,
      directorFn: directorSpy,
      renderer: renderSpy,
    });

    expect(third.counts.succeeded).toBe(1);
    expect(third.counts.skipped).toBe(1);
    expect(directorSpy).toHaveBeenCalledTimes(1);
    expect(third.results.find((r) => r.jobId.includes("01-港险"))?.status).toBe("succeeded");
    expect(third.results.find((r) => r.jobId.includes("02-科普"))?.status).toBe("skipped");

    // Run 4: single-job failure isolation (corrupt job 1 script, force non-resume)
    const isolatedOut = join(sandbox, "out-isolated");
    await writeFile(srt1Path, "INVALID BROKEN SRT CONTENT WITHOUT TIMECODES", "utf8");
    const isolated = await runBatchPipeline({
      inputDir,
      outputDir: isolatedOut,
      domain: "finance-insurance",
      dryRun: true,
      continueOnError: true,
    });

    expect(isolated.counts.failed).toBe(1);
    expect(isolated.counts.succeeded).toBe(1);
    expect(isolated.counts.needsTranscript).toBe(1);
    expect(isolated.results.find((r) => r.jobId.includes("01-港险"))?.status).toBe("failed");
    expect(isolated.results.find((r) => r.jobId.includes("02-科普"))?.status).toBe("succeeded");

    const isolatedMd = await readFile(isolated.summaryMdPath, "utf8");
    expect(isolatedMd).toContain("失败任务详情（已单条隔离）");
  });

  it("invokes safe render executor in non-dry-run mode with preset and trim-silence", async () => {
    const sandbox = await makeTempDir("milkfish-render-hook-");
    const inputDir = join(sandbox, "in");
    const outDir = join(sandbox, "out");
    await mkdir(inputDir, { recursive: true });

    await writeFile(join(inputDir, "ai-ep01.mp4"), "fake-ai-mp4");
    await writeFile(join(inputDir, "ai-ep01.srt"), SAMPLE_AI_SRT, "utf8");

    const receivedRequests: BatchRenderRequest[] = [];
    const mockRenderer = async (req: BatchRenderRequest) => {
      receivedRequests.push(req);
      await writeFile(req.outputMp4Path, "rendered-mp4-mock");
      return { outputMp4Path: req.outputMp4Path, commandArgs: ["--mock"] };
    };

    const summary = await runBatchPipeline({
      inputDir,
      outputDir: outDir,
      domain: "ai-creator",
      theme: "ai-cyber-slate",
      trimSilence: true,
      dryRun: false,
      renderer: mockRenderer,
    });

    expect(summary.counts.succeeded).toBe(1);
    expect(summary.counts.failed).toBe(0);
    expect(summary.renderPreset).toBe("ai-cyber-v2");
    expect(receivedRequests).toHaveLength(1);
    expect(receivedRequests[0]!.preset).toBe("ai-cyber-v2");
    expect(receivedRequests[0]!.trimSilence).toBe(true);
    expect(summary.results[0]!.artifacts.renderedMp4).toMatch(/final\.mp4$/);
  });

  it("detects single-byte edits at offset 8 MiB inside an 80 MiB video during --resume (QA P1-2)", async () => {
    const sandbox = await makeTempDir("milkfish-large-video-");
    const inputDir = join(sandbox, "in");
    const outDir = join(sandbox, "out");
    await mkdir(inputDir, { recursive: true });

    const videoPath = join(inputDir, "big-clip.mp4");
    const srtPath = join(inputDir, "big-clip.srt");
    await writeFile(srtPath, SAMPLE_FINANCE_SRT, "utf8");

    // Create an 80 MiB zero-filled file via truncate (fast on NTFS & ext4/APFS)
    const handle = await open(videoPath, "w");
    try {
      await handle.truncate(80 * 1024 * 1024);
    } finally {
      await handle.close();
    }

    const run = () => runBatchPipeline({ inputDir, outputDir: outDir, dryRun: true, resume: true });
    const first = await run();
    expect(first.counts.succeeded).toBe(1);
    expect(first.counts.skipped).toBe(0);

    // Unchanged 80 MiB file -> safely skipped
    const second = await run();
    expect(second.counts.skipped).toBe(1);
    expect(second.counts.succeeded).toBe(0);

    // Flip 1 byte at 8 MiB (outside old 4 MiB head/middle/tail windows) -> MUST re-run!
    const editHandle = await open(videoPath, "r+");
    try {
      await editHandle.write(Buffer.from([1]), 0, 1, 8 * 1024 * 1024);
    } finally {
      await editHandle.close();
    }

    const third = await run();
    expect(third.counts.succeeded).toBe(1);
    expect(third.counts.skipped).toBe(0);
    expect(third.results[0]!.fingerprint).not.toBe(first.results[0]!.fingerprint);
  });

  it("blocks symlink/junction aliases pointing outputDir or pre-existing jobDir into read-only inputDir (QA P1-4)", async () => {
    const sandbox = await makeTempDir("milkfish-out-alias-");
    const inputDir = join(sandbox, "qa-input");
    const aliasOutDir = join(sandbox, "qa-out-alias");
    const separateOutDir = join(sandbox, "qa-out-real");
    await mkdir(inputDir, { recursive: true });
    await writeFile(join(inputDir, "01-港险.srt"), SAMPLE_FINANCE_SRT, "utf8");

    const linkType = process.platform === "win32" ? "junction" : "dir";
    await symlink(inputDir, aliasOutDir, linkType);

    // 1. Direct alias outputDir -> inputDir must be rejected before any writes
    await expect(
      runBatchPipeline({
        inputDir,
        outputDir: aliasOutDir,
        domain: "finance-insurance",
        dryRun: true,
      }),
    ).rejects.toThrow(SecurityPathError);

    // 2. Non-existent nested child under alias outputDir -> must also be rejected
    await expect(
      runBatchPipeline({
        inputDir,
        outputDir: join(aliasOutDir, "nested", "child"),
        domain: "finance-insurance",
        dryRun: true,
      }),
    ).rejects.toThrow(SecurityPathError);

    // A path deeper than the former 64-step cap must also fail before mkdir.
    await expect(runBatchPipeline({
      inputDir,
      outputDir: join(aliasOutDir, ...Array<string>(65).fill("x")),
      dryRun: true,
    })).rejects.toThrow(SecurityPathError);
    await expect(runBatchPipeline({
      inputDir,
      outputDir: join(inputDir, "..cache"),
      dryRun: true,
    })).rejects.toThrow(SecurityPathError);

    expect(await readdir(inputDir)).toEqual(["01-港险.srt"]);

    const linkedRoot = join(sandbox, "linked-root");
    await mkdir(linkedRoot);
    await symlink(inputDir, join(linkedRoot, "jobs"), linkType);
    await expect(runBatchPipeline({ inputDir, outputDir: linkedRoot, dryRun: true }))
      .rejects.toThrow(SecurityPathError);

    // A pre-existing jobs/<jobId> alias must also be rejected.
    await mkdir(join(separateOutDir, "jobs"), { recursive: true });
    await symlink(inputDir, join(separateOutDir, "jobs", "01-港险"), linkType);

    await expect(
      runBatchPipeline({
        inputDir,
        outputDir: separateOutDir,
        domain: "finance-insurance",
        dryRun: true,
      }),
    ).rejects.toThrow(SecurityPathError);

    expect(await readdir(inputDir)).toEqual(["01-港险.srt"]);
  });

  it("refuses to render over a hard link to the source video", async () => {
    const sandbox = await makeTempDir();
    const inputDir = join(sandbox, "in");
    const outputDir = join(sandbox, "out");
    const jobDir = join(outputDir, "jobs", "clip");
    await mkdir(inputDir);
    await mkdir(jobDir, { recursive: true });
    const source = join(inputDir, "clip.mp4");
    await writeFile(source, "original");
    await writeFile(join(inputDir, "clip.srt"), SAMPLE_FINANCE_SRT);
    await link(source, join(jobDir, "final.mp4"));
    const renderer = vi.fn();
    const report = await runBatchPipeline({ inputDir, outputDir, dryRun: false, renderer });
    expect(report.counts.failed).toBe(1);
    expect(report.results[0]?.error).toContain("拒绝写入链接");
    expect(renderer).not.toHaveBeenCalled();
    expect(await readFile(source, "utf8")).toBe("original");
  });
});

describe("@milkfish/batch-cli: CLI end-to-end (doctor, batch --dry-run, B-roll, summary reports)", () => {
  it("runs CLI help, doctor --json, and full batch --dry-run end-to-end verifying batch-summary.md & .json", async () => {
    const sandbox = await makeTempDir("milkfish-cli-e2e-");
    const inputDir = join(sandbox, "clips");
    const brollDir = join(sandbox, "broll");
    const outDir = join(sandbox, "out");
    await mkdir(inputDir, { recursive: true });
    await mkdir(brollDir, { recursive: true });

    await writeFile(join(inputDir, "01-港险分红.mp4"), "mp4-data-1");
    await writeFile(join(inputDir, "01-港险分红.srt"), SAMPLE_FINANCE_SRT, "utf8");
    await writeFile(join(inputDir, "02-AI工作流.srt"), SAMPLE_AI_SRT, "utf8");
    await writeFile(join(inputDir, "03-待听写原片.mp4"), "mp4-only-data");
    await writeFile(join(brollDir, "finance-hongkong-skyline-chart.mp4"), "broll-mock-bytes");

    // 1. CLI --help
    const helpOut: string[] = [];
    const helpCode = await main(["--help"], { stdout: (t) => helpOut.push(t), stderr: () => undefined });
    expect(helpCode).toBe(0);
    expect(helpOut.join("\n")).toContain("milkfish doctor");
    expect(helpOut.join("\n")).toContain("milkfish batch");

    // 2. CLI doctor --json
    const docOut: string[] = [];
    await main(["doctor", "--dir", outDir, "--json"], {
      stdout: (t) => docOut.push(t),
      stderr: () => undefined,
    });
    const parsedDoctor = JSON.parse(docOut.join("\n")) as DoctorReport;
    expect(parsedDoctor.checks.length).toBe(7);

    // 3. CLI batch --dry-run --json with Windows-quoted input path & --broll-dir
    const batchOut: string[] = [];
    const batchCode = await main(
      [
        "batch",
        "--input",
        `"${inputDir}"`,
        "--out",
        outDir,
        "--domain",
        "finance-insurance",
        "--theme",
        "editorial-porcelain-blue",
        "--broll-dir",
        brollDir,
        "--dry-run",
        "--json",
      ],
      { stdout: (t) => batchOut.push(t), stderr: () => undefined },
    );

    expect(batchCode).toBe(0);
    const cliSummary = JSON.parse(batchOut.join("\n")) as BatchSummaryReport;
    expect(cliSummary.dryRun).toBe(true);
    expect(cliSummary.counts.total).toBe(3);
    expect(cliSummary.counts.succeeded).toBe(2);
    expect(cliSummary.counts.needsTranscript).toBe(1);
    expect(cliSummary.counts.failed).toBe(0);

    // Verify batch-summary.json & batch-summary.md written to outputDir
    const diskJson = JSON.parse(await readFile(cliSummary.summaryJsonPath, "utf8")) as BatchSummaryReport;
    expect(diskJson.counts).toEqual(cliSummary.counts);

    const diskMd = await readFile(cliSummary.summaryMdPath, "utf8");
    expect(diskMd).toContain("# Milkfish 批量成片执行汇总报告");
    expect(diskMd).toContain("演练模式（`--dry-run`");
    expect(diskMd).toContain("通过（零编造）");
    expect(diskMd).toContain("待听写单视频清单");
    expect(diskMd).toContain("01-港险分红");
    expect(diskMd).toContain("02-AI工作流");
    expect(diskMd).toContain("03-待听写原片");

    // Verify per-job storyboard.json and compliance-audit.json exist
    const pairedResult = diskJson.results.find((r) => r.jobId === "01-港险分红")!;
    expect(pairedResult.artifacts.storyboardJson).toBeTruthy();
    expect(pairedResult.artifacts.complianceJson).toBeTruthy();
    const storyboardJson = JSON.parse(await readFile(pairedResult.artifacts.storyboardJson!, "utf8"));
    expect(Array.isArray(storyboardJson.shots)).toBe(true);
    expect(storyboardJson.shots.length).toBeGreaterThan(0);
  });

  it("supports ai-creator and general-knowledge domains end-to-end in dry-run mode", async () => {
    const sandbox = await makeTempDir("milkfish-domains-");
    const aiIn = join(sandbox, "ai-in");
    const aiOut = join(sandbox, "ai-out");
    const gkIn = join(sandbox, "gk-in");
    const gkOut = join(sandbox, "gk-out");
    await mkdir(aiIn, { recursive: true });
    await mkdir(gkIn, { recursive: true });

    await writeFile(join(aiIn, "01-deepseek-vs-claude.srt"), SAMPLE_AI_SRT, "utf8");
    await writeFile(join(gkIn, "01-认知复利.md"), SAMPLE_KNOWLEDGE_MD, "utf8");

    const aiSummary = await runBatchPipeline({
      inputDir: aiIn,
      outputDir: aiOut,
      domain: "ai-creator",
      dryRun: true,
    });
    expect(aiSummary.domain).toBe("ai-creator");
    expect(aiSummary.theme).toBe("ai-cyber-slate");
    expect(aiSummary.renderPreset).toBe("ai-cyber-v2");
    expect(aiSummary.counts.succeeded).toBe(1);
    expect(aiSummary.results[0]!.compliance?.passed).toBe(true);

    const gkSummary = await runBatchPipeline({
      inputDir: gkIn,
      outputDir: gkOut,
      domain: "general-knowledge",
      dryRun: true,
    });
    expect(gkSummary.domain).toBe("general-knowledge");
    expect(gkSummary.theme).toBe("magazine-warm-amber");
    expect(gkSummary.counts.succeeded).toBe(1);
    expect(gkSummary.results[0]!.compliance?.passed).toBe(true);
  });
});
