import { execFileSync, spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { once } from 'node:events'
import { ffmpeg, ffprobe, run } from '../v6-cdp-engine/media'
import { assertComposition } from './inputs'

export function alphaOptions(dir: string, comp: string | undefined, flags: string[]) {
  // Both ordinary and queued renders go through here before the template is opened.
  if (comp !== undefined) assertComposition(comp)
  if (!flags.length) return
  if (!comp || flags[0] !== '--alpha') throw Error('Expected COMP --alpha')
  let hide: number[] | undefined,
    urban = false
  for (const flag of flags.slice(1)) {
    if (flag === '--urban' && !urban) urban = true
    else if (!hide && /^--hide=[1-9]\d{0,5}(,[1-9]\d{0,5})*$/.test(flag))
      hide = flag.slice(7).split(',').map(Number)
    else throw Error('Invalid alpha option ' + flag)
  }
  if (urban && (comp !== 'Urban' || hide)) throw Error('Urban profile sets its own background layers')
  const file = join(dir, 'rgba.avi')
  if (existsSync(file) || existsSync(join(dir, 'alpha.mov'))) throw Error('Alpha output exists')
  return { comp, file, urban, hide: urban ? [4, 5] : hide }
}

export function alphaMetadata(file: string) {
  const [stream] = JSON.parse(
    execFileSync(
      ffprobe,
      [
        '-v',
        'error',
        '-of',
        'json',
        '-select_streams',
        'v:0',
        '-show_entries',
        'stream=codec_name,profile,width,height,pix_fmt,r_frame_rate,nb_frames,duration,color_space,color_primaries,color_transfer',
        file,
      ],
      { encoding: 'utf8', windowsHide: true },
    ),
  ).streams
  if (!/^(?:bgra|abgr|argb|rgba|yuva|gbrap)/.test(stream?.pix_fmt))
    throw Error('Missing alpha plane: ' + stream?.pix_fmt)
  return stream
}

// Count actual decoded pixels, not just an alpha-capable stream tag. Bound memory to one pipe.
export async function verifyAlpha(
  file: string,
  clearBands: { firstFrame: number; endFrame: number; top: number; bottom: number }[] = [],
) {
  const stream = alphaMetadata(file)
  const frameSize = stream.width * stream.height
  const proc = spawn(
    ffmpeg,
    [
      '-v',
      'error',
      '-xerror',
      '-i',
      file,
      '-map',
      '0:v:0',
      '-vf',
      'format=rgba,alphaextract',
      '-vsync',
      '0',
      '-f',
      'rawvideo',
      '-',
    ],
    { windowsHide: true, stdio: ['ignore', 'pipe', 'inherit'] },
  )
  const done = once(proc, 'close')
  let transparent = 0,
    opaque = 0,
    total = 0,
    blocked = 0
  for await (const chunk of proc.stdout) {
    for (let i = 0; i < chunk.length; i++) {
      if (chunk[i] === 0) transparent++
      else {
        if (chunk[i] === 255) opaque++
        if (!clearBands.length) continue
        const frame = Math.floor((total + i) / frameSize)
        const y = Math.floor(((total + i) % frameSize) / stream.width)
        for (const band of clearBands) {
          if (frame >= band.firstFrame && frame < band.endFrame && y >= band.top && y < band.bottom) blocked++
        }
      }
    }
    total += chunk.length
  }
  if ((await done)[0] !== 0 || total !== stream.width * stream.height * Number(stream.nb_frames))
    throw Error('Incomplete alpha decode')
  if (!transparent || transparent === total) throw Error('Empty or opaque overlay')
  if (blocked) throw Error('Overlay in reserved area: ' + blocked + ' pixels')
  return { ...stream, transparent, opaque, partial: total - transparent - opaque }
}

export async function encodeAlpha(input: string, output: string) {
  const start = Date.now()
  console.log('AE intermediate', alphaMetadata(input))
  run(
    '-i',
    input,
    '-an',
    '-vf',
    'format=gbrap,unpremultiply=inplace=1:planes=7,scale=out_color_matrix=bt709,format=yuva444p10le',
    '-colorspace',
    'bt709',
    '-color_primaries',
    'bt709',
    '-color_trc',
    'bt709',
    '-c:v',
    'prores_ks',
    '-profile:v',
    '4444',
    '-alpha_bits',
    '16',
    '-movflags',
    '+write_colr',
    output,
  )
  console.log('ProRes ms', Date.now() - start)
  console.log(await verifyAlpha(output))
}
