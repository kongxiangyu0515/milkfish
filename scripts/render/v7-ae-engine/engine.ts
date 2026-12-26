import { execFileSync, spawn } from 'node:child_process'
import { existsSync, statSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { z } from 'zod'
import { captions, displayCaption, trustedFact } from '../v6-cdp-engine/facts'
import { beats } from './beats'
import { footageFile } from './inputs'

export const disclaimer = '口播演示口径 · 非保证分红，实际权益以正式保单条款为准'
// AE 18 expects a PostScript name or one of the mapped HarmonyOS family aliases.
const font = z
  .string()
  .regex(/^[A-Za-z0-9._ -]+$/)
  .trim()
  .min(1)
  .max(127)
  .transform((name) =>
    name.replace(
      /^HarmonyOS Sans SC(?: (Thin|Light|Regular|Medium|Bold|Black))?$/i,
      (_, weight: string | undefined) =>
        'HarmonyOS_Sans_SC_' +
        (weight ? weight[0]!.toUpperCase() + weight.slice(1).toLowerCase() : 'Regular'),
    ),
  )
  .optional()
const label = (count: number) => z.discriminatedUnion('kind', [
  z
    .object({
      kind: z.literal('text'),
      cue: z
        .number()
        .int()
        .min(0)
        .max(count - 1),
      text: z.string().min(1),
      font,
    })
    .strict(),
  z.object({ kind: z.literal('risk'), text: z.literal(disclaimer), font }).strict(),
  z.object({ kind: z.literal('footage'), file: z.string().min(1) }).strict(),
])
export function bindings(input: unknown, cues = captions.map((c) => c[2])) {
  const slots = z
    .record(z.string().regex(/^(?:text:\d+:\d+|media:\d+|essential:\d+:\d+:\d+(?:\.\d+)*)$/), label(cues.length))
    .parse(input)
  for (const [key, value] of Object.entries(slots)) {
    if (value.kind === 'footage') {
      if (key.startsWith('text:')) throw Error('Wrong footage slot ' + key)
      value.file = footageFile(value.file)
    } else {
      if (key.startsWith('media:')) throw Error('Expected footage')
      if (value.kind === 'text') trustedFact(value.text, cues[value.cue]!)
    }
  }
  return slots
}
export function findPair(dirs: string[]) {
  for (const dir of dirs) {
    const after = join(dir, 'AfterFX.exe'),
      render = join(dir, 'aerender.exe')
    if (existsSync(after) && existsSync(render) && statSync(after).isFile() && statSync(render).isFile())
      return { after, render }
  }
  throw Error('No matching AE pair. Set AE_SUPPORT to Support Files')
}
export function discover() {
  const roots = execFileSync(
    'powershell.exe',
    [
      '-NoProfile',
      '-Command',
      '[Console]::OutputEncoding=[Text.Encoding]::UTF8; [IO.DriveInfo]::GetDrives() | Where-Object {$_.DriveType -eq "Fixed" -and $_.IsReady} | ForEach-Object {Get-ChildItem ($_.Name+"*Adobe After Effects*/Support Files"),($_.Name+"*/*Adobe After Effects*/Support Files"),($_.Name+"Program Files/Adobe/*After Effects*/Support Files") -Directory -ErrorAction Ignore | Select-Object -ExpandProperty FullName};exit 0',
    ],
    { windowsHide: true, encoding: 'utf8' },
  )
    .trim()
    .split(/\r?\n/)
  const pair = findPair([process.env.AE_SUPPORT, ...roots].filter((d): d is string => !!d))
  const version = execFileSync(
    'powershell.exe',
    ['-NoProfile', '-Command', '(Get-Item -LiteralPath $env:MF_BINARY).VersionInfo.FileVersion'],
    { env: { ...process.env, MF_BINARY: pair.after }, encoding: 'utf8', windowsHide: true },
  ).trim()
  return { ...pair, version }
}
export function masterFacts() {
  const get = (cue: number, s: string) => trustedFact(s, captions[cue]![2]).text
  return {
    hook: get(1, '225'),
    stamp: get(1, '225提领'),
    product: get(4, '星河尊享2'),
    broken: get(3, '断单'),
    market: get(2, '望而却步'),
    plans: [
      { label: get(6, '两年交'), code: get(6, '225') },
      { label: get(7, '五年交'), code: get(7, '555') },
    ],
    start: get(10, '从第二年开始'),
    rate: get(11, '5%'),
  }
}
export function script(mode: 'master' | 'template' | 'health', job: object) {
  const read = (name: string) => readFileSync(new URL(name + '.jsx', import.meta.url), 'utf8').trim()
  return read('host')
    .replace('/* PROGRAM */', () => read(mode).replace('/* ALPHA */', () => read('alpha')))
    .replace('/* JOB */', () =>
      JSON.stringify({
        ...job,
        beats,
        disclaimer,
        facts: masterFacts(),
        captions: captions.map(([a, b, t]) => [a / 1000, b / 1000, displayCaption(t)]),
      }).replace(/[\u2028\u2029]/g, (c) => (c === '\u2028' ? '\\u2028' : '\\u2029')),
    )
}
export function receipt(data: Buffer) {
  const parts = [...data.toString('latin1').matchAll(/MFSTART(\d+)_(.*?)MFEND/g)].sort(
    (a, b) => Number(a[1]) - Number(b[1]),
  )
  if (!parts.length) throw Error('No AE receipt')
  let raw = ''
  for (const [, offset, value] of parts) {
    if (Number(offset) !== raw.length) throw Error('Incomplete receipt')
    raw += value
  }
  const result = decodeURIComponent(raw)
  if (result.startsWith('ERROR')) throw Error(result)
  return result
}
export async function execute(mode: Parameters<typeof script>[0], dir: string, job: object) {
  const { after } = discover()
  const tmp = mkdtempSync(join(dir, 'jsx-')),
    jsx = join(tmp, 'run.jsx'),
    result = join(tmp, 'status.aep')
  writeFileSync(jsx, '\ufeff' + script(mode, { ...job, receipt: result }))
  const start = Date.now()
  const child = spawn(after, ['-m', '-noui', '-r', jsx], { windowsHide: true, stdio: 'ignore' })
  let err: Error | undefined
  child.on('error', (e) => {
    err = e
  })
  try {
    while (!existsSync(result)) {
      if (err) throw err
      if (child.exitCode !== null || Date.now() - start > 180000)
        throw Error('AE failed or timed out ' + child.exitCode + ' ' + jsx)
      await sleep(250)
    }
    await sleep(600)
    console.log('AE project + receipt ms', Date.now() - start)
    return receipt(readFileSync(result))
  } finally {
    if (child.exitCode === null) child.kill()
  }
}
