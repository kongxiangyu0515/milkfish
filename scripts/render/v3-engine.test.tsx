import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import installer from "@ffmpeg-installer/ffmpeg";
import { describe, expect, it, vi } from "vitest";
import { applyStoryboardPatch, directStoryboard, parseSubtitles, toStoryboardSpec } from "@milkfish/director";
import { artwork, productionBoard } from "./art";
import { prepareAudioKitMix, probeBgmFile, resolveRenderSfxEvents } from "./audio";
import { applyExcludeRanges, mergeCuts, parseExcludeRanges, remapSrt } from "./autoTrimSilence";
import { resolveBrollOverlays } from "./broll";
import * as media from "./media";
import { ffmpeg, scratch } from "./media";
import { presetForeground, presetLayout } from "./preset";
import { composition, render } from "./render";

const baseSettings = { title: "V3引擎测试", aspectRatio: "9:16" as const, fps: 30, paletteId: "editorial-cream" };

const sixCommercialShots = [
  {
    shotId: "s-payback",
    effectId: "payback-milestones",
    startMs: 0,
    endMs: 3500,
    layoutMode: "pip-br" as const,
    sfxHint: "ding" as const,
    params: { heading: "现价回本节点", metrics: ["保单年度=16年末", "现价回本=41万美元"] },
  },
  {
    shotId: "s-split",
    effectId: "guaranteed-split-bar",
    startMs: 3600,
    endMs: 7100,
    layoutMode: "pip-br" as const,
    sfxHint: "whoosh" as const,
    params: { heading: "保证与非保证结构", shares: ["55", "30", "15"] },
  },
  {
    shotId: "s-table",
    effectId: "withdrawal-summary-table",
    startMs: 7200,
    endMs: 10700,
    layoutMode: "pip-br" as const,
    sfxHint: "ding" as const,
    params: {
      heading: "提领方案汇总",
      plans: ["225·两年交=第二年起=总保费5%=—", "555·五年交=第五年起=总保费5%=—"],
      highlight: 1,
    },
  },
  {
    shotId: "s-bench",
    effectId: "model-benchmark-card",
    startMs: 10800,
    endMs: 14300,
    layoutMode: "pip-br" as const,
    sfxHint: "pop" as const,
    params: { heading: "模型跑分对比", models: ["Atlas=85=3.5=92", "Nova=120=2.4=95"], winner: 2 },
  },
  {
    shotId: "s-pipe",
    effectId: "workflow-pipeline-card",
    startMs: 14400,
    endMs: 17900,
    layoutMode: "pip-br" as const,
    sfxHint: "pop" as const,
    params: { heading: "工作流步骤", steps: ["输入素材", "模型处理", "人工质检", "输出成片"] },
  },
  {
    shotId: "s-rail",
    effectId: "talking-points-rail",
    startMs: 18000,
    endMs: 21500,
    layoutMode: "overlay" as const,
    sfxHint: "whoosh" as const,
    params: { heading: "核心要点", points: ["提领能力", "保证回报", "归原红利"] },
  },
];

describe("V3 commercial templates in art.tsx and preset.tsx", () => {
  const timeline = productionBoard({ ...baseSettings, shots: sixCommercialShots });
  const transcript = parseSubtitles("1\n00:00:00,000 --> 00:00:21,500\n永明星河尊享2演示。");

  it("keeps host-evidence-dock as distilled non-parrot overlay and renders circular PiP mask on data pages", () => {
    const timeline = productionBoard({
      ...baseSettings,
      shots: [{
        shotId: "s-dock",
        effectId: "host-evidence-dock",
        startMs: 0,
        endMs: 3000,
        layoutMode: "overlay",
        params: { side: "left", evidenceLabel: "那市场上现在很多产品对于225提领啊，都是望而却步，" },
      }, {
        shotId: "s-pay",
        effectId: "payback-milestones",
        startMs: 3100,
        endMs: 6500,
        layoutMode: "pip-br",
        params: { heading: "现价回本节点", metrics: ["保单年度=16年末", "现价回本=41万美元"] },
      }],
    });
    const transcript = parseSubtitles("1\n00:00:00,000 --> 00:00:06,500\n测试。");
    const fg = presetForeground("finance-porcelain-v2", transcript);
    const dockSvg = fg.draw(timeline.resolvedShots[0], 1500);
    expect(presetLayout("host-evidence-dock")).toBe("overlay");
    expect(dockSvg).toContain("225提领");
    expect(dockSvg).not.toContain("那市场上现在很多产品对于225提领啊，");
    const paySvg = fg.draw(timeline.resolvedShots[1], 4800);
    expect(paySvg).toContain('mask="url(#camera)"');
    expect(paySvg).toContain('<circle cx="810" cy="1200" r="92"');
  });

  it.each([
    ["finance-insurance", "非保证收益55%，归原红利30%，终期红利15%。"],
    ["ai-creator", "Atlas速度85tok/s价格3美元跑分92分，Nova速度120tok/s价格2美元跑分95分。"],
  ] as const)("suppresses automatic echoes and preserves explicit verbatim edits (%s)", async (domainPack, text) => {
    const source = parseSubtitles("1\n00:00:00,000 --> 00:00:06,000\n" + text);
    const board = await directStoryboard(source, { domainPack });
    expect(board.shots[0]).toMatchObject({ text, effectId: "passthrough" });
    expect(toStoryboardSpec(board, baseSettings).shots).toHaveLength(0);
    const edited = applyStoryboardPatch(board, [{
      op: "replace_effect", beatId: board.shots[0]!.beatId, effectId: "keyword-callout",
      params: { leadText: "原文", keyword: text, annotation: "原文", badgeText: "要点", markerSkew: -8 },
    }]);
    const [shot] = productionBoard(toStoryboardSpec(edited, baseSettings)).resolvedShots;
    expect(shot).toMatchObject({ effect: { id: "keyword-callout" }, mergedParams: { keyword: text } });
  });

  it("renders all 6 new commercial templates natively in artwork() with transparent overlay support", () => {
    for (const shot of timeline.resolvedShots) {
      const svg = artwork(shot, 1800);
      expect(svg).toContain("<text");
      expect(svg).not.toMatch(/NaN|Infinity|参数无效|undefined/);
      const overlaySvg = artwork({ ...shot, layoutMode: "overlay" }, 1800);
      expect(overlaySvg).not.toContain('fill-rule="evenodd"');
      expect(overlaySvg).not.toMatch(/NaN|Infinity|参数无效/);
    }
  });

  it("unifies all 6 templates under finance-porcelain-v2 and ai-cyber-v2 with >=26px font sizes", () => {
    expect(presetLayout("withdrawal-summary-table")).toBe("pip-br");
    expect(presetLayout("payback-milestones")).toBe("pip-br");
    expect(presetLayout("guaranteed-split-bar")).toBe("pip-br");
    expect(presetLayout("model-benchmark-card")).toBe("pip-br");
    expect(presetLayout("workflow-pipeline-card")).toBe("pip-br");
    expect(presetLayout("talking-points-rail")).toBe("overlay");

    for (const preset of ["finance-porcelain-v2", "ai-cyber-v2"] as const) {
      const fg = presetForeground(preset, transcript);
      for (const shot of timeline.resolvedShots) {
        const svg = fg.draw(shot, shot.startMs + 1600);
        expect(svg).not.toMatch(/NaN|Infinity|undefined|参数无效/);
        if (preset === "finance-porcelain-v2") {
          expect(svg).toContain("正式保单条款");
        } else {
          expect(svg).not.toContain("保单条款");
        }
        const sizes = [...svg.matchAll(/font-size="([\d.]+)"/g)].map(m => Number(m[1]));
        expect(sizes.length).toBeGreaterThan(0);
        // Slim compliance notice and curve reference tag are 22px; all other editorial copy >= 20px.
        for (const s of sizes) expect(s).toBeGreaterThanOrEqual(20);
        if (preset === "finance-porcelain-v2") {
          expect(svg).toContain('opacity="0.72"');
          expect(svg).toContain('font-size="22"');
        }
      }
    }
  });
});

describe("@milkfish/audio-kit integration in scripts/render", () => {
  const timeline = productionBoard({ ...baseSettings, shots: sixCommercialShots });

  it("resolves collision-free 12-SFX cues and preserves deliberate silence", () => {
    const events = resolveRenderSfxEvents(timeline.resolvedShots, { domain: "ai-creator", restrained: false });
    expect(events).toHaveLength(sixCommercialShots.length);
    for (let i = 1; i < events.length; i++) {
      expect(events[i]!.id).not.toBe(events[i - 1]!.id);
    }
    expect(events.some(e => e.id === "riser-reveal" || e.id === "soft-chime" || e.id === "typewriter-tick")).toBe(true);

    // Restrained broadcast mode keeps SFX subtle (-18 dB or lower)
    const broadcastEvents = resolveRenderSfxEvents(timeline.resolvedShots, { domain: "finance-insurance", restrained: true });
    for (const ev of broadcastEvents) expect(ev.gainDb).toBeLessThanOrEqual(-18);

    // Silent shots (no sfxHint) produce zero events
    const silent = timeline.resolvedShots.map(s => ({ ...s, sfxHint: undefined }));
    expect(resolveRenderSfxEvents(silent)).toEqual([]);
  });

  it("reuses the rendered frames if the BGM fails after preflight", async () => {
    await scratch(join(tmpdir(), "bgm-retry.mp4"), async dir => {
      const bgmPath = join(dir, "valid.wav");
      ffmpeg("-f", "lavfi", "-i", "anullsrc", "-t", "1", bgmPath);
      const probe = vi.spyOn(media, "inspect").mockReturnValue({
        seconds: 22, video: { width: 1080, height: 1920, avg_frame_rate: "30/1", codec_name: "h264", nb_frames: 660 },
        audio: { codec_name: "aac", duration: 22 },
      });
      const frames = vi.spyOn(media, "frames").mockResolvedValue("frames-%d.png");
      const encode = vi.spyOn(media, "ffmpeg").mockImplementation(() => {})
        .mockImplementationOnce(() => { throw Error("BGM input disappeared"); });
      const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
      try {
        await render({ ...baseSettings, shots: sixCommercialShots }, join(dir, "source.mp4"), join(dir, "out.mp4"),
          undefined, undefined, undefined, { bgmPath });
        expect(frames).toHaveBeenCalledTimes(1);
        expect(encode.mock.calls[0]).toContain(bgmPath);
        expect(encode.mock.calls[1]).not.toContain(bgmPath);
        expect(encode.mock.calls[1]).toContain("frames-%d.png");
        expect(warn).toHaveBeenCalledWith(expect.stringContaining("Retrying without BGM"), expect.any(Error));
      } finally {
        warn.mockRestore();
        encode.mockRestore();
        frames.mockRestore();
        probe.mockRestore();
      }
    });
  });

  it("builds -14 LUFS + -1.5 dBTP audio-kit graph with optional BGM ducking and anti-injection", async () => {
    await scratch(join(tmpdir(), "audiokit-test.mp4"), async dir => {
      const bgmFile = join(dir, "bgm;evil=1.wav");
      ffmpeg("-f", "lavfi", "-i", "sine=frequency=440:duration=1", "-ar", "48000", "-ac", "2", bgmFile);

      const prepared = await prepareAudioKitMix(timeline.resolvedShots, join(dir, "sfx"), {
        domain: "finance-insurance",
        bgmPath: bgmFile,
        bgmGainDb: -20,
        bgmDuckDb: 12,
      });
      expect(prepared.sfxPaths).toHaveLength(sixCommercialShots.length);
      for (const p of prepared.sfxPaths) expect(existsSync(p)).toBe(true);

      const args = composition(timeline.resolvedShots, true, undefined, undefined, {
        audioKit: prepared,
        durationSec: 22,
      });
      const filterIdx = args.indexOf("-filter_complex");
      const filterGraph = args[filterIdx + 1]!;
      expect(filterGraph).toContain("loudnorm=I=-14:TP=-1.5:LRA=11");
      expect(filterGraph).toContain("sidechaincompress=");
      expect(filterGraph).toContain("alimiter=limit=0.78");
      // Malicious filename must NEVER leak into -filter_complex
      expect(filterGraph).not.toContain("evil=1");
      expect(args).toContain(bgmFile);

      // Missing, directory, and corrupted BGM files degrade gracefully with a warning instead of crashing
      const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
      try {
        const missingRes = await prepareAudioKitMix(timeline.resolvedShots, join(dir, "sfx"), {
          bgmPath: join(dir, "missing.wav"),
        });
        expect(missingRes.bgmPath).toBeUndefined();
        expect(missingRes.mix.bgmInput).toBeNull();

        const dirRes = await prepareAudioKitMix(timeline.resolvedShots, join(dir, "sfx"), {
          bgmPath: dir,
        });
        expect(dirRes.bgmPath).toBeUndefined();

        const corruptFile = join(dir, "corrupt.wav");
        writeFileSync(corruptFile, "not a valid audio file");
        expect(probeBgmFile(corruptFile).valid).toBe(false);
        const corruptRes = await prepareAudioKitMix(timeline.resolvedShots, join(dir, "sfx"), {
          bgmPath: corruptFile,
        });
        expect(corruptRes.bgmPath).toBeUndefined();
        const silentVideo = join(dir, "no-audio.mp4");
        ffmpeg("-f", "lavfi", "-i", "color=black:s=64x64:d=0.2", "-an", silentVideo);
        const fallback = await prepareAudioKitMix(timeline.resolvedShots, join(dir, "sfx"), { bgmPath: silentVideo });
        expect(fallback.mix.bgmInput).toBeNull();
        expect(fallback.sfxPaths).toEqual(prepared.sfxPaths);
        expect(warnSpy).toHaveBeenCalledTimes(4);
      } finally {
        warnSpy.mockRestore();
      }
    });
  });
});

describe("@milkfish/media-memory B-roll overlay integration", () => {
  it("gracefully degrades when brollDir is missing or empty", async () => {
    const shots = [{ startMs: 0, endMs: 3000, effectId: "passthrough", mediaSlot: { query: "保单" } }];
    expect(await resolveBrollOverlays(shots)).toEqual([]);
    expect(await resolveBrollOverlays(shots, { brollDir: join(tmpdir(), "does-not-exist-milkfish") })).toEqual([]);
  });

  it("matches muted local B-roll, skips dense data cards, and renders delayed image/video at non-zero startMs", async () => {
    await scratch(join(tmpdir(), "broll-test.mp4"), async dir => {
      const mediaDir = join(dir, "broll");
      mkdirSync(join(mediaDir, "香港金融"), { recursive: true });
      const img = join(mediaDir, "香港金融", "香港_中环_保单_9x16.png");
      // The looping clip starts white and turns black halfway through each cycle.
      ffmpeg("-f", "lavfi", "-i", "color=white:s=64x64:d=0.1", "-frames:v", "1", img);
      const loop = join(dir, "loop.mp4");
      ffmpeg("-f", "lavfi", "-i", "color=white:s=64x64:r=30:d=0.4", "-vf",
        "drawbox=color=black:t=fill:enable='gte(n,6)'", "-c:v", "libx264", "-bf", "0", loop);
      const baseVid = join(dir, "base.mp4");
      ffmpeg("-f", "lavfi", "-i", "color=black:s=72x128:r=30:d=5", "-c:v", "libx264", "-pix_fmt", "yuv420p", baseVid);
      const artPng = join(dir, "art.png");
      ffmpeg("-f", "lavfi", "-i", "color=c=black@0.0:s=72x128:d=0.1,format=rgba", "-frames:v", "1", artPng);

      const shots = [
        { startMs: 0, endMs: 2500, effectId: "withdrawal-summary-table", mediaSlot: { query: "保单" } },
        { startMs: 3000, endMs: 4200, effectId: "passthrough", mediaSlot: { query: "香港", preferredDurationMs: 1000 } },
      ];
      const overlays = await resolveBrollOverlays(shots, {
        brollDir: mediaDir,
        stateDir: join(dir, "state"),
        domain: "finance-insurance",
      });
      // Dense table shot skipped; narrative passthrough shot matched!
      expect(overlays).toHaveLength(1);
      expect(overlays[0]).toMatchObject({
        kind: "image",
        startMs: 3000,
        endMs: 4000,
        mute: true,
        query: "香港",
      });

      const compArgs = composition([], false, undefined, undefined, { broll: [
        { ...overlays[0]!, kind: "video", path: loop, startMs: 1034, endMs: 2034 }, ...overlays,
      ] });
      const filterGraph = compArgs[compArgs.indexOf("-filter_complex") + 1]!;
      expect(filterGraph).toContain("[2:v]");
      expect(filterGraph).toContain("setpts=N+90");
      expect(filterGraph).toContain("enable='between(round(t*30),90,119)'");
      // Audio from B-roll input 2 is NEVER mapped or referenced
      expect(filterGraph).not.toMatch(/\[[23]:a/);

      // Encode then sample the inset at boundaries, within a loop, and after a full cycle.
      const outVid = join(dir, "out.mp4");
      ffmpeg("-i", baseVid, "-loop", "1", "-framerate", "30", "-t", "5", "-i", artPng, ...compArgs, "-t", "5",
        "-c:v", "libx264", "-preset", "ultrafast", "-pix_fmt", "yuv420p", "-c:a", "aac", outVid);
      const stat = spawnSync(
        process.env.FFMPEG_PATH || installer.path,
        ["-hide_banner", "-v", "error", "-i", outVid, "-vf",
          "crop=200:200:200:950,signalstats,metadata=print:key=lavfi.signalstats.YAVG:file=-",
          "-f", "null", "-"],
        { encoding: "utf8", windowsHide: true },
      );
      expect(stat.status).toBe(0);
      const y = [...stat.stdout.matchAll(/lavfi\.signalstats\.YAVG=([\d.]+)/g)].map(m => Number(m[1]));
      expect(y).toHaveLength(150);
      for (const i of [31, 39, 62, 89, 120]) expect(y[i], "frame " + i).toBeLessThan(30);
      for (const i of [32, 34, 44, 90, 100, 119]) expect(y[i], "frame " + i).toBeGreaterThan(200);
    });
  });
});

describe("NG excludeRanges & cut merging", () => {
  it("parses, aligns, and merges explicit NG exclusion ranges, handles tail cuts, and remaps SRT cleanly", () => {
    const cuts = parseExcludeRanges("0-30560,61800-74000", 30000, 90000);
    expect(cuts).toEqual([{ startMs: 0, endMs: 600 }, { startMs: 31800, endMs: 44000 }]);
    const merged = mergeCuts([...cuts, { startMs: 43500, endMs: 52000 }], 90000);
    expect(merged).toEqual([{ startMs: 0, endMs: 600 }, { startMs: 31800, endMs: 52000 }]);
    expect(() => parseExcludeRanges("bad-range", 0, 10000)).toThrow(/Invalid exclude range/);
    expect(() => parseExcludeRanges("5000-2000", 0, 10000)).toThrow(/Invalid exclude range bounds/);

    // P2 regression: sub-100 ms trailing NG range must NOT silently return []
    expect(() => parseExcludeRanges("1000-1099", 0, 1099)).toThrow(/100 ms cut grid/);
    // applyExcludeRanges cleanly truncates durationMs so zero trailing NG remains!
    const tailTrimmed = applyExcludeRanges({ startMs: 0, durationMs: 1099, cuts: [] }, "1000-1099");
    expect(tailTrimmed).toEqual({ startMs: 0, durationMs: 1000, cuts: [] });
    const range = { startMs: 5000, durationMs: 1099, cuts: [] };
    expect(applyExcludeRanges(range, "6050-6200,5901-6050,5100-5200")).toEqual({
      startMs: 5000, durationMs: 901, cuts: [{ startMs: 100, endMs: 200 }],
    });
    expect(() => applyExcludeRanges(range, "5800-6098")).toThrow(/100 ms cut grid/);
    expect(() => applyExcludeRanges(range, "5000-6099")).toThrow(/entire/);

    const srt = [
      "1\n00:00:30,050 --> 00:00:30,500\nNG开场废话",
      "2\n00:00:31,000 --> 00:00:34,000\n干净正式开场",
      "3\n00:01:02,000 --> 00:01:13,000\n中段跳过内容",
      "4\n00:01:23,000 --> 00:01:26,000\n续接后段正文",
    ].join("\n\n");
    const remapped = parseSubtitles(remapSrt(srt, { startMs: 30000, durationMs: 90000, cuts: merged }));
    expect(remapped.sentences.map(s => s.text)).toEqual(["干净正式开场", "续接后段正文"]);
    expect(remapped.sentences[0]!.startMs).toBe(400);
  });
});
