import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { checkMotion, source as jsx, digest } from './gates'
import { checkContacts, pcm, loudness } from './foley'
import { cache, ffprobe, run } from '../v6-cdp-engine/media'

// Scope: compare the finished AAC against this clip's pre-mux edit.
// MP4 duration and edit lists matter because a raw AAC decoder may emit tail padding.
const output = 'outputs/codex/real-video-v7-ae-poc.mp4'
const metadata = JSON.parse(
  execFileSync(
    ffprobe,
    [
      '-v',
      'error',
      '-of',
      'json',
      '-show_entries',
      'stream=codec_name,width,height,r_frame_rate,nb_frames,sample_rate,channels,start_time,duration:format=duration,size',
      output,
    ],
    { encoding: 'utf8' },
  ),
)
console.log(metadata)
const [video, audio] = metadata.streams
for (const stream of [video, audio]) {
  assert.equal(Number(stream.start_time), 0)
  assert.equal(Number(stream.duration), 20)
}
assert.deepEqual(
  [video.codec_name, video.width, video.height, video.r_frame_rate, Number(video.nb_frames)],
  ['h264', 1080, 1920, '30/1', 600],
)
assert.deepEqual([audio.codec_name, Number(audio.sample_rate), audio.channels], ['aac', 48000, 2])
run('-i', output, '-map', '0:v', '-map', '0:a', '-f', 'null', '-')
const meter = loudness(output)
console.log(meter)
assert.equal(Number(meter.input_i), -14.8)
assert.ok(Number(meter.input_tp) <= -1)
const audit = JSON.parse(readFileSync('outputs/codex/.milkfish-v7/release.json', 'utf8'))
assert.equal(audit.jsx, digest(jsx), 'Stale JSX')
assert.equal(audit.mp4, digest(readFileSync(output)), 'Stale MP4')
console.log(checkMotion(jsx, audit.proof))
const source = pcm(cache + '/voice.wav'),
  decoded = pcm(output)
console.table(checkContacts(source, decoded))
assert.equal(source.length, 960000)
assert.ok(decoded.length >= source.length)
for (const start of [25000, 420000, 660000, 680000, 917000]) {
  let lag = 0,
    best = -Infinity
  for (let shift = -2500; shift <= 2500; shift++) {
    let dot = 0
    for (let i = start; i < start + 18000; i += 4) dot += decoded[i + shift]! * source[i]!
    if (dot > best) {
      best = dot
      lag = shift
    }
  }
  console.log({ start, lag })
  assert.ok(best > 0)
  assert.equal(lag, 0)
}
