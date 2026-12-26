import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { synthesizeSfx, type SfxId } from '@milkfish/audio-kit'
import { cache, ffmpeg, run } from '../v6-cdp-engine/media'
import { beats } from './beats'

type Contact = keyof typeof beats
const score: Record<Contact, [SfxId, number]> = {
  reveal: ['whoosh', -19],
  page: ['page-flip', -17],
  pen: ['whoosh', -17],
  focus: ['typewriter-tick', -22],
  swap: ['page-flip', -20],
  wipe: ['whoosh', -19],
  first: ['typewriter-tick', -15],
  lineA: ['pop', -22],
  second: ['typewriter-tick', -16],
  lineB: ['pop', -22],
  push: ['whoosh', -20],
  vs: ['impact-boom', -20],
  stamp: ['impact-boom', -14],
}
export const contacts = Object.keys(score) as Contact[]
const peakSample = (beat: Contact) => Math.round(beats[beat] * 48000)

// Work in mono for a stable centre image. Shorten the bass tail to a dry desk strike.
// For felt on paper, emphasize friction in the air band and modulate nib pressure.
function shape(id: SfxId, beat: Contact) {
  const wav = synthesizeSfx(id)
  const samples = new Float32Array((wav.length - 44) / 4)
  let last = 0
  for (let i = 0; i < samples.length; i++) {
    const t = i / 48000
    const value = (wav.readInt16LE(44 + i * 4) + wav.readInt16LE(46 + i * 4)) / 65536
    let x = value
    if (beat === 'pen') x = (value - 0.82 * last) * (0.82 + 0.18 * Math.sin(275 * t))
    if (id === 'impact-boom') x *= Math.exp(-t * (beat === 'vs' ? 34 : 14))
    last = value
    samples[i] = x
  }
  return samples
}
export function foley() {
  const stem = new Float32Array(960000)
  for (const beat of contacts) {
    const [id, db] = score[beat]
    const samples = shape(id, beat)
    let peak = 0
    for (let i = 1; i < samples.length; i++)
      if (Math.abs(samples[i]!) > Math.abs(samples[peak]!)) peak = i
    const offset = peakSample(beat) - peak
    assert.ok(offset >= 0 && offset + samples.length <= stem.length)
    const gain = 10 ** (db / 20) / Math.abs(samples[peak]!)
    for (let i = 0; i < samples.length; i++) stem[offset + i] = stem[offset + i]! + samples[i]! * gain
  }
  return stem
}
export function pcm(path: string, channels = 1) {
  const data = run(
    '-i',
    path,
    '-map',
    '0:a',
    '-ac',
    String(channels),
    '-ar',
    '48000',
    '-f',
    'f32le',
    '-',
  )
  return new Float32Array(data.buffer, data.byteOffset, data.length / 4)
}
export function loudness(path: string) {
  const log = spawnSync(
    ffmpeg,
    ['-nostats', '-i', path, '-af', 'loudnorm=print_format=json', '-f', 'null', '-'],
    { encoding: 'utf8', windowsHide: true },
  )
  assert.equal(log.status, 0)
  return JSON.parse(log.stderr.slice(log.stderr.lastIndexOf('{'), log.stderr.lastIndexOf('}') + 1))
}
export function masterAudio(dir: string) {
  const audio = join(dir, 'mix.m4a'),
    raw = join(dir, 'mix.f32')
  const voice = pcm(join(cache, 'voice.wav'), 2),
    stem = foley()
  assert.equal(voice.length, 1920000)
  let db = 1.56,
    limit = 0.81
  for (let pass = 1; pass <= 8; pass++) {
    // Memoryless soft knee keeps both voice and contacts on the original sample clock.
    const gain = 10 ** (db / 20),
      knee = limit - 0.13
    const mixed = voice.map((v, i) => {
      const x = (v + stem[i >> 1]!) * gain
      return Math.abs(x) < knee
        ? x
        : Math.sign(x) * (knee + 0.13 * Math.tanh((Math.abs(x) - knee) / 0.13))
    })
    writeFileSync(raw, mixed)
    run('-f', 'f32le', '-ar', '48000', '-ac', '2', '-i', raw, '-c:a', 'aac', '-b:a', '256k', audio)
    const { input_i, input_tp } = loudness(audio)
    console.log({ pass, db, limit, input_i, input_tp })
    if (Number(input_i) === -14.8 && Number(input_tp) <= -1) return audio
    if (Number(input_tp) > -1) limit *= 0.93
    db += -14.8 - Number(input_i)
  }
  throw Error('AAC calibration failed')
}

// Fit local voice gain first. Require the residual to match the expected waveform at zero lag.
// An AAC noise floor, a gain change or a misplaced click alone must not pass.
export function checkContacts(voice: Float32Array, mix: Float32Array, stem = foley()) {
  return contacts.map((beat) => {
    const start = peakSample(beat) - 2400,
      end = start + 5760
    let vv = 0,
      vm = 0,
      rr = 0,
      ss = 0,
      rs = 0
    for (let i = start; i < end; i++) {
      vv += voice[i]! ** 2
      vm += voice[i]! * mix[i]!
    }
    for (let i = start; i < end; i++) {
      const r = mix[i]! - (voice[i]! * vm) / Math.max(vv, 1e-12),
        s = stem[i]!
      rr += r * r
      ss += s * s
      rs += r * s
    }
    const correlation = rs / Math.sqrt(rr * ss)
    const db = 10 * Math.log10(rr / (end - start))
    const relative = 20 * Math.log10(rs / ss)
    assert.ok(
      db > -55 && correlation > 0.55 && relative > -6 && relative < 5,
      'Foley ' + beat + ' missing or mistimed: ' + JSON.stringify({ db, correlation, relative }),
    )
    return {
      beat,
      frame: peakSample(beat) / 1600,
      db: db.toFixed(2),
      correlation: correlation.toFixed(3),
      relative: relative.toFixed(2),
    }
  })
}
