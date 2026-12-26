import { createHash, randomUUID } from 'node:crypto'
import { execFile, execFileSync } from 'node:child_process'
import { promisify } from 'node:util'
import { tmpdir } from 'node:os'
import { basename, join } from 'node:path'
import {
  mkdirSync,
  mkdtempSync,
  readdirSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { ffmpeg, ffprobe } from '../v6-cdp-engine/media'
import { discover, execute } from './engine'
import { assertComposition } from './inputs'
export { fingerprint } from './gallery-files'
import { fingerprint, cacheName, confined, indexName, library, readIndex } from './gallery-files'
import { imagePath, templateSchema, type Template } from './gallery-contract'

const run = promisify(execFile)
function scan(root: string, dir = root): string[] {
  const entries = readdirSync(dir, { withFileTypes: true })
  if (entries.some((e) => e.name === '.git')) throw Error('Repository excluded')
  return entries.flatMap((e) => {
    if (e.isSymbolicLink() || e.name.toLowerCase() === cacheName) return []
    const file = join(dir, e.name)
    if (e.isDirectory()) return scan(root, confined(root, file))
    return e.isFile() && /\.aep$/i.test(e.name) ? [confined(root, file)] : []
  })
}
export function metadata(raw: string) {
  const rows = raw
    .split('\n')
    .filter(Boolean)
    .map((line) => {
      const [id, name, value, type, edit] = line.split('|')
      return {
        id: id!,
        name: decodeURIComponent(name!),
        value: decodeURIComponent(value!),
        type,
        editable: edit === 'yes',
      }
    })
  const refs = new Map<string, string[]>()
  const comps = rows
    .filter((r) => r.type === 'composition')
    .map((r) => {
      const id = r.id.slice(5)
      const [w, h, rate, start, ...children] = rows.find((x) => x.id === 'info:' + id)!.value.split(',')
      refs.set(id, children)
      return {
        id,
        name: r.name,
        width: Number(w),
        height: Number(h),
        durationSec: Number(r.value),
        fps: Number(rate),
        startFrame: Math.round(Number(start) * Number(rate)),
      }
    })
  const used = new Set([...refs.values()].flat())
  const main = comps
    .filter((c) => !used.has(c.id))
    .sort(
      (a, b) =>
        Number(/^(main|final|render|master|主合成|输出)$/i.test(b.name)) -
          Number(/^(main|final|render|master|主合成|输出)$/i.test(a.name)) ||
        b.width * b.height - a.width * a.height ||
        b.durationSec - a.durationSec,
    )[0]
  if (!main || comps.filter((c) => c.name === main.name).length !== 1)
    throw Error('Missing or ambiguous composition')
  assertComposition(main.name)
  const reachable = new Set([main.id])
  for (const id of reachable) for (const child of refs.get(id) ?? []) reachable.add(child)
  const slots: Template['slots'] = []
  let paletteSlot: string | undefined
  for (const r of rows) {
    if (!r.editable || !reachable.has(r.id.split(':')[1]!)) continue
    const label = r.name.split('/').at(-1)!
    if (r.type === 'number') {
      // Essential controls can also drive transforms or easing. Only expose opted-in fields.
      if (label === 'Milkfish Palette') {
        paletteSlot = r.id
        continue
      }
      if (!/^(?:value|number|count|rate|数字|数值|金额|百分比)$/i.test(label)) continue
    }
    if (r.type === 'media' && r.id.startsWith('media:') && !imagePath.test(r.value)) continue
    const type =
      r.type === 'media'
        ? 'image'
        : r.type === 'number' || /^[+-]?\d+(\.\d+)?$/.test(r.value)
          ? 'number'
          : 'text'
    slots.push({
      id: r.id,
      layerName: r.name,
      type,
      defaultText: r.type === 'media' ? '' : r.value,
      maxChars: type === 'image' ? 4096 : Math.max(r.type === 'number' ? 12 : 1, r.value.length),
    })
  }
  return {
    compName: main.name,
    width: main.width,
    height: main.height,
    durationSec: main.durationSec,
    compositions: comps.map(({ id, ...c }) => c),
    slots,
    paletteSlot,
    allowedBrandPalettes: paletteSlot ? ['original', 'navy', 'amber'] : ['original'],
    sceneTags: [
      slots.some((s) => s.type === 'number')
        ? 'data'
        : slots.some((s) => s.type === 'image')
          ? 'illustration'
          : 'title',
    ],
  }
}
// AE can return exit code zero after a plug-in abort. Never loop or pad a partial render.
export function checkFrames(file: string, expected: number, seconds?: number) {
  const [stream] = JSON.parse(
    execFileSync(
      ffprobe,
      ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=duration,nb_frames', '-of', 'json', file],
      { encoding: 'utf8', windowsHide: true },
    ).trim(),
  ).streams
  const count = Number(stream?.nb_frames)
  if (!Number.isSafeInteger(count) || count !== expected)
    throw Error('Unexpected frame count ' + count + ' / ' + expected)
  if (seconds !== undefined && !(Math.abs(Number(stream.duration) - seconds) < 0.001))
    throw Error('Unexpected duration ' + stream.duration + ' / ' + seconds)
}
async function render(t: Template, work: string, binary: string, output: string) {
  const comp = t.compositions.find((c) => c.name === t.compName)!
  const avi = join(work, 'preview.avi')
  const frames = Math.max(1, Math.round(Math.min(3, t.durationSec) * comp.fps))
  const options = { windowsHide: true, timeout: 900000, maxBuffer: 8 * 1024 * 1024 }
  await run(
    binary,
    [
      '-mem_usage',
      '15',
      '32',
      '-project',
      t.aepPath,
      '-comp',
      t.compName,
      '-s',
      String(comp.startFrame),
      '-e',
      String(comp.startFrame + frames - 1),
      '-output',
      avi,
    ],
    options,
  )
  checkFrames(avi, frames)
  await run(
    ffmpeg,
    [
      '-v',
      'error',
      '-xerror',
      '-stream_loop',
      '-1',
      '-i',
      avi,
      '-t',
      '3',
      '-an',
      '-vf',
      'fps=30,scale=640:640:force_original_aspect_ratio=decrease,scale=trunc(iw/2)*2:trunc(ih/2)*2',
      '-pix_fmt',
      'yuv420p',
      '-c:v',
      'libx264',
      '-crf',
      '23',
      '-movflags',
      '+faststart',
      output,
    ],
    options,
  )
  checkFrames(output, 90, 3)
}
function validPreview(file: string) {
  if (!statSync(file, { throwIfNoEntry: false })?.isFile()) return false
  try {
    checkFrames(file, 90, 3)
    return true
  } catch {
    return false
  }
}
function writeIndex(root: string, templates: Template[]) {
  const temp = join(root, randomUUID() + '.json')
  writeFileSync(temp, JSON.stringify(templates, null, 2), { flag: 'wx' })
  try {
    renameSync(temp, confined(root, join(root, indexName)))
  } finally {
    rmSync(temp, { force: true })
  }
}
export async function ingest(dir: string, skipExisting = true, findAE = discover) {
  const root = library(dir)
  const files = scan(root).sort()
  const previous = readIndex(root)
  const templates: Template[] = []
  const failures: string[] = []
  let rendered = 0,
    skipped = 0
  if (!files.length) {
    if (previous.length) writeIndex(root, [])
    return { root, status: 'empty', templates, failures, rendered, skipped }
  }
  let number = previous.reduce((n, t) => Math.max(n, Number(t.code.slice(4))), 0)
  const cache = confined(root, join(root, cacheName))
  mkdirSync(cache, { recursive: true })
  let ae: ReturnType<typeof discover> | undefined
  for (const file of files) {
    const old = previous.find((t) => t.aepPath === file)
    const hash = await fingerprint(file)
    const id = createHash('sha256')
      .update(file + '\0' + hash)
      .digest('hex')
      .slice(0, 24)
    const previewVideoPath = confined(root, join(cache, id + '.mp4'))
    const valid = old?.id === id && old.fingerprint === hash && validPreview(previewVideoPath)
    if (skipExisting && valid) {
      templates.push(old)
      skipped++
      continue
    }
    try {
      ae ??= findAE()
    } catch {
      return { root, status: 'no-ae', templates: previous, failures, rendered, skipped }
    }
    const work = mkdtempSync(join(tmpdir(), 'milkfish-'))
    const pending = join(cache, randomUUID() + '.mp4')
    try {
      const raw = await execute('template', work, { gallery: true, template: file })
      const t = templateSchema.parse({
        ...metadata(raw),
        id,
        code: old?.code ?? 'AEP-' + String(++number).padStart(3, '0'),
        name: basename(file),
        aepPath: file,
        previewVideoPath,
        fingerprint: hash,
        lockLayoutAndEasing: true,
      })
      await render(t, work, ae.render, pending)
      if ((await fingerprint(file)) !== hash) throw Error('Project changed during render')
      renameSync(pending, previewVideoPath)
      templates.push(t)
      rendered++
    } catch (error) {
      console.error(file, error)
      failures.push(basename(file))
      if (valid) templates.push(old)
    } finally {
      rmSync(pending, { force: true })
      rmSync(work, { recursive: true, force: true, maxRetries: 5 })
    }
  }
  writeIndex(root, templates)
  return { root, status: failures.length ? 'partial' : 'ok', templates, failures, rendered, skipped }
}
