import { readFileSync, writeFileSync, existsSync, renameSync, statSync } from 'node:fs'
import { resolve, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'
import { availableParallelism } from 'node:os'
import {
  applyExcludeRanges,
  autoTrimSilence,
  cutFilters,
  remapSrt,
  sourceArgs,
  timelineMap,
} from './autoTrimSilence'
import { inspect, scratch } from './media'
import { run } from './v6-cdp-engine/media'
import { withPage } from './v6-cdp-engine/cdp-client'
import { bootstrap } from './v6-cdp-engine/render-pipeline'
import { atFrame, compileFullPlan, type FullPlan, type StylePack } from './v6-cdp-engine/full-plan'
import { auditFrame, look, type Box } from './v6-look-qa'
import { masterFull, foleyAsset } from './v6-cdp-engine/full-audio'

export { compileFullPlan }
export interface FullOptions {
  video: string
  srt: string
  out: string
  stylePack?: StylePack
  startMs?: number
  endMs?: number
  excludeRanges?: string
  trimSilence?: boolean
  backlitMatte?: boolean
}

export function representative(plan: FullPlan) {
  const picks = new Set<number>()
  const add = (f: number) => {
    if (picks.size < 8) picks.add(Math.max(0, Math.min(plan.frames - 1, Math.floor(f))))
  }
  for (const kind of ['hook', 'evidence', 'paper', 'comparison']) {
    const shot = plan.shots.find((s) => s.template === kind)
    if (shot) add(shot.first + 0.58 * (shot.end - shot.first))
  }
  add(Math.min(30, plan.frames * 0.05))
  add(plan.frames - 1)
  for (const shot of plan.shots.filter((s) => s.template === 'clean').slice(0, 1))
    add((shot.first + shot.endMs * 0.03) / 2)
  for (const s of plan.shots.filter((s) => s.template !== 'clean')) add(s.first + 0.58 * (s.end - s.first))
  for (let i = 0; i < 8; i++) add((plan.frames * i) / 8)
  for (let i = 0; i < Math.min(8, plan.frames); i++) add(i)
  return [...picks].sort((a, b) => a - b)
}

async function capture(plan: FullPlan, dir: string, matte: boolean) {
  const frames: { frame: number; boxes: Box[] }[] = []
  const code = bootstrap(true)
  const keys = representative(plan)
  const queue = [
    ...keys,
    ...Array.from({ length: plan.frames }, (_, i) => i).filter((i) => !keys.includes(i)),
  ] // audit key layouts first
  let next = 0,
    completed = 0
  const worker = () =>
    withPage(async (page) => {
      await page.evaluate(code)
      while (next < queue.length) {
        const frame = queue[next++]!
        const data = atFrame(plan, frame)
        const url =
          'data:image/jpeg;base64,' + readFileSync(join(dir, 'src' + frame + '.jpg')).toString('base64')
        const boxes = await page.evaluate<Box[]>(
          `window.fullFrame(${JSON.stringify(data)},'${url}',${matte})`,
        )
        const issues = auditFrame(frame, boxes).blocking
        if (issues.length) throw Error(JSON.stringify(issues))
        const caption = boxes.find((b) => b.role === 'caption')?.text ?? ''
        if (caption !== (data.caption?.text ?? '')) throw Error('Caption mismatch at ' + frame)
        frames[frame] = { frame, boxes }
        writeFileSync(join(dir, 'frame' + frame + '.png'), await page.png())
        if (++completed % 150 === 0) console.log('CDP', completed, '/', plan.frames)
      }
    }).catch((e) => {
      next = queue.length
      throw e
    })
  const workers = Math.min(3, Math.ceil(availableParallelism() / 4), Math.ceil(plan.frames / 120))
  const results = await Promise.allSettled(Array.from({ length: workers }, worker))
  for (const r of results) if (r.status === 'rejected') throw r.reason
  return frames
}

// Validate raw components before resolve() can erase traversal or option prefixes.
// Inputs may live in a sibling workspace. Only local, regular files reach FFmpeg.
function localPath(raw: string, output = false) {
  const parts = raw.split(/[\\/]/)
  const name = parts.at(-1)!
  const withoutDrive = process.platform === 'win32' ? raw.replace(/^[a-z]:(?=[\\/])/i, '') : raw
  if (
    !name.trim() ||
    raw.trimStart().startsWith('-') ||
    name.trimStart().startsWith('-') ||
    /[:\0\r\n]/.test(withoutDrive) ||
    /^[\\/]{2}/.test(raw) ||
    (output &&
      (parts.some((part) => part.trim() === '..') || !/\.mp4$/i.test(name) || !name.slice(0, -4).trim()))
  )
    throw Error(output ? 'Invalid output path' : 'Invalid input path')
  return resolve(raw)
}

export async function renderFull(options: FullOptions) {
  const { startMs = 0, stylePack = 'auto' } = options
  const out = localPath(options.out, true)
  const video = localPath(options.video)
  const srt = localPath(options.srt)
  const prefix = out.slice(0, -4) + '-'
  if (
    [
      out,
      prefix + 'plan.json',
      prefix + 'dom.json',
      prefix + 'sheet.png',
      prefix + 'look.json',
      prefix + 'look-text.png',
      prefix + 'look-sound.png',
      prefix + 'qa-sheet.png',
    ].some((f) => [video, srt].some((src) => src.toLowerCase() === f.toLowerCase()))
  )
    throw Error('Invalid output path')
  for (const file of [video, srt])
    if (!statSync(file, { throwIfNoEntry: false })?.isFile())
      throw Error('Expected a regular input file: ' + file)
  const { seconds, audio, video: stream } = inspect(video)
  if (!audio) throw Error('Talking head audio required')
  const total = Math.round(seconds * 1000)
  const endMs = options.endMs ?? total
  if (
    !Number.isSafeInteger(startMs) ||
    !Number.isSafeInteger(endMs) ||
    startMs < 0 ||
    endMs > total ||
    endMs - startMs < 34
  )
    throw Error('Invalid interval')
  const range = applyExcludeRanges(
    { startMs, durationMs: endMs - startMs, cuts: [] },
    options.excludeRanges ?? '',
  )
  const edit = options.trimSilence ? autoTrimSilence(video, range) : range
  const map = timelineMap(edit)
  const captions = remapSrt(readFileSync(srt, 'utf8'), edit)
  if (!captions) throw Error('No subtitles remain')
  const plan = await compileFullPlan(captions, map.at(-1)!.trimmedMs, stylePack)
  console.log(
    plan.frames,
    plan.cleanRatio,
    plan.shots
      .filter((s) => s.template !== 'clean')
      .map((s) => [s.first, s.end, s.template, s.title, s.rows]),
  )
  await scratch(out, async (dir) => {
    const filters = cutFilters(edit.cuts)
    const path = (name: string) => join(dir, name)
    // The calibrated matte operates on a 540x960 canvas. Preserve HD detail
    // for other sources instead of round-tripping through the reference size.
    const size =
      options.backlitMatte || (stream.width <= 540 && stream.height <= 960) ? '540:960' : '1080:1920'
    writeFileSync(prefix + 'plan.json', JSON.stringify({ map, plan }, null, 2))
    run(
      ...sourceArgs(edit),
      '-threads',
      '2',
      '-filter_threads',
      '1',
      '-i',
      video,
      '-map',
      '0:v:0',
      '-vf',
      'fps=30' +
        filters.video +
        ',scale=' +
        size +
        ':force_original_aspect_ratio=increase,crop=' +
        size +
        ',setsar=1,tpad=stop_mode=clone:stop_duration=1',
      '-frames:v',
      String(plan.frames),
      '-start_number',
      '0',
      '-threads',
      '2',
      '-q:v',
      '2',
      path('src%d.jpg'),
      '-map',
      '0:a:0',
      '-af',
      'aresample=48000' + filters.audio + ',apad,atrim=end_sample=' + plan.frames * 1600,
      '-ac',
      '2',
      path('voice.wav'),
    )
    if (!existsSync(path('src' + (plan.frames - 1) + '.jpg'))) throw Error('Missing final source frame')
    const frames = await capture(plan, dir, !!options.backlitMatte)
    const score = plan.events.map((e) => [e.atMs, foleyAsset(e.sfx), -21])
    writeFileSync(prefix + 'dom.json', JSON.stringify({ frames, score }))
    await encodeFull(plan, dir, out)
  })
  return plan
}

// Also usable to remaster an existing set of audited CDP frames.
export async function encodeFull(plan: FullPlan, dir: string, out: string) {
  dir = resolve(dir)
  out = localPath(out, true)
  const prefix = out.slice(0, -4) + '-'
  const path = (name: string) => join(dir, name)
  run(
    // Bound the decoder, scaler and x264 separately. Auto-sized pools
    // can exhaust Windows commit memory on multi-core editing machines.
    '-threads',
    '2',
    '-filter_threads',
    '1',
    '-framerate',
    '30',
    '-start_number',
    '0',
    '-i',
    path('frame%d.png'),
    '-pix_fmt',
    'yuv420p',
    '-c:v',
    'libx264',
    '-threads',
    '3',
    '-crf',
    '16',
    '-preset',
    'veryfast',
    path('silent.mp4'),
  )
  const master = path('master.mp4')
  await masterFull(plan, dir, master)
  const report = look(master, prefix + 'dom.json', prefix)
  writeFileSync(prefix + 'look.json', JSON.stringify({ ...report, video: out }, null, 2))
  if (report.blocking.length) throw Error(JSON.stringify(report.blocking.slice(0, 5)))
  const pick = representative(plan)
    .map((i) => 'eq(n\\,' + i + ')')
    .join('+')
  run(
    '-i',
    master,
    '-vf',
    `select=${pick},scale=540:960:flags=lanczos,tile=4x2`,
    '-frames:v',
    '1',
    prefix + 'sheet.png',
  )
  renameSync(master, out)
}

export async function runFullCli(args: string[]) {
  const str = { type: 'string' } as const
  const { values: v } = parseArgs({
    args,
    options: {
      video: str,
      srt: str,
      out: str,
      'start-ms': str,
      'end-ms': str,
      'style-pack': str,
      'exclude-ranges': str,
      'trim-silence': { type: 'boolean' },
      'backlit-matte': { type: 'boolean' },
    },
  })
  if (!v.video || !v.srt || !v.out)
    throw Error(
      'Usage: tsx scripts/render/v6-full-pipeline.ts --video source.mp4 --srt input.srt --out final.mp4',
    )
  for (const [key, value] of Object.entries(v))
    if (typeof value === 'string' && value.startsWith('-')) throw Error('Invalid value for --' + key)
  const milliseconds = (key: 'start-ms' | 'end-ms') => {
    const value = v[key]
    if (value === undefined) return undefined
    if (!/^\d+$/.test(value) || !Number.isSafeInteger(Number(value))) throw Error('Invalid --' + key)
    return Number(value)
  }
  return renderFull({
    video: v.video,
    srt: v.srt,
    out: v.out,
    startMs: milliseconds('start-ms'),
    endMs: milliseconds('end-ms'),
    excludeRanges: v['exclude-ranges'],
    stylePack: v['style-pack'] as StylePack,
    trimSilence: v['trim-silence'],
    backlitMatte: v['backlit-matte'],
  })
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await runFullCli(process.argv.slice(2))
}
