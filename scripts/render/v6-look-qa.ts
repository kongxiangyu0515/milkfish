import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { ffmpeg, ffprobe, run, output } from './v6-cdp-engine/media'
import { captions, numbers, displayCaption } from './v6-cdp-engine/facts'

export type Box = {
  role: string
  text: string
  x: number
  y: number
  w: number
  h: number
  size: number
  fx?: string
  panel?: string
  owner?: string
  underlay?: boolean
  hidden?: boolean
  transition?: boolean
}
type Metadata = { frames: { frame: number; boxes: Box[] }[]; score: [number, string, number][] }
type Issue = { frame: number; code: string; detail: string }
export function auditFrame(frame: number, boxes: Box[], financial = false) {
  const blocking: Issue[] = [],
    advisory: Issue[] = []
  function flag(code: string, detail = '', motion = false) {
    const list = motion ? advisory : blocking
    list.push({ frame, code, detail })
  }
  if (!boxes.some((b) => b.role === 'footer' && b.text && !b.hidden)) flag('missing-footer')
  if (financial) {
    const t = (frame * 1000) / 30
    const expected = captions.find(([start, end]) => start <= t && t < end)?.[2] ?? ''
    const actual = boxes
      .filter((b) => b.role === 'caption')
      .map((b) => b.text)
      .join('')
    if (actual !== expected && actual !== displayCaption(expected))
      flag('caption-mismatch', JSON.stringify({ expected, actual }))
  }
  const known = financial
    ? captions.filter(([s]) => s <= (frame * 1000) / 30).flatMap((c) => numbers(c[2]))
    : []
  for (const [i, b] of boxes.entries()) {
    const { role, x, y, w, h, size, text } = b
    const motion = !!b.transition && role !== 'caption' && role !== 'footer'
    if (![x, y, w, h, size].every(Number.isFinite) || w <= 0 || h <= 0) flag('geometry', role)
    if (b.hidden) flag('occluded', text)
    if (role !== 'fx' && (x < 0 || y < 0 || x + w > 1080 || y + h > 1920)) flag('viewport', text, motion)
    if (role !== 'fx' && (y < 230 || y + h > 1548 || (x + w > 924 && y + h > 820 && y < 1620)))
      flag('safe-area', text || role, motion)
    if (role === 'panel' && y < 820 && x < 840 && x + w > 240 && y + h > 210) flag('face', role, motion)
    if (role !== 'panel' && role !== 'fx' && size < (role === 'caption' ? 56 : role === 'footer' ? 20 : 32))
      flag('font', text)
    if (financial && numbers(text).some((n) => !known.includes(n))) flag('unverified-number', text)
    for (const a of boxes.slice(0, i)) {
      // A panel is painted behind its own children. The centre medallion
      // intentionally straddles both comparison cards, above their edges.
      const panel = a.role === 'panel' ? a : role === 'panel' ? b : undefined
      if (panel) {
        const other = panel === a ? b : a
        if (other.role === 'panel' || other.role === 'fx') continue
        if (
          other.role !== 'caption' &&
          other.role !== 'footer' &&
          ((panel.panel && panel.panel === other.panel) ||
            (other.role === 'bridge' && panel.panel?.startsWith('comparison-')))
        )
          continue
      }
      // Ignore only a decoration's own label and the diffuse glow
      // painted beneath the badge. Foreground ink has no motion exemption.
      if (
        (a.fx && a.fx === b.owner) ||
        (b.fx && b.fx === a.owner) ||
        (a.underlay && a.role === 'fx') ||
        (b.underlay && role === 'fx') ||
        (a.role === 'fx' && role === 'fx')
      )
        continue
      const width = Math.max(0, Math.min(a.x + a.w, x + w) - Math.max(a.x, x))
      const height = Math.max(0, Math.min(a.y + a.h, y + h) - Math.max(a.y, y))
      const decor = a.role === 'fx' || role === 'fx' || a.fx || b.fx || a.transition || b.transition
      if (width * height > (decor ? 0 : 0.25 * Math.min(a.w * a.h, w * h)))
        flag('overlap', (a.text || a.fx || a.role) + ' / ' + (text || b.fx || role))
    }
  }
  return { blocking, advisory }
}
export function inspectMedia(
  gray: Buffer,
  pcm: Buffer,
  fps: number,
  score: Metadata['score'],
  pixels = 54 * 96,
) {
  const blocking: Issue[] = [],
    advisory: Issue[] = []
  const data: { peak: number; delta: number; hit: boolean; warn: boolean }[] = []
  if (
    !Number.isFinite(fps) ||
    fps <= 0 ||
    !Number.isSafeInteger(pixels) ||
    pixels <= 0 ||
    gray.length < pixels ||
    gray.length % pixels !== 0
  ) {
    blocking.push({ frame: 0, code: 'media', detail: 'Invalid frame rate, size or video data' })
    return { blocking, advisory, data }
  }
  let quiet = 0,
    frozen = 0
  for (let f = 0; f < Math.floor(gray.length / pixels); f++) {
    let luma = 0,
      delta = 0,
      peak = 0
    for (let j = f * pixels; j < (f + 1) * pixels; j++) {
      luma += gray[j]!
      if (f) delta += Math.abs(gray[j]! - gray[j - pixels]!)
    }
    delta /= pixels
    for (
      let j = Math.round((f * 48000) / fps);
      j < Math.min(pcm.length / 2, Math.round(((f + 1) * 48000) / fps));
      j++
    )
      peak = Math.max(peak, Math.abs(pcm.readInt16LE(j * 2)) / 32768)
    if (luma / pixels < 5) blocking.push({ frame: f, code: 'black', detail: 'mean luma < 5' })
    quiet = peak < 0.001 ? quiet + 1 : 0
    frozen = f && delta < 0.08 ? frozen + 1 : 0
    if (quiet === Math.ceil(0.4 * fps))
      blocking.push({ frame: f, code: 'silence', detail: '400 ms below -60 dBFS' })
    if (frozen === Math.floor(0.8 * fps) + 1) advisory.push({ frame: f, code: 'frozen', detail: '>800 ms' })
    const near = score.some(([ms]) => Math.abs(ms - (1000 * f) / fps) <= 120)
    const missed = delta > 24 && !near
    if (missed) advisory.push({ frame: f, code: 'uncued-cut', detail: 'no event within 120 ms' })
    data.push({
      peak,
      delta,
      hit: score.some(([ms]) => Math.round((ms * fps) / 1000) === f),
      warn: missed || frozen > 0.8 * fps || quiet >= 0.4 * fps,
    })
  }
  return { blocking, advisory, data }
}
function soundGraph(data: ReturnType<typeof inspectMedia>['data'], file: string) {
  const w = 1800,
    h = 360,
    rgb = Buffer.alloc(w * h * 3)
  for (let x = 0; x < w; x++) {
    const { peak, delta, warn, hit } = data[Math.floor((x * data.length) / w)]!
    for (let y = 0; y < h; y++) {
      const pixel = warn
        ? 0xe94748
        : hit
          ? 0xfad383
          : y >= h - 10 - Math.min(105, delta * 5)
            ? 0xe99159
            : Math.abs(y - 118) < peak * 116
              ? 0x56dbd7
              : 0x102039
      rgb.writeUIntBE(pixel, (y * w + x) * 3, 3)
    }
  }
  execFileSync(
    ffmpeg,
    [
      '-v',
      'error',
      '-y',
      '-f',
      'rawvideo',
      '-pix_fmt',
      'rgb24',
      '-s',
      w + 'x' + h,
      '-i',
      '-',
      '-frames:v',
      '1',
      file,
    ],
    { input: rgb, windowsHide: true },
  )
}

type Timing = { duration?: unknown; start_time?: unknown }
export function synchronized(a: Timing | undefined, v: Timing | undefined, fps: number) {
  const numeric = (n: unknown) =>
    typeof n === 'number' || (typeof n === 'string' && n.trim()) ? Number(n) : NaN
  if (!Number.isFinite(fps) || fps <= 0 || !a || !v) return false
  const ad = numeric(a.duration),
    vd = numeric(v.duration)
  const at = numeric(a.start_time),
    vt = numeric(v.start_time)
  return (
    [ad, vd, at, vt].every(Number.isFinite) &&
    ad > 0 &&
    vd > 0 &&
    Math.abs(ad - vd) <= 1 / fps &&
    Math.abs(at - vt) <= 1 / fps
  )
}

export function look(video = output + 'commercial.mp4', metadata = output + 'dom.json', prefix = output) {
  mkdirSync(dirname(prefix + 'look.json'), { recursive: true })
  try {
    return inspectVideo(video, metadata, prefix)
  } catch (error) {
    const result = {
      video,
      frames: 0,
      fps: 0,
      domSamples: 0,
      blocking: [{ frame: 0, code: 'media', detail: String(error).slice(0, 400) }],
      advisory: [],
    }
    writeFileSync(prefix + 'look.json', JSON.stringify(result, null, 2))
    console.error(result)
    return result
  }
}
function inspectVideo(video: string, metadata: string, prefix: string) {
  const dom = JSON.parse(readFileSync(metadata, 'utf8')) as Metadata
  const probe = JSON.parse(
    execFileSync(ffprobe, ['-v', 'error', '-show_streams', '-of', 'json', video], {
      encoding: 'utf8',
      windowsHide: true,
    }),
  )
  const v = probe.streams.find((s: any) => s.codec_type === 'video')
  const a = probe.streams.find((s: any) => s.codec_type === 'audio')
  if (!v?.avg_frame_rate) throw Error('Video stream or frame rate missing')
  const [num, den] = v.avg_frame_rate.split('/').map(Number)
  const fps = num / den
  if (!Number.isFinite(fps) || fps <= 0) throw Error('Invalid video frame rate')
  const gray = run('-i', video, '-vf', 'scale=54:96,format=gray', '-vsync', '0', '-f', 'rawvideo', '-')
  const pcm = a ? run('-i', video, '-vn', '-ar', '48000', '-ac', '1', '-f', 's16le', '-') : Buffer.alloc(0)
  const { data, blocking, advisory } = inspectMedia(gray, pcm, fps, dom.score)
  const n = data.length
  if (!n) throw Error('No complete video frames')
  if (!synchronized(a, v, fps))
    blocking.push({ frame: 0, code: 'sync', detail: 'missing or displaced audio' })
  if (n !== dom.frames.length || dom.frames.some((f, i) => f.frame !== i))
    blocking.push({ frame: 0, code: 'coverage', detail: 'need one DOM sample per encoded frame' })
  // Pointing at an alternate sidecar must never bypass the reference transcript
  // when reviewing the commercial master.
  const specimen =
    resolve(video) === resolve(output + 'commercial.mp4') ||
    resolve(metadata) === resolve(output + 'dom.json')
  if (specimen && (n !== 600 || fps !== 30 || v.width !== 1080 || v.height !== 1920))
    blocking.push({ frame: 0, code: 'format', detail: '1080×1920 at 30 fps for 20s' })
  for (const f of dom.frames) {
    const result = auditFrame(f.frame, f.boxes, specimen)
    blocking.push(...result.blocking)
    advisory.push(...result.advisory)
  }
  const tile = (indices: number[], cols: number, width: number, name: string) => {
    const pick = indices.map((f) => 'eq(n\\,' + Math.min(n - 1, Math.floor((f * n) / 600)) + ')').join('+')
    run(
      '-i',
      video,
      '-vf',
      `select=${pick},scale=${width}:-2:flags=lanczos,tile=${cols}x${indices.length / cols}`,
      '-frames:v',
      '1',
      prefix + name + '.png',
    )
  }
  tile([65, 142, 165, 235, 272, 352, 372, 552], 4, 540, 'qa-sheet')
  tile([165, 372, 552], 3, 360, 'look-text')
  soundGraph(data, prefix + 'look-sound.png')
  const result = { video, frames: n, fps, domSamples: dom.frames.length, blocking, advisory }
  writeFileSync(prefix + 'look.json', JSON.stringify(result, null, 2))
  console.log({ video, frames: n, blocking: blocking.length, advisory: advisory.length })
  return result
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (look(process.argv[2], process.argv[3], process.argv[4]).blocking.length) process.exitCode = 1
}
