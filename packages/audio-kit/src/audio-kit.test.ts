import { spawnSync } from "node:child_process";
import { mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import installer from "@ffmpeg-installer/ffmpeg";
import { describe, expect, it } from "vitest";
import {
  buildAudioMix, cacheSfx, resolveSfxForBeat, SFX_CATALOG, SFX_IDS, synthesizeSfx, type SfxId,
} from "./index";

async function inCache(run: (dir: string) => Promise<void>) {
  const dir = await mkdtemp(join(tmpdir(), "milkfish audio "));
  try { await run(dir); } finally { await rm(dir, { recursive: true, force: true }); }
}

describe("synthesizer", () => {
  it.each(SFX_IDS)("renders deterministic click-free stereo PCM for %s", id => {
    const wav = synthesizeSfx(id);
    expect(wav.equals(synthesizeSfx(id))).toBe(true);
    expect(wav.length).toBe(44 + SFX_CATALOG[id].durationMs * 192);
    expect(wav.toString("ascii", 0, 4)).toBe("RIFF");
    expect(wav.readUInt32LE(4)).toBe(wav.length - 8);
    expect(wav.toString("ascii", 8, 16)).toBe("WAVEfmt ");
    expect(wav.readUInt32LE(16)).toBe(16);
    expect([20, 22, 32, 34].map(i => wav.readUInt16LE(i))).toEqual([1, 2, 4, 16]);
    expect([24, 28].map(i => wav.readUInt32LE(i))).toEqual([48000, 192000]);
    expect(wav.toString("ascii", 36, 40)).toBe("data");
    expect(wav.readUInt32LE(40)).toBe(wav.length - 44);
    expect(wav.readUInt32LE(44) | wav.readUInt32LE(wav.length - 4)).toBe(0);
    let peak = 0, difference = 0;
    for (let i = 44; i < wav.length; i += 4) {
      const l = wav.readInt16LE(i), r = wav.readInt16LE(i + 2);
      peak = Math.max(peak, Math.abs(l), Math.abs(r));
      difference += Math.abs(l - r);
    }
    expect(difference).toBeGreaterThan(0);
    expect(20 * Math.log10(peak / 32768)).toBeCloseTo(-2, 2);
  });

  it("shares cache entries, repairs truncation and rejects traversal", () => inCache(async dir => {
    const file = await cacheSfx("pop", dir);
    expect(await cacheSfx("pop", dir)).toBe(file);
    await writeFile(file, "partial");
    const files = await Promise.all(Array.from({ length: 16 }, () => cacheSfx("pop", dir)));
    expect(new Set(files)).toEqual(new Set([file]));
    expect((await readFile(file)).equals(synthesizeSfx("pop"))).toBe(true);
    expect(await readdir(dir)).toHaveLength(1);
    await expect(cacheSfx("../pop" as SfxId, dir)).rejects.toThrow();
  }));

  it("allows a retry after a shared cache write fails", () => inCache(async dir => {
    const blocked = join(dir, "cache");
    await writeFile(blocked, "not a directory");
    const results = await Promise.allSettled([cacheSfx("pop", blocked), cacheSfx("pop", blocked)]);
    expect(results.map(result => result.status)).toEqual(["rejected", "rejected"]);
    await rm(blocked);
    const file = await cacheSfx("pop", blocked);
    expect((await readFile(file)).equals(synthesizeSfx("pop"))).toBe(true);
  }));
});

it("covers 12 cues across domains, alternates repeats and preserves silence", () => {
  const intents = ["impact", "overview", "analogy", "explain", "evidence", "summary", "quote",
    "list", "focus", "compare", "risk", "reveal", "transition", "reversal"];
  const used = new Set<SfxId>();
  for (const domain of ["finance-insurance", "ai-creator", "product", "general-knowledge"]) {
    for (const intent of intents) {
      const id = resolveSfxForBeat({ domain, intent })!;
      used.add(id);
      expect(resolveSfxForBeat({ domain, intent, previousSfx: id })).not.toBe(id);
    }
  }
  expect(used.size).toBe(12);
  expect(used).toEqual(new Set(SFX_IDS));
  expect(resolveSfxForBeat({ intent: "focus", domain: "finance" })).toBe("cash-chime");
  expect(resolveSfxForBeat({ intent: "list", domain: "AI" })).toBe("typewriter-tick");
  for (const intent of ["none", "constructor"]) expect(resolveSfxForBeat({ intent })).toBeNull();
});

const source = (expr: string) => ["-f", "lavfi", "-i", expr];
function ffmpeg(args: string[], input?: Buffer) {
  const result = spawnSync(process.env.FFMPEG_PATH || installer.path,
    ["-hide_banner", "-nostats", ...args], { input, maxBuffer: 16 << 20, timeout: 12000 });
  if (result.error) throw result.error;
  if (result.status !== 0) throw Error(result.stderr.toString());
  return result;
}
function decode(inputs: string[], mix: ReturnType<typeof buildAudioMix>) {
  return ffmpeg([...inputs, ...mix.args, "-f", "f32le", "pipe:1"]).stdout;
}
function measure(pcm: Buffer) {
  const log = ffmpeg(["-f", "f32le", "-ar", "48000", "-ac", "2", "-i", "pipe:0",
    "-af", "loudnorm=print_format=json", "-f", "null", "-"], pcm).stderr.toString();
  const stats = JSON.parse(log.slice(log.lastIndexOf("{")));
  if (process.env.AUDIO_METRICS) console.log(stats.input_i, stats.input_tp);
  return { lufs: Number(stats.input_i), truePeak: Number(stats.input_tp) };
}

// Measure one frequency over an integer number of periods, ignoring other stems.
function tone(pcm: Buffer, hz: number, startMs: number, lengthMs = 200) {
  let x = 0, y = 0;
  for (let i = 0; i < lengthMs * 48; i++) {
    const sample = pcm.readFloatLE((startMs * 48 + i) * 8);
    const phase = 2 * Math.PI * i * hz / 48000;
    x += sample * Math.cos(phase);
    y += sample * Math.sin(phase);
  }
  return 20 * Math.log10(2 * Math.hypot(x, y) / (lengthMs * 48));
}

describe("mix graph", () => {
  it("rejects non-numeric controls, invalid ranges and arbitrary IDs", () => {
    const event = { id: "pop", atMs: 0 } as const;
    for (const invalid of [{ atMs: "1;[0:a]anull" }, { atMs: -1 }, { atMs: .5 }, { gainDb: NaN },
      { fadeInMs: Infinity }, { fadeOutMs: 175 }, { id: "__proto__" }]) {
      expect(() => buildAudioMix({ events: [{ ...event, ...invalid } as typeof event] })).toThrow();
    }
    expect(() => buildAudioMix({ bgm: { duckDb: 15 } })).toThrow();
    expect(() => buildAudioMix({ bgm: { gainDb: "0[mixed]" as never } })).toThrow();
  });

  it("aligns two real cues to milliseconds, with independent gains and fades", () => inCache(async dir => {
    const path = await cacheSfx("pop", dir);
    const events = [137, 621].map((atMs, i) => ({ id: "pop" as const, atMs, gainDb: -6 * (i + 1) }));
    const mix = buildAudioMix({ events });
    expect(mix).toEqual(buildAudioMix({ events }));
    expect(mix.filters.join(";")).toContain("adelay=137|137");
    expect(mix.filters.join(";")).toContain("afade=t=out");
    const pcm = decode([...source("anullsrc=r=48000:cl=stereo,atrim=end=2"), "-i", path, "-i", path], mix);
    expect(pcm.length).toBe(2 * 48000 * 8);
    for (const { atMs, gainDb } of events) {
      const segment = pcm.subarray((atMs - 5) * 384, (atMs + 175) * 384);
      let peak = 0, onset = -1;
      for (let i = 0; i < segment.length; i += 8) {
        peak = Math.max(peak, Math.abs(segment.readFloatLE(i)));
        if (peak > .001 && onset < 0) onset = i / 384 - 5;
      }
      expect(Math.abs(onset)).toBeLessThan(1);
      expect(20 * Math.log10(peak)).toBeCloseTo(gainDb - 2, 0);
    }
  }));

  it("measures narration loudness and true peak by a second FFmpeg pass", () => {
    const pcm = decode(source("sine=f=440:r=44100:d=5"), buildAudioMix());
    const stats = measure(pcm);
    expect(stats.lufs).toBeCloseTo(-14, 0);
    expect(stats.truePeak).toBeLessThanOrEqual(-1.5);
  });

  it("keeps a short voice audible when music ends early", () => {
    const pcm = decode([...source("sine=f=440:r=48000:d=0.25"),
      ...source("sine=f=1000:r=48000:d=0.1")], buildAudioMix({ bgm: {} }));
    expect(pcm.length).toBe(250 * 384);
    expect(tone(pcm, 440, 150, 50)).toBeGreaterThan(-30);
  });

  it.each([10, 14])("applies a %i dB duck with no effects", duckDb => {
    const pcm = decode([...source("aevalsrc='0.2*sin(2*PI*440*t)*between(t,1,2)':s=48000:d=2.5"),
      ...source("sine=f=1000:r=48000:d=3")], buildAudioMix({ bgm: { duckDb } }));
    expect(tone(pcm, 1000, 400) - tone(pcm, 1000, 1500)).toBeCloseTo(duckDb, 0);
  });

  it("ducks the bed during speech and releases in pauses with all 12 cues loaded", () => inCache(async dir => {
    const mix = buildAudioMix({ events: SFX_IDS.map(id => ({ id, atMs: 3400, gainDb: 6 })), bgm: {} });
    const inputs = source("aevalsrc='0.2*sin(2*PI*440*t)*between(t,1,2)':s=48000:d=5");
    for (const { id } of mix.sfxInputs) inputs.push("-i", await cacheSfx(id, dir));
    const pcm = decode([...inputs, ...source("sine=f=1000:r=48000:d=4")], mix);
    expect(pcm.length).toBe(5 * 48000 * 8);
    const baseline = tone(pcm, 1000, 400);
    if (process.env.AUDIO_METRICS) console.log(baseline, tone(pcm, 1000, 1500), tone(pcm, 1000, 3000));
    expect(baseline - tone(pcm, 1000, 1500)).toBeCloseTo(12, 0);
    expect(tone(pcm, 1000, 3000)).toBeCloseTo(baseline, 1);
    let peak = 0;
    for (let i = 0; i < pcm.length; i += 4) peak = Math.max(peak, Math.abs(pcm.readFloatLE(i)));
    expect(peak).toBeGreaterThan(.75);
    expect(peak).toBeLessThan(.85);
    expect(measure(pcm).truePeak).toBeLessThanOrEqual(-1.5);
  }), 15000);
});
