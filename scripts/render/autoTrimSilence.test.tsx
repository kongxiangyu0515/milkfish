import { tmpdir } from "node:os";
import { join } from "node:path";
import { ffmpeg, scratch } from "./media";
import { describe, expect, it } from "vitest";
import { directStoryboard, parseSubtitles, toStoryboardSpec } from "@milkfish/director";
import { productionBoard } from "./art";
import { autoTrimSilence, cutFilters, remapSrt, silenceCuts, timelineMap, trimmedMs } from "./autoTrimSilence";
import { composition } from "./render";
import { presetForeground, presetLayout } from "./preset";

describe("automatic edit", () => {
  it("detects sustained silence with FFmpeg but keeps short breaths", async () => {
    await scratch(join(tmpdir(), "probe.wav"), async dir => {
      const file = join(dir, "silence.wav");
      ffmpeg("-f", "lavfi", "-i", "anullsrc=r=48000:cl=stereo", "-t", "2", file);
      const range = { startMs: 300, durationMs: 1200, cuts: [] };
      expect(autoTrimSilence(file, range).cuts).toEqual([{ startMs: 200, endMs: 1000 }]);
      expect(autoTrimSilence(file, { ...range, durationMs: 800 }).cuts).toEqual([]);
    });
  });

  const cuts = silenceCuts("silence_start: 1.02\nsilence_end: 2.96\nsilence_start: 7", 9000);
  const edit = { startMs: 500, durationMs: 9000, cuts };
  it("shares exact boundaries across video frames, PCM blocks and cues including trailing silence", () => {
    expect(cuts).toEqual([{startMs:1200,endMs:2800},{startMs:7200,endMs:8800}]);
    expect(timelineMap(edit).map(p => p.trimmedMs)).toEqual([0,1200,1200,5600,5600,5800]);
    expect(trimmedMs(edit, 2567)).toBe(1200);
    expect(cutFilters(cuts).video).toContain("between(n,36,83)");
    expect(cutFilters(cuts).audio).toContain("between(n,12,27)");
    expect(cutFilters([])).toEqual({video:"",audio:""});
  });

  const clip = { startMs: 30500, durationMs: 10000, cuts: [{ startMs: 2000, endMs: 4000 }] };
  it("drops five-ms fragments at both clip edges and both sides of the silence without moving neighbours", () => {
    const input = [
      "00:00:28,000 --> 00:00:30,505\n跨越选区起点的残片",
      "00:00:31,000 --> 00:00:32,000\n保留第一句",
      "00:00:32,495 --> 00:00:33,500\n跨越静音起点的残片",
      "00:00:33,500 --> 00:00:34,505\n跨越静音终点的残片",
      "00:00:35,000 --> 00:00:36,000\n保留第二句",
      "00:00:40,495 --> 00:00:43,000\n跨越选区终点的残片",
    ].join("\n\n");
    const result = parseSubtitles(remapSrt(input, clip));
    expect(result.sentences.map(c => [c.text, c.startMs, c.endMs])).toEqual([
      ["保留第一句", 500, 1500], ["保留第二句", 2500, 3500],
    ]);
  });

  it("uses the subtitle parser's exact token minimum, including spaces and Unicode", () => {
    const input = "00:00:30,000 --> 00:00:30,502\n📌 甲";
    const output = remapSrt(input, clip);
    expect(parseSubtitles(output).sentences[0]).toMatchObject({ text: "📌 甲", startMs: 0, endMs: 2 });
    expect(remapSrt(input + "乙", clip)).toBe("");
  });

  it("round-trips escaped text without turning it into SRT syntax", () => {
    const input = "00:00:31,000 --> 00:00:32,000\n&lt;b&gt; --&gt; &amp;lt;";
    expect(parseSubtitles(remapSrt(input, clip)).source).toBe("<b> --> &lt;");
  });

  const srt = "1\n00:00:00,200 --> 00:00:02,010\n接下来。\n\n2\n00:00:02,020 --> 00:00:02,800\n停顿。\n\n3\n00:00:03,321 --> 00:00:08,100\n甲:12万元，乙:18万元。";
  it("drops collapsed cues and anchors the visual and sound to the keyword in the remapped caption", async () => {
    const transcript = parseSubtitles(remapSrt(srt, edit));
    expect(transcript.sentences.map(s => [s.startMs,s.endMs])).toEqual([[0,1200],[1221,5600]]);
    const board = toStoryboardSpec(await directStoryboard(transcript), {title:"test",aspectRatio:"9:16",fps:30});
    for (const shot of board.shots) shot.layoutMode = presetLayout(shot.effectId);
    const {resolvedShots} = productionBoard(board);
    expect(resolvedShots[0]?.startMs).toBe(1747); // 1221 ms cue start + 526 ms keyword offset
    const porcelain = presetForeground("finance-porcelain-v2", transcript);
    const graph = composition(resolvedShots,true,porcelain.windows,edit).join(" ");
    expect(graph).toContain("adelay=1747|1747");
    expect(resolvedShots[0]?.endMs).toBeLessThanOrEqual(transcript.durationMs); // frame 168 is outside the transcript
    expect(graph).toContain("between(n,53,167)");
    const svg = porcelain.draw(resolvedShots[0],2000);
    expect(svg).toContain("正式保单条款");
    expect(svg.replace(/<[^>]+>/g, "")).toContain("甲:12万元，乙:18万元");
    expect(svg).not.toMatch(/NaN|undefined/);
    expect(presetForeground("ai-cyber-v2",transcript).draw(resolvedShots[0],2000)).not.toContain("保单");
  });
});
