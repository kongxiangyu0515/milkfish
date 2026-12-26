import { spawnSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { FullPlan } from './full-plan'
import { ffmpeg, run } from './media'
import { transient } from './audio-sync'

// Use the existing local Foley recordings. Mix once into a fixed-length bus,
// independent of shot count (no input-per-event or Windows command length cap).
export const foleyAsset = (sfx: string) => (sfx === 'pop' || sfx === 'typewriter-tick' ? 'pop' : 'whoosh')
export async function masterFull(plan: FullPlan, dir: string, out: string) {
  const path = (s: string) => join(dir, s)
  const samples = plan.frames * 1600
  const bus = new Float32Array(samples * 2)
  const cache = new Map<string, Buffer>()
  for (const cue of plan.events) {
    const name = foleyAsset(cue.sfx)
    if (!cache.has(name)) {
      const asset = fileURLToPath(new URL('../../../assets/sfx/' + name + '.wav', import.meta.url))
      run('-i', asset, '-ar', '48000', '-ac', '2', '-c:a', 'pcm_s16le', path(name + '.wav'))
      cache.set(name, readFileSync(path(name + '.wav')))
    }
    const wav = cache.get(name)!
    const offset = wav.indexOf('data') + 8
    const start = cue.mixSample - cue.preRollSamples - transient(wav)
    for (let i = offset; i + 1 < wav.length; i += 2) {
      const j = start * 2 + (i - offset) / 2
      if (j >= 0 && j < bus.length) bus[j] = bus[j]! + (wav.readInt16LE(i) / 32768) * 10 ** (-21 / 20)
    }
  }
  writeFileSync(path('bus.f32'), bus)
  run(
    '-i',
    path('voice.wav'),
    '-f',
    'f32le',
    '-ar',
    '48000',
    '-ac',
    '2',
    '-i',
    path('bus.f32'),
    '-filter_complex',
    '[0:a][1:a]amix=inputs=2:duration=first',
    '-c:a',
    'pcm_f32le',
    path('mix.wav'),
  )
  const target = 'loudnorm=I=-14.8:TP=-2:LRA=9'
  const measured = spawnSync(
    ffmpeg,
    [
      '-hide_banner',
      '-nostats',
      '-i',
      path('mix.wav'),
      '-af',
      target + ':print_format=json',
      '-f',
      'null',
      '-',
    ],
    { encoding: 'utf8', windowsHide: true },
  )
  if (measured.status !== 0) throw measured.error ?? Error(measured.stderr)
  const m = JSON.parse(measured.stderr.slice(measured.stderr.lastIndexOf('{')))
  const norm =
    target +
    `:measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}:measured_thresh=${m.input_thresh}:offset=${m.target_offset}:linear=true`
  run(
    '-i',
    path('silent.mp4'),
    '-i',
    path('mix.wav'),
    '-map',
    '0:v',
    '-map',
    '1:a',
    '-c:v',
    'copy',
    '-af',
    norm + ',aresample=48000,aformat=channel_layouts=stereo,apad,atrim=end_sample=' + samples,
    '-c:a',
    'aac',
    '-b:a',
    '256k',
    '-movflags',
    '+faststart',
    out,
  )
}
