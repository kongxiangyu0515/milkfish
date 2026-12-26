import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import ts from 'typescript'
import { withPage } from './cdp-client'
import { mix, score, primingSamples } from './audio-sync'
import { output, cache, run, ffmpeg } from './media'
import { look } from '../v6-look-qa'
import type { renderAt } from './scene'
import { pathToFileURL } from 'node:url'
const source = process.env.MILKFISH_SOURCE || 'D:/实验视频/20261223-213835.mp4'
const cuts = [
  [47.9, 13.8],
  [74, 0.2],
  [82.5, 6],
] as const
function prepare() {
  const args = cuts.flatMap(([start, duration]) => [
    '-ss',
    String(start),
    '-t',
    String(duration),
    '-i',
    source,
  ])
  const graph = cuts
    .map(
      ([, duration], i) =>
        `[${i}:v]trim=end_frame=${Math.round(duration * 30)},setpts=PTS-STARTPTS[v${i}];[${i}:a]aresample=48000,atrim=end_sample=${duration * 48000},asetpts=PTS-STARTPTS[a${i}];`,
    )
    .join('')
  run(
    ...args,
    '-filter_complex',
    graph + '[v0][v1][v2]concat=n=3:v=1:a=0[v];[a0][a1][a2]concat=n=3:v=0:a=1[a]',
    '-map',
    '[v]',
    '-r',
    '30',
    '-start_number',
    '0',
    '-frames:v',
    '600',
    cache + '/%03d.png',
    '-map',
    '[a]',
    cache + '/voice.wav',
  )
}
export function bootstrap(full = false) {
  const read = (f: string) => readFileSync(new URL(f, import.meta.url), 'utf8')
  const modules = ['../v6-physics', './facts', './clock', './portrait', './scene', ...(full ? ['./full-scene'] : [])].map((id) => {
    const src = read(id + (id.startsWith('..') ? '/index' : '') + '.ts')
    const js = ts.transpileModule(src, {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    }).outputText
    return `((exports)=>{${js}})(mods['${id}']={});`
  })
  return `(()=>{const mods={},require=k=>mods[k];${modules.join('\n')}
 document.head.innerHTML='<style>'+${JSON.stringify(read('theme.css'))}+'</style>'
 if(mods['./full-scene']) window.fullFrame=mods['./full-scene'].fullFrame
 let now=0
 Object.defineProperty(performance,'now',{value:()=>now})
 window.renderAt=window.__MILKFISH_V6_RENDER_AT__=(t,meta={})=>{
   now=t
   return mods['./scene'].renderAt(t,meta.sourceFrame??window.sourceFrame,meta.overlayOnly)
 }
 })()`
}
type Geometry = Awaited<ReturnType<typeof renderAt>>
export async function render(preview = false, overlayOnly = false) {
  const frames: { frame: number; boxes: Geometry }[] = []
  const video = cache + (overlayOnly ? '/overlay.mov' : preview ? '/preview.mp4' : '/silent.mp4')
  const codec = overlayOnly
    ? ['-vf', 'format=argb', '-c:v', 'qtrle']
    : ['-vf', 'format=yuv420p', '-c:v', 'libx264', '-crf', '16', '-preset', 'veryfast']
  await withPage(async (page) => {
    await page.evaluate(bootstrap())
    const proc = spawn(
      ffmpeg,
      [
        '-y',
        '-v',
        'error',
        '-xerror',
        '-f',
        'image2pipe',
        '-framerate',
        '30',
        '-vcodec',
        'png',
        '-i',
        'pipe:0',
        ...codec,
        video,
      ],
      { windowsHide: true, stdio: ['pipe', 'ignore', 'inherit'] },
    )
    // Failed spawns emit error and close but never exit. Avoid an unhandled
    // close promise rejection while a screenshot is still in flight.
    const closed = new Promise<number | null>((resolve) => proc.once('close', resolve))
    let pipeError: Error | undefined
    proc.stdin.on('error', (error) => {
      pipeError = error
    })
    await once(proc, 'spawn')
    try {
      const list = preview
        ? [0, 65, 90, 142, 165, 235, 264, 267, 272, 315, 352, 356, 358, 366, 372, 448, 455, 550, 552, 592]
        : Array.from({ length: 600 }, (_, i) => i)
      for (const frame of list) {
        const file = cache + '/' + String(frame).padStart(3, '0') + '.png'
        const src = 'data:image/png;base64,' + readFileSync(file).toString('base64')
        const boxes = await page.evaluate<Geometry>(
          `window.__MILKFISH_V6_RENDER_AT__(${(frame * 1000) / 30},{sourceFrame:${JSON.stringify(src)},overlayOnly:${overlayOnly}})`,
        )
        frames.push({ frame, boxes })
        const data = await page.png()
        if (pipeError || proc.stdin.destroyed) throw pipeError ?? Error('FFmpeg closed stdin')
        await new Promise<void>((ok, fail) => proc.stdin.write(data, (err) => (err ? fail(err) : ok())))
        if (frame % 30 === 0) console.log(frame)
      }
    } finally {
      proc.stdin.end()
    }
    if ((await closed) !== 0 || pipeError) throw Error('FFmpeg encode failed')
  })
  writeFileSync(
    overlayOnly ? cache + '/overlay.json' : preview ? cache + '/preview.json' : output + 'dom.json',
    JSON.stringify({ frames, score }),
  )
  if (preview && !overlayOnly)
    run('-i', video, '-vf', 'scale=324:576,tile=5x4', '-frames:v', '1', cache + '/preview.png')
}
export async function master() {
  // MP4 edit lists can remove the entire AAC delay. Measure residual with an impulse.
  const impulse = cache + '/impulse.m4a'
  run('-f', 'lavfi', '-i', 'aevalsrc=if(eq(n\\,4800)\\,0.8\\,0):s=48000:d=1', '-c:a', 'aac', impulse)
  const raw = run('-i', impulse, '-f', 's16le', '-')
  let peak = 0
  for (let i = 0; i < raw.length; i += 2)
    if (Math.abs(raw.readInt16LE(i)) > Math.abs(raw.readInt16LE(peak))) peak = i
  const offset = primingSamples(process.env.MILKFISH_PRIMING_SAMPLES, Math.max(0, peak / 2 - 4800))
  console.log('AAC residual samples', offset)
  run('-i', cache + '/voice.wav', ...(await mix(cache, offset)), cache + '/mix.wav')
  run(
    '-i',
    cache + '/silent.mp4',
    '-i',
    cache + '/mix.wav',
    '-map',
    '0:v',
    '-map',
    '1:a',
    '-c:v',
    'copy',
    '-af',
    'volume=0.41dB,apad,atrim=end_sample=960000',
    '-c:a',
    'aac',
    '-b:a',
    '256k',
    '-movflags',
    '+faststart',
    output + 'commercial.mp4',
  )
}
async function main() {
  mkdirSync(cache, { recursive: true })
  const mode = process.argv[2]
  if (mode === 'look') {
    if (look(process.argv[3], process.argv[4], process.argv[5]).blocking.length) process.exitCode = 1
    return
  }
  if (mode === 'overlay') return render(process.argv[3] === 'preview', true)
  if (mode && !['prepare', 'master', 'preview', 'render'].includes(mode))
    throw Error('Unknown command ' + mode)
  if (!mode || mode === 'prepare') prepare()
  if (mode === 'prepare') return
  if (mode !== 'master') await render(mode === 'preview')
  if (mode !== 'preview') {
    await master()
    if (look().blocking.length) process.exitCode = 1
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  main().catch((e) => {
    console.error(e)
    process.exitCode = 1
  })
