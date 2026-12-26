// Reproduce the 20s Mixkit 737 comparison from the untouched V6 source frames and V7.0 voice master.
import { execFileSync } from 'node:child_process'
import { copyFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import assert from 'node:assert/strict'
import { cache, ffprobe, run } from '../v6-cdp-engine/media'
import { verifyAlpha } from './alpha'
import { loudness } from './foley'

async function main() {
  const [dir, voice] = process.argv.slice(2)
  if (!dir || !voice) throw Error('Usage: overlay.ts BOUND_DIR VOICE.m4a')
  const alpha = join(dir, 'alpha.mov')
  const track = await verifyAlpha(alpha, [
    { firstFrame: 0, endFrame: 375, top: 300, bottom: 1150 },
    // During the five-year comparison only the product name and disclosure should remain.
    { firstFrame: 168, endFrame: 215, top: 1150, bottom: 1660 },
  ])
  console.log(track)
  assert.deepEqual(
    [
      track.profile,
      track.width,
      track.height,
      Number(track.duration),
      track.r_frame_rate,
      Number(track.nb_frames),
    ],
    ['4444', 1080, 1920, 15, '25/1', 375],
  )
  const start = Date.now()
  const mp4 = join(dir, 'overlay.mp4'),
    sheet = join(dir, 'sheet.png')
  // Alpha starts five seconds into the edit. Preserve the native MOV cadence and resample only here.
  run(
    '-framerate',
    '30',
    '-start_number',
    '0',
    '-i',
    join(cache, '%03d.png'),
    '-i',
    alpha,
    '-i',
    voice,
    '-filter_complex',
    '[0:v]scale=1080:1920:flags=lanczos,format=rgb24[raw];' +
      '[1:v]fps=30,format=rgba,fade=t=out:st=14.5:d=0.48:alpha=1,setpts=PTS-STARTPTS+5/TB[fg];' +
      '[raw][fg]overlay=format=rgb:eof_action=pass:repeatlast=0,scale=out_color_matrix=bt709,format=yuv420p[v]',
    '-map',
    '[v]',
    '-map',
    '2:a:0',
    '-c:a',
    'copy',
    '-c:v',
    'libx264',
    '-preset',
    'fast',
    '-crf',
    '15',
    '-colorspace',
    'bt709',
    '-color_primaries',
    'bt709',
    '-color_trc',
    'bt709',
    '-movflags',
    '+faststart',
    mp4,
  )
  const select = [208, 325, 378, 541].map((n) => 'eq(n\\,' + n + ')').join('+')
  run('-i', mp4, '-vf', 'select=' + select + ',scale=540:960,tile=4x1', '-frames:v', '1', sheet)
  console.log('overlay + sheet ms', Date.now() - start)
  const { streams } = JSON.parse(
    execFileSync(
      ffprobe,
      [
        '-v',
        'error',
        '-of',
        'json',
        '-show_entries',
        'stream=codec_name,width,height,r_frame_rate,nb_frames,sample_rate,channels,start_time,duration',
        mp4,
      ],
      { encoding: 'utf8', windowsHide: true },
    ),
  )
  const [v, a] = streams
  console.log(streams)
  assert.deepEqual(
    [v.codec_name, v.width, v.height, v.r_frame_rate, Number(v.nb_frames)],
    ['h264', 1080, 1920, '30/1', 600],
  )
  assert.deepEqual([a.codec_name, Number(a.sample_rate), a.channels], ['aac', 48000, 2])
  for (const s of streams) {
    assert.equal(Number(s.start_time), 0)
    assert.equal(Number(s.duration), 20)
  }
  run('-i', mp4, '-map', '0:v', '-map', '0:a', '-f', 'null', '-')
  console.log(loudness(mp4))
  const out = 'outputs/codex'
  mkdirSync(out, { recursive: true })
  copyFileSync(alpha, join(out, 'thirdparty-template-alpha.mov'))
  copyFileSync(mp4, join(out, 'real-video-v7-thirdparty-overlay.mp4'))
  copyFileSync(sheet, join(out, 'real-video-v7-thirdparty-sheet.png'))
}
main().catch((err) => {
  console.error(err)
  process.exitCode = 1
})
