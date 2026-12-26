import { afterEach, describe, expect, it } from 'vitest'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { runInNewContext } from 'node:vm'
import { run } from '../v6-cdp-engine/media'
import { alphaOptions, encodeAlpha, verifyAlpha } from './alpha'

const dirs: string[] = []
function temp() {
  const dir = mkdtempSync(join(tmpdir(), 'mf-alpha-'))
  dirs.push(dir)
  return dir
}
afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true })
})

describe('transparent template exports', () => {
  it('rejects option-like or ambiguous names before either render mode starts', () => {
    const dir = temp()
    for (const flags of [[], ['--alpha']]) {
      for (const comp of ['', ' ', '-project', '  -s', '--alpha', 'A" -output "B', 'A\\', 'A\nB', 'A\0B'])
        expect(() => alphaOptions(dir, comp, flags)).toThrow(/composition name/)
      expect(() => alphaOptions(dir, '第 1 章 - 225', flags)).not.toThrow()
    }
  })

  it('requires an explicit composition and non-conflicting 1-based hide indices', () => {
    const dir = temp()
    expect(alphaOptions(dir, 'Title', [])).toBeUndefined()
    expect(alphaOptions(dir, 'Title', ['--alpha', '--hide=1,3'])).toMatchObject({
      hide: [1, 3],
      file: join(dir, 'rgba.avi'),
    })
    expect(alphaOptions(dir, 'Urban', ['--alpha', '--urban'])).toMatchObject({ hide: [4, 5] })
    for (const flags of [
      ['--hide=1'],
      ['--alpha', '--hide=0'],
      ['--alpha', '--hide=2,'],
      ['--alpha', '--urban', '--hide=1'],
      ['--alpha', '--noise'],
    ])
      expect(() => alphaOptions(dir, 'Urban', flags)).toThrow()
    expect(() => alphaOptions(dir, undefined, ['--alpha'])).toThrow()
    expect(() => alphaOptions(dir, 'Other', ['--alpha', '--urban'])).toThrow()
    writeFileSync(join(dir, 'alpha.mov'), '')
    expect(() => alphaOptions(dir, 'Urban', ['--alpha'])).toThrow(/exists/)
  })

  it('hides only exact background names, preserves locks and refuses mattes or incorrect presets', () => {
    const jsx = readFileSync(new URL('alpha.jsx', import.meta.url), 'utf8')
    class AVLayer {
      enabled = true
      locked = true
      isTrackMatte = false
      constructor(public name: string) {}
    }
    const layers = ['BG 1', '背景', 'Background title', 'Text'].map((name) => new AVLayer(name))
    const settings = { Format: 'AVI', Channels: 'RGB + Alpha', Color: 'Premultiplied (Matted)' }
    const output = { templates: ['Lossless with Alpha'], applyTemplate() {}, getSettings: () => settings }
    const ctx = {
      AVLayer,
      File: class {},
      GetSettingsFormat: {},
      row() {},
      job: { alpha: { file: 'test.avi' } },
      target: { id: 1, duration: 15, numLayers: layers.length, layer: (i: number) => layers[i - 1] },
      p: { renderQueue: { items: { add: () => ({ outputModule: () => output }) } } },
    }
    runInNewContext(jsx, ctx)
    expect(layers.map((l) => l.enabled)).toEqual([false, false, true, true])
    expect(layers.every((l) => l.locked)).toBe(true)
    layers[0]!.isTrackMatte = true
    expect(() => runInNewContext(jsx, ctx)).toThrow(/Unsafe background/)
    layers[0]!.isTrackMatte = false
    settings.Channels = 'RGB'
    expect(() => runInNewContext(jsx, ctx)).toThrow(/Unexpected alpha/)
  })

  it('checks decoded alpha across the entire ProRes stream and rejects opaque and blank tracks', async () => {
    const dir = temp(),
      raw = join(dir, 'test.raw'),
      avi = join(dir, 'test.avi'),
      mov = join(dir, 'test.mov')
    const pixels = Buffer.alloc(64 * 64 * 4 * 2)
    function write(alphas: number[]) {
      for (let i = 0; i < pixels.length / 4; i++) pixels[4 * i + 3] = alphas[i % alphas.length]!
      writeFileSync(raw, pixels)
      run(
        '-f',
        'rawvideo',
        '-pixel_format',
        'bgra',
        '-video_size',
        '64x64',
        '-i',
        raw,
        '-c:v',
        'rawvideo',
        avi,
      )
    }
    for (const alpha of [0, 255]) {
      write([alpha])
      await expect(verifyAlpha(avi)).rejects.toThrow(/Empty or opaque/)
    }
    write([0, 128, 255, 0])
    await encodeAlpha(avi, mov)
    await expect(verifyAlpha(mov, [{ firstFrame: 1, endFrame: 2, top: 20, bottom: 21 }])).rejects.toThrow(
      /reserved area/,
    )
    expect(await verifyAlpha(mov)).toMatchObject({
      profile: '4444',
      color_space: 'bt709',
      color_transfer: 'bt709',
      color_primaries: 'bt709',
      transparent: 4096,
      partial: 2048,
      opaque: 2048,
    })
  }, 15000)
})
