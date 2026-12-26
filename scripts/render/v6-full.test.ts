import { describe, expect, it } from 'vitest'
import { auditV6Layouts, parseSubtitles, V6_MASTERS } from '@milkfish/director'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { readFileSync, writeFileSync } from 'node:fs'
import { inspect, scratch } from './media'
import { run } from './v6-cdp-engine/media'
import { compileFullPlan, representative, renderFull, runFullCli } from './v6-full-pipeline'
import { atFrame, captionPages } from './v6-cdp-engine/full-plan'
import { bootstrap } from './v6-cdp-engine/render-pipeline'
import { withPage } from './v6-cdp-engine/cdp-client'
import { auditFrame, type Box } from './v6-look-qa'

const insurance = [
  '在我看来是现在6.5%时代非常强的一款产品。',
  '这里并不是说保证回报。',
  '那两年交可以实现225提领，',
  '而五年交可以实现555提领。',
  '像我说的225提领，就是两年交，从第二年开始，',
  '每年可以领取总保费的5%。',
  '而555提领啊，就是五年交，从第五年开始每年领取总保费的5%。',
  '那么星河尊享2这个产品啊，除了像是我上面说的这两种提取方式之外，',
  '那我也总结了几种提取的方式，有感兴趣的可以保存一下。',
  '具体的我也举两个例子，分别是225和567提取，帮大家看看星河尊享2的具体回报。',
  '那假设我们以两年交，总保费40万美元来举例子，',
  '那从第二年开始，每年都可以领取总保费的5%，也就是2万美元。',
  '16年末的时候，剩余现金价值41万美元，首次实现现价回本。',
]
function srt(lines: string[]) {
  const stamp = (n: number) => new Date(n * 4000).toISOString().slice(11, 23).replace('.', ',')
  return lines.map((line, i) => [i + 1, stamp(i) + ' --> ' + stamp(i + 1), line].join('\n')).join('\n\n')
}
const makePlan = () => compileFullPlan(srt(insurance), 4000 * insurance.length)
describe('full-film mapping', () => {
  it('preserves director rotation, clean tails and timeline bounds', async () => {
    const plan = await makePlan()
    expect(auditV6Layouts(plan.rhythm.shots, plan.durationMs).blocking).toEqual([])
    expect(new Set(plan.shots.map((s) => s.template))).toEqual(
      new Set(['clean', 'comparison', 'paper', 'hook', 'evidence']),
    )
    const clean = Array.from({ length: plan.frames }, (_, i) => atFrame(plan, i)).filter((f) => !f.shot)
    expect(clean.length).toBe(plan.cleanFrames)
    expect(clean.length / plan.frames).toBeGreaterThanOrEqual(0.35)
    expect(representative(plan)).toHaveLength(8)
    expect(representative(plan).at(-1)).toBe(plan.frames - 1)
    expect(plan.events.length).toBeGreaterThan(0)
    for (const e of plan.events) expect(e.mixSample - e.preRollSamples).toBe(e.atMs * 48 - 2048)
  })
  it.each(V6_MASTERS)('locks %s without changing the source rhythm', async (style) => {
    const p = await compileFullPlan(srt(insurance), 4000 * insurance.length, style)
    expect(p.shots.every((s) => s.master === style)).toBe(true)
    expect(new Set(p.rhythm.shots.map((s) => s.master)).size).toBe(3)
  })
  it('keeps denials, bounds and full-width ranges unaccented', async () => {
    const lines = [
      '並非沒有風險，也絕不保證回報。',
      '收益在－３．５％～＋６．８％之間。',
      '不能说一定没有损失。',
      '回報最高為６．５％。',
    ]
    const p = await compileFullPlan(srt(lines), lines.length * 4000)
    expect(p.cleanRatio).toBe(1)
    expect(p.events).toHaveLength(0)
    expect(p.captions.map((c) => c.text)).toEqual(lines)
    expect(p.captions.every((c) => c.quiet && !c.highlight)).toBe(true)
  })
  it('does not split a range or leave a punctuation flash', () => {
    const text = '在这里我们再举一个例子，请注意，回報在－３．５％至＋６．８％之間，並非沒有風險。'
    const pages = captionPages(parseSubtitles(srt([text])).sentences[0]!)
    expect(pages.map((p) => p.text).join('')).toBe(text)
    expect(pages.some((p) => p.text.includes('－３．５％至＋６．８％'))).toBe(true)
    expect(pages.every((p) => p.text.length > 1 && p.quiet && !p.highlight)).toBe(true)
  })
  it('paginates unpunctuated long speech without severing a denial', () => {
    const text =
      '我们在这里需要强调关于这份合同的条款和限制尤其要注意并非保证有任何回报具体以后续的实际条款和说明为准'
    const pages = captionPages(parseSubtitles(srt([text])).sentences[0]!)
    expect(pages.length).toBeGreaterThan(1)
    expect(pages.map((p) => p.text).join('')).toBe(text)
    expect(pages.some((p) => p.text.includes('并非保证'))).toBe(true)
  })
  it.each(['0%', '０％', '零', '〇', '0', '０', '0.00%', '０．００％', '0 %', '零任何'])(
    'keeps %s and the guarantee on the same quiet page',
    (prefix) => {
      for (const promise of ['保证', '保證']) {
        // Force the preferred break immediately before or inside the guarantee.
        for (const offset of [0, 1]) {
          const text = '一'.repeat(32 - prefix.length - offset) + prefix + promise + '回报每年领取5%仅供参考'
          const pages = captionPages(parseSubtitles(srt([text])).sentences[0]!)
          expect(pages.length).toBeGreaterThan(1)
          expect(pages.map((p) => p.text).join('')).toBe(text)
          expect(pages.some((p) => p.text.includes(prefix + promise))).toBe(true)
          expect(pages.every((p) => p.quiet && !p.highlight)).toBe(true)
        }
      }
    },
  )
  it.each([
    [970, 1000, 30],
    [70, 100, 3],
  ])('bounds sheet samples for a cue at %i..%i ms', async (start, duration, frames) => {
    const stamp = (ms: number) => new Date(ms).toISOString().slice(11, 23).replace('.', ',')
    const plan = await compileFullPlan('1\n' + stamp(start) + ' --> ' + stamp(duration) + '\n你好', duration)
    expect(plan.frames).toBe(frames)
    expect(plan.shots[0]?.first).toBe(frames - 1)
    expect(atFrame(plan, frames - 2).caption).toBeUndefined()
    expect(atFrame(plan, frames - 1).caption?.text).toBe('你好')
    // Previously saved plans may still have an exclusive frame index as their start.
    const legacy = { ...plan, shots: plan.shots.map((s) => ({ ...s, first: frames, end: frames })) }
    for (const samples of [representative(plan), representative(legacy)]) {
      expect(samples).toHaveLength(Math.min(8, frames))
      expect(samples.at(-1)).toBe(frames - 1)
      expect(samples.every((i) => Number.isInteger(i) && i >= 0 && i < frames)).toBe(true)
    }
  })
  it.each([
    ['--out=../../outside.mp4', /Invalid output path/],
    ['--out=nested\\..\\escaped.mp4', /Invalid output path/],
    ['--out=.mp4', /Invalid output path/],
    ['--out=nested/.MP4', /Invalid output path/],
    ['--out=nested/-evil.mp4', /Invalid output path/],
    ['--out=bad\0name.mp4', /Invalid output path/],
    ['--video=http://example.invalid/input.mp4', /Invalid input path/],
    ['--srt=concat:input.srt', /Invalid input path/],
    ['--video=dir/-f', /Invalid input path/],
    ['--video=-f', /Invalid value/],
    ['--srt=-option', /Invalid value/],
    ['--out=-evil.mp4', /Invalid value/],
    ['--style-pack=-option', /Invalid value/],
    ['--exclude-ranges=-option', /Invalid value/],
    ['--start-ms=-1', /Invalid value/],
    ['--start-ms=', /Invalid --start-ms/],
    ['--end-ms=', /Invalid --end-ms/],
    ['--start-ms= ', /Invalid --start-ms/],
    ['--start-ms=1.5', /Invalid --start-ms/],
    ['--end-ms=1e3', /Invalid --end-ms/],
    ['--end-ms=9007199254740992', /Invalid --end-ms/],
  ] as const)('rejects %s before opening media', async (arg, error) => {
    const defaults = ['--video=missing.mp4', '--srt=missing.srt', '--out=valid.mp4']
    const args = defaults.filter((a) => a.split('=')[0] !== arg.split('=')[0])
    await expect(runFullCli([...args, arg])).rejects.toThrow(error)
  })
  it('enforces output and local file checks for API callers too', async () => {
    const inputs = { video: '.', srt: 'missing.srt' }
    await expect(renderFull({ ...inputs, out: 'a/b/../../escaped.mp4' })).rejects.toThrow(
      'Invalid output path',
    )
    await expect(renderFull({ ...inputs, out: 'valid.mp4' })).rejects.toThrow('regular input file')
  })
  it('handles unrelated narration and rejects invalid styles', async () => {
    const lines = ['今天带大家观察云层。', '先看山谷，再看远处。']
    const p = await compileFullPlan(srt(lines), 8000)
    expect(p.domainPack).toBe('general-knowledge')
    expect(p.captions.map((c) => c.text)).toEqual(lines)
    await expect(compileFullPlan(srt(lines), 8000, 'unknown' as never)).rejects.toThrow('style pack')
  })
  it.runIf(process.env.MILKFISH_TEST_CDP === '1').each(['000', '970'])(
    'encodes, masters stereo AAC and audits the complete clip with a cue at %s ms',
    async (start) => {
      await scratch(join(tmpdir(), 'milkfish.mp4'), async (dir) => {
        const video = join(dir, 'input.mp4')
        const subtitles = join(dir, 'input.srt')
        const out = join(dir, 'output.mp4')
        run(
          '-f',
          'lavfi',
          '-i',
          'color=gray:s=270x480:r=30:d=1',
          '-stream_loop',
          '-1',
          '-i',
          'assets/sfx/whoosh.wav',
          '-t',
          '1',
          '-c:v',
          'libx264',
          '-c:a',
          'aac',
          video,
        )
        writeFileSync(subtitles, '1\n00:00:00,' + start + ' --> 00:00:01,000\n今天带大家观察云层。\n')
        const plan = await runFullCli([
          '--video=' + video,
          '--srt=' + subtitles,
          '--out=' + out,
          '--start-ms=0',
          '--end-ms=1000',
        ])
        const media = inspect(out)
        expect(plan.frames).toBe(30)
        expect(atFrame(plan, 29).caption?.text).toBe('今天带大家观察云层。')
        expect(media.video).toMatchObject({ width: 1080, height: 1920 })
        expect(media.audio).toMatchObject({ codec_name: 'aac', channels: 2, sample_rate: '48000' })
        expect(JSON.parse(readFileSync(join(dir, 'output-look.json'), 'utf8'))).toMatchObject({
          domSamples: 30,
          blocking: [],
        })
      })
    },
    60000,
  )
  it.runIf(process.env.MILKFISH_TEST_CDP === '1')(
    'audits real Edge entry, middle and exit geometry',
    async () => {
      const p = await makePlan()
      await withPage(async (page) => {
        await page.evaluate(bootstrap(true))
        const url = await page.evaluate<string>("document.createElement('canvas').toDataURL()")
        for (const s of p.shots) {
          for (const i of new Set([
            s.first,
            Math.floor((s.first + s.end) / 2),
            Math.max(s.first, s.end - 1),
          ])) {
            const data = atFrame(p, i)
            const boxes = await page.evaluate<Box[]>(
              `window.fullFrame(${JSON.stringify(data)},'${url}',false)`,
            )
            expect(auditFrame(i, boxes).blocking).toEqual([])
            expect(boxes.find((b) => b.role === 'caption')?.text).toBe(data.caption?.text)
          }
        }
      })
    },
    60000,
  )
})
