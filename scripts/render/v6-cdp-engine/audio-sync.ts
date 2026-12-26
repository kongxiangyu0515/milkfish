import { buildAudioMix, cacheSfx, type SfxId } from '@milkfish/audio-kit'
import { readFileSync } from 'node:fs'
import { marker, grab, impact } from './clock'
import { risk, captions } from './facts'

export const score: [number, SfxId, number][] = [
  [50, 'whoosh', -20],
  [1150, 'riser-reveal', -21],
  [1750, 'impact-boom', -14],
  [1750, 'sub-drop', -17],
  [2800, 'alert-pulse', -18],
  [3560, 'whoosh', -24],
  [3920, 'page-flip', -18],
  [marker.peakMs, 'typewriter-tick', -21],
  [5220, 'alert-pulse', -16],
  [6280, 'whoosh', -18],
  [7650, 'soft-chime', -18],
  [8850, 'swoosh-transition', -15],
  [9000, 'typewriter-tick', -23],
  [9550, 'pop', -20],
  [10100, 'ding', -19],
  [grab.peakMs, 'soft-chime', -19],
  [grab.endMs, 'pop', -20],
  [14250, 'ding', -19],
  [14820, 'swoosh-transition', -15],
  [15080, 'whoosh', -18],
  [15220, 'pop', -20],
  [16180, 'ding', -20],
  [17800, 'typewriter-tick', -21],
  [17865, 'typewriter-tick', -21],
  [17930, 'typewriter-tick', -21],
  [18280, 'cash-chime', -17],
  [impact, 'impact-boom', -13],
  [impact, 'sub-drop', -16],
]
export function primingSamples(raw: string | undefined, measured: number) {
  const value = raw === undefined ? measured : Number(raw)
  if ((raw !== undefined && !/^\d+$/.test(raw)) || !Number.isInteger(value) || value < 0 || value > 48000)
    throw new RangeError('MILKFISH_PRIMING_SAMPLES must be an integer in [0,48000]')
  return value
}
export function cueSample(ms: number, peakSamples = 0, priming = 2048) {
  if (!Number.isSafeInteger(Math.round(ms * 48)) || !Number.isSafeInteger(peakSamples) || peakSamples < 0)
    throw new RangeError('Invalid audio cue')
  return Math.max(0, Math.round(ms * 48) - peakSamples - primingSamples(undefined, priming))
}
// Cached audio-kit assets are PCM16 stereo at 48 kHz. Align the transient,
// not the start of its leading sweep. Measure both channels after the 1 ms attack.
export function transient(wav: Buffer) {
  const offset = wav.indexOf('data') + 8
  if (
    offset < 8 ||
    wav.readUInt32LE(24) !== 48000 ||
    wav.readUInt16LE(22) !== 2 ||
    wav.readUInt16LE(34) !== 16
  )
    throw Error('Unexpected SFX WAV format')
  let max = 0,
    peak = 0
  for (let i = offset; i + 3 < wav.length; i += 4) {
    const sample = (i - offset) / 4
    const amplitude =
      Math.min(1, sample / 48) * Math.max(Math.abs(wav.readInt16LE(i)), Math.abs(wav.readInt16LE(i + 2)))
    if (amplitude > max) {
      max = amplitude
      peak = sample
    }
  }
  return peak
}
export async function mix(directory: string, priming = 2048) {
  const events = score.filter(
    ([ms, id]) =>
      !risk(captions.find(([a, b]) => a <= ms && ms < b)?.[2] ?? '') || !/(chime|ding|pop)/.test(id),
  )
  const args: string[] = [],
    delays: number[] = []
  for (const [ms, id] of events) {
    const file = await cacheSfx(id, directory)
    args.push('-i', file)
    const peak = ms === 50 || id === 'riser-reveal' ? 0 : transient(readFileSync(file))
    delays.push(cueSample(ms, peak, priming))
  }
  const kit = buildAudioMix({
    events: events.map(([, id, gainDb], i) => ({ id, gainDb, atMs: Math.round(delays[i]! / 48) })),
  })
  let index = 0
  return [
    ...args,
    ...kit.args.map((s) =>
      s.replace('I=-14:TP=-1.5', 'I=-14.8:TP=-2.3').replace(/adelay=\d+\|\d+/g, () => {
        const d = delays[index++]!
        return 'adelay=' + d + 'S|' + d + 'S'
      }),
    ),
  ]
}
