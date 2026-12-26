import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { join } from "node:path";
import { assertSfx, SFX_CATALOG, type SfxId } from "./catalog";

export const SAMPLE_RATE = 48000;
const tau = 2 * Math.PI;
const wave = (cycles: number) => Math.sin(tau * cycles);
const decay = (t: number, seconds: number) => Math.exp(-t / seconds);
const bell = (t: number, frequency: number, release: number) =>
  t < 0 ? 0 : (1 - decay(t, .002)) * (
    wave(t * frequency) * decay(t, release) +
    .34 * wave(t * frequency * 2.013) * decay(t, release * .54) +
    .15 * wave(t * frequency * 3.91) * decay(t, release * .21)
  );

// Local PRNG and two one-pole filters give each render its own band-limited air layer.
function channel(id: SfxId, side: -1 | 1) {
  let state = 0x6de31 + side;
  let low = 0, high = 0;
  const tune = 1 + side * .0014;
  return (t: number, p: number): number => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    const noise = state / 2147483648 - 1;
    const sweep = id === "swoosh-transition" ? 1 - p : p;
    low += (.018 + sweep * .12) * (noise - low);
    high += (.13 + sweep * .58) * (noise - high);
    const air = high - low;
    switch (id) {
      case "impact-boom": {
        // Integrate an exponential pitch fall. Keep the bass centered for mono playback.
        const phase = 54 * t + 6 * (1 - decay(t, .035));
        return (wave(phase) + .34 * wave(phase * 2)) * decay(t, .18)
          + air * 3 * decay(t, .048) + .21 * low * decay(t, .28);
      }
      case "ding": return bell(t, 1318.51 * tune, .135);
      case "whoosh": return air * Math.sin(Math.PI * p) ** 2 * (1 + side * (p - .5));
      case "pop":
        return (wave(330 * t + 5800 * t * t) + .23 * air) * decay(t, .029);
      case "riser-reveal":
        return (wave((265 * t + 540 * t * t) * tune) * .38 + air) *
          Math.sin(Math.PI * p) ** 2 * p + .46 * bell(t - .61, 1568 * tune, .065);
      case "page-flip":
        return air * (decay(Math.abs(t - .047), .013) + .62 * decay(Math.abs(t - .16), .046))
          + .15 * low * decay(Math.abs(t - .22), .025);
      case "cash-chime":
        return .71 * bell(t, 987.77 * tune, .078) + bell(t - .112, 1479.98 * tune, .126)
          + .25 * air * decay(t, .03);
      case "alert-pulse": {
        const u = t < .22 ? t : t - .22;
        return (1 - decay(u, .003)) * decay(u, .041) *
          (wave(690 * u) + .38 * wave(730 * tune * u) + .14 * air);
      }
      case "typewriter-tick":
        return (noise + .6 * wave(2340 * t)) * decay(t, .005)
          + (.7 * air + .34 * wave(775 * t)) * decay(Math.abs(t - .029), .008);
      case "swoosh-transition":
        return (air + .14 * wave((720 * t - 480 * t * t) * tune)) *
          Math.sin(Math.PI * p) ** 3 * (1 - side * (p - .5));
      case "soft-chime":
        return bell(t, 523.25 * tune, .26) + .57 * bell(t - .068, 784 * tune, .22)
          + .35 * bell(t - .134, 1046.5 * tune, .21);
      case "sub-drop": {
        const phase = 36 * t + 17 * (1 - decay(t, .14));
        return (wave(phase) + .31 * wave(2 * phase) + .09 * air) * decay(t, .34);
      }
    }
  };
}

function header(frames: number) {
  const data = Buffer.alloc(44);
  data.write("RIFF", 0);
  data.writeUInt32LE(36 + frames * 4, 4);
  data.write("WAVEfmt ", 8);
  data.writeUInt32LE(16, 16);
  data.writeUInt16LE(1, 20);
  data.writeUInt16LE(2, 22);
  data.writeUInt32LE(SAMPLE_RATE, 24);
  data.writeUInt32LE(SAMPLE_RATE * 4, 28);
  data.writeUInt16LE(4, 32);
  data.writeUInt16LE(16, 34);
  data.write("data", 36);
  data.writeUInt32LE(frames * 4, 40);
  return data;
}

export function synthesizeSfx(id: SfxId): Buffer {
  assertSfx(id);
  const frames = SFX_CATALOG[id].durationMs * 48;
  const samples = new Float64Array(frames * 2);
  const left = channel(id, -1), right = channel(id, 1);
  let peak = 0;
  for (let i = 0; i < frames; i++) {
    const t = i / SAMPLE_RATE, p = i / (frames - 1);
    const envelope = Math.sin(Math.PI / 2 * Math.min(1, i / 48, (frames - 1 - i) / 720)) ** 2;
    const l = left(t, p) * envelope, r = right(t, p) * envelope;
    samples[2 * i] = l;
    samples[2 * i + 1] = r;
    peak = Math.max(peak, Math.abs(l), Math.abs(r));
  }
  const wav = Buffer.alloc(44 + frames * 4);
  header(frames).copy(wav);
  const scale = 32767 * 10 ** (-2 / 20) / peak;
  samples.forEach((sample, i) => wav.writeInt16LE(Math.round(sample * scale), 44 + i * 2));
  return wav;
}

// Concurrent replacements of the same file can fail with EPERM on Windows.
const pendingCache = new Map<string, Promise<string>>();

/** Use a trusted cache directory. Bump the filename version when DSP changes. */
export async function cacheSfx(id: SfxId, directory: string): Promise<string> {
  assertSfx(id);
  const file = join(directory, id + "-v1.wav");
  const pending = pendingCache.get(file);
  if (pending) return pending;
  const task = ensureCached(id, directory, file);
  pendingCache.set(file, task);
  try {
    return await task;
  } finally {
    pendingCache.delete(file);
  }
}

async function ensureCached(id: SfxId, directory: string, file: string): Promise<string> {
  const frames = SFX_CATALOG[id].durationMs * 48;
  try {
    const cached = await readFile(file);
    if (cached.length === 44 + frames * 4 && cached.subarray(0, 44).equals(header(frames))) return file;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
  }
  await mkdir(directory, { recursive: true });
  const tmp = file + "." + randomUUID() + ".tmp";
  try {
    await writeFile(tmp, synthesizeSfx(id), { flag: "wx" });
    await rename(tmp, file);
  } finally {
    await rm(tmp, { force: true });
  }
  return file;
}
