import { assertSfx, SFX_CATALOG, type SfxId } from "./catalog";

export interface SfxEvent {
  id: SfxId;
  atMs: number;
  gainDb?: number;
  fadeInMs?: number;
  fadeOutMs?: number;
}
export interface MixOptions {
  events?: readonly SfxEvent[];
  bgm?: { gainDb?: number; duckDb?: number };
}

function checked(n: number, min: number, max: number, name: string, integer = false) {
  if (!Number.isFinite(n) || n < min || n > max || (integer && !Number.isInteger(n)))
    throw new RangeError("Invalid " + name);
  return n;
}
const gain = (db: number) => checked(db, -96, 12, "gainDb").toFixed(3) + "dB";
const stereo = "aresample=48000,aformat=channel_layouts=stereo,asetpts=PTS-STARTPTS";

/**
 * Input 0 is narration (also the master clock). Supply one input per event
 * in array order, then optional music. Pass args directly to spawn, shell off.
 * No filenames, arbitrary filter strings or user-defined labels enter the graph.
 */
export function buildAudioMix({ events = [], bgm }: MixOptions = {}) {
  if (!Array.isArray(events) || events.length > 256) throw new RangeError("Invalid events");
  const filters = [
    "[0:a:0]" + stereo + ",loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000" +
      (bgm ? ",asplit=2[voice][trigger]" : "[voice]"),
  ];
  const tracks = ["[voice]"];
  const sfxInputs: { index: number; id: SfxId }[] = [];
  for (let i = 0; i < events.length; i++) {
    const event: SfxEvent = events[i]!;
    const { id, atMs, fadeInMs = 1, fadeOutMs = 12 } = event;
    assertSfx(id);
    const spec = SFX_CATALOG[id];
    const delay = checked(atMs, 0, 86400000, "atMs", true);
    const start = checked(fadeInMs, 1, spec.durationMs - 1, "fadeInMs", true);
    const end = checked(fadeOutMs, 1, spec.durationMs - start, "fadeOutMs", true);
    const label = "[fx" + i + "]";
    filters.push(
      `[${i + 1}:a:0]${stereo},volume=${gain(event.gainDb ?? spec.gainDb)},` +
      `afade=t=in:ns=${start * 48},afade=t=out:ss=${(spec.durationMs - end) * 48}:ns=${end * 48},` +
      `adelay=${delay}|${delay},apad${label}`
    );
    tracks.push(label);
    sfxInputs.push({ index: i + 1, id });
  }
  const bgmInput = bgm ? events.length + 1 : null;
  if (bgm) {
    // Saturate only the detector signal. At full key level the compressor
    // reduction in dB is (1 - 1/ratio) * -20 log10(threshold).
    const duck = checked(bgm.duckDb ?? 12, 10, 14, "duckDb");
    const threshold = (10 ** (-duck / (20 * (1 - 1 / 8)))).toFixed(8);
    filters.push(
      "[trigger]aeval=exprs='min(1,max(abs(val(0)),abs(val(1)))*16)':c=mono[key]",
      `[${bgmInput}:a:0]${stereo},volume=${gain(bgm.gainDb ?? -18)},apad[bed]`,
      `[bed][key]sidechaincompress=threshold=${threshold}:ratio=8:knee=1:` +
      "attack=15:release=550:detection=peak[music]"
    );
    tracks.push("[music]");
  }
  // Older FFmpeg always normalizes amix. Padded stems keep its divisor constant.
  // Limit at 4x rate with a little resampling headroom and no automatic makeup.
  // The lookahead buffer delays the signal by attack * rate - 1 samples.
  const mix = tracks.length === 1 ? "" :
    `amix=inputs=${tracks.length}:duration=first:dropout_transition=0,volume=${tracks.length},`;
  filters.push(tracks.join("") + mix +
    "aformat=channel_layouts=stereo,aresample=192000,apad=pad_len=959," +
    "alimiter=limit=0.78:attack=5:release=80:level=0," +
    "atrim=start_sample=959,asetpts=PTS-STARTPTS,aresample=48000[mixed]");
  const args = ["-filter_complex", filters.join(";"), "-map", "[mixed]", "-ar", "48000", "-ac", "2"];
  return { filters, args, sfxInputs, bgmInput };
}
