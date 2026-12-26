import { describe, expect, it, vi } from 'vitest'
import { mkdtempSync, rmSync, writeFileSync, mkdirSync, symlinkSync, realpathSync } from 'node:fs'
import { join, parse } from 'node:path'
import { tmpdir } from 'node:os'
import { execFileSync } from 'node:child_process'
import { ffmpeg } from '../v6-cdp-engine/media'
import { checkFrames, ingest, metadata } from './gallery'
import { cacheName, confined, library, readIndex } from './gallery-files'
import { makeShot, safePath, templateSchema } from './gallery-contract'
import { galleryBindings } from './gallery-bind'
import * as engine from './engine'

const raw = [
  'comp:1|Insert|4|composition|no|',
  'info:1|Insert|1920,1080,30,0|info|no|',
  'comp:2|Final|6|composition|no|',
  'info:2|Final|540,960,25,1,1,4,5|info|no|',
  'text:1:1|Insert/Title|Title|text|yes|',
  'text:1:2|Insert/Animated|Danger|text|no|',
  'text:3:4|Unused/Title|Other|text|yes|',
  'essential:2:1:1|Insert/Scale|80|number|yes|',
  'essential:2:1:2|Insert/Count|10|number|yes|',
  'media:4|Image|D:/图像.png|media|yes|',
  'media:5|Sound|D:/配乐.wav|media|yes|',
].join('\n')
const template = templateSchema.parse({
  ...metadata(raw),
  id: 'a'.repeat(24),
  fingerprint: 'c'.repeat(64),
  name: '模板.aep',
  code: 'AEP-001',
  aepPath: 'X:/库/模板.aep',
  previewVideoPath: 'X:/库/.milkfish-previews/a.mp4',
  lockLayoutAndEasing: true,
})
const slots = { 'text:1:1': '标题', 'essential:2:1:2': '22', 'media:4': 'D:/图像.jpg' }

describe('commercial gallery', () => {
  it('re-inspects the project and binds gallery edits for the alpha worker', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'mf-bind-'))
    const scan = raw.replace('Scale', 'Milkfish Palette')
    const inspect = vi.spyOn(engine, 'execute').mockResolvedValue(scan)
    try {
      const aepPath = join(dir, 'main.aep')
      const file = join(dir, 'image.jpg')
      writeFileSync(aepPath, '')
      writeFileSync(file, '')
      const t = templateSchema.parse({ ...template, ...metadata(scan), aepPath })
      const shot = makeShot(t, { ...slots, 'media:4': file }, 3, 'amber')
      const bound = await galleryBindings(t, shot, dir)
      expect(bound.slots).toEqual({
        'text:1:1': { kind: 'text', text: '标题' },
        'essential:2:1:2': { kind: 'text', text: '22' },
        'media:4': { kind: 'footage', file: realpathSync.native(file) },
        'essential:2:1:1': { kind: 'text', text: '2' },
      })
      inspect.mockResolvedValue(raw)
      await expect(galleryBindings(t, shot, dir)).rejects.toThrow()
    } finally {
      inspect.mockRestore()
      rmSync(dir, { recursive: true, force: true })
    }
  })
  it('selects the root composition and exposes only reachable, editable content', () => {
    expect(template).toMatchObject({ compName: 'Final', width: 540, height: 960, durationSec: 6 })
    expect(template.compositions[1]).toMatchObject({ startFrame: 25, fps: 25 })
    expect(template.slots.map((s) => s.type)).toEqual(['text', 'number', 'image'])
    expect(makeShot(template, slots, 3, 'original')).toMatchObject({
      slots,
      durationSec: 3,
      lockLayoutAndEasing: true,
    })
  })
  it.each(['-output', '  -s', 'bad%0Aname', 'bad%22name'])('rejects composition %s', (name) => {
    expect(() => metadata(raw.replaceAll('Final', name))).toThrow()
  })
  it('rejects parent segments in the indexed composition', () => {
    expect(templateSchema.safeParse({ ...template, compName: '../Final' }).success).toBe(false)
  })
  it('limits palette selection to an explicit template control', () => {
    const t = templateSchema.parse({ ...template, ...metadata(raw.replace('Scale', 'Milkfish Palette')) })
    expect(t.paletteSlot).toBe('essential:2:1:1')
    expect(makeShot(t, slots, 3, 'navy').brandPalette).toBe('navy')
    expect(() => makeShot(t, slots, 3, 'custom')).toThrow()
  })
  it('removes stale index entries after the final project is removed', async () => {
    const root = library(mkdtempSync(join(tmpdir(), '空库-')))
    try {
      const t = {
        ...template,
        aepPath: join(root, 'deleted.aep'),
        previewVideoPath: join(root, cacheName, template.id + '.mp4'),
      }
      writeFileSync(join(root, 'templates.json'), JSON.stringify([t]))
      expect((await ingest(root)).status).toBe('empty')
      expect(readIndex(root)).toEqual([])
    } finally {
      rmSync(root, { recursive: true, force: true })
    }
  })
  it.skipIf(process.platform !== 'win32')('retains a mapped drive when native paths expand to UNC', () => {
    const dir = mkdtempSync(join(tmpdir(), '映射-'))
    const drive = parse(dir).root
    const native = realpathSync.native
    const spy = vi.spyOn(realpathSync, 'native').mockImplementation((path) => {
      if (path === drive || String(path).startsWith(dir))
        return '\\\\server\\share\\' + String(path).slice(drive.length)
      return native(path)
    })
    try {
      mkdirSync(join(dir, cacheName))
      expect(library(dir)).toBe(dir)
      expect(confined(dir, join(dir, cacheName))).toBe(join(dir, cacheName))
    } finally {
      spy.mockRestore()
      rmSync(dir, { recursive: true, force: true })
    }
  })
  it.each([
    'D:/../x',
    'X:\\中文\\..\\x',
    'X:/%2e%2e/a',
    'C:/x:stream',
    'X:/line\nbreak',
    '//server/share',
    './local',
    'C:drive',
  ])('rejects %s', (s) => {
    expect(safePath(s)).toBe(false)
  })
  it('enforces the slot, palette and image contract', () => {
    const patches: Record<string, string>[] = [
      { 'media:4': 'D:/malware.exe' },
      { 'media:4': 'D:/../test.jpg' },
      { 'essential:2:1:1': '90' },
      { 'text:1:1': 'overflow' },
      { 'text:1:1': 'a\nb' },
      { 'essential:2:1:2': '3e9' },
    ]
    for (const patch of patches) {
      expect(() => makeShot(template, { ...slots, ...patch }, 3, 'original')).toThrow()
    }
    expect(() => makeShot(template, slots, 3, 'navy')).toThrow()
    expect(() => makeShot(template, slots, -1, 'original')).toThrow()
  })
  it.each([
    ['非保证分红', '保证分红'],
    ['不保证收益5%', '保证收益5%'],
    ['收益5%', '收益8%'],
    ['Not guaranteed', 'guaranteed'],
    ['保险金额', '保险金额'],
    ['最高5%', '5%'],
  ])('protects financial content %s', (before, after) => {
    const t = {
      ...template,
      slots: template.slots.map((s, i) => (i ? s : { ...s, defaultText: before, maxChars: 40 })),
    }
    const unchanged = { ...slots, 'text:1:1': before, 'essential:2:1:2': '10' }
    expect(() => makeShot(t, unchanged, 3, 'original')).not.toThrow()
    expect(() =>
      makeShot(
        t,
        { ...unchanged, 'text:1:1': after, 'essential:2:1:2': before === after ? '99' : '10' },
        3,
        'original',
      ),
    ).toThrow()
  })
  it('handles empty directories and unavailable AE, excluding invalid extensions', async () => {
    const dir = mkdtempSync(join(tmpdir(), '测试 库-'))
    try {
      const missing = () => {
        throw Error('No AE')
      }
      writeFileSync(join(dir, 'bad.aep.exe'), '')
      expect((await ingest(dir, true, missing)).status).toBe('empty')
      mkdirSync(join(dir, '子目录'))
      writeFileSync(join(dir, '子目录', '项目.AEP'), '')
      expect((await ingest(dir, true, missing)).status).toBe('no-ae')
      expect(() => library(dir + '/../')).toThrow()
      expect(() => library(process.cwd())).toThrow()
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
  it('blocks a preview junction outside the library', () => {
    const dir = mkdtempSync(join(tmpdir(), 'mf-links-'))
    try {
      symlinkSync(tmpdir(), join(dir, cacheName), 'junction')
      expect(() => confined(dir, join(dir, cacheName, 'x.mp4'))).toThrow()
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
  it('rejects an apparently successful but truncated video', () => {
    const dir = mkdtempSync(join(tmpdir(), '帧数-'))
    try {
      const file = join(dir, 'partial.mp4')
      execFileSync(ffmpeg, [
        '-v',
        'error',
        '-f',
        'lavfi',
        '-i',
        'color=size=16x16:rate=30',
        '-frames:v',
        '2',
        file,
      ])
      expect(() => checkFrames(file, 2)).not.toThrow()
      expect(() => checkFrames(file, 2, 3)).toThrow('Unexpected duration')
      expect(() => checkFrames(file, 90)).toThrow('Unexpected frame count')
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
})
