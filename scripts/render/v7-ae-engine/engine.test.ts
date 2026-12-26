import { afterEach, describe, expect, it } from 'vitest'
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { runInNewContext } from 'node:vm'
import { bindings, disclaimer, findPair, masterFacts, receipt, script } from './engine'
import { projectFile } from './inputs'
import { trustedFact } from '../v6-cdp-engine/facts'

const dirs: string[] = []
function temp() {
  const dir = mkdtempSync(join(tmpdir(), 'milkfish-ae-'))
  dirs.push(dir)
  return dir
}
afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true })
})

describe('AE installation and isolated host', () => {
  it('requires both executables from the same installation', () => {
    const a = temp(),
      b = temp()
    writeFileSync(join(a, 'AfterFX.exe'), '')
    writeFileSync(join(b, 'aerender.exe'), '')
    expect(() => findPair([a, b])).toThrow(/AE_SUPPORT/)
    writeFileSync(join(b, 'AfterFX.exe'), '')
    expect(findPair([a, b])).toEqual({ after: join(b, 'AfterFX.exe'), render: join(b, 'aerender.exe') })
  })
  it('reads chunked URI data in offset order and rejects gaps and AE errors', () => {
    expect(receipt(Buffer.from('MFSTART4_%E7%94%B2MFEND\0MFSTART0_A%20MFEND'))).toBe('A 甲')
    for (const raw of ['', 'MFSTART1_xMFEND', 'MFSTART0_ERROR%20missingMFEND'])
      expect(() => receipt(Buffer.from(raw))).toThrow()
  })
  it('cannot execute a path as JSX and leaves an active project untouched', () => {
    const host = script('template', { template: '");throw Error(1);//\u2028$&' })
    expect(host).not.toContain('\u2028')
    expect(() => runInNewContext(host, { app: { project: { numItems: 1 } } })).not.toThrow()
  })
})

describe('director contract', () => {
  it('maps HarmonyOS family and weights to AE PostScript names without bypassing fact checks', () => {
    const title = (font: string, text = '星河尊享2') =>
      bindings({ 'text:1:1': { kind: 'text', cue: 4, text, font } })['text:1:1']
    expect(title('HarmonyOS Sans SC')).toMatchObject({ font: 'HarmonyOS_Sans_SC_Regular' })
    expect(title('HarmonyOS Sans SC Black')).toMatchObject({ font: 'HarmonyOS_Sans_SC_Black' })
    expect(title('Other-Bold')).toMatchObject({ font: 'Other-Bold' })
    for (const bad of [' ', 'A|B', 'A\nB', 'A"', "A'", 'A\\B', 'A\x7f', 'A\u2028', '\tA'])
      expect(() => title(bad)).toThrow()
    expect(() => title('HarmonyOS Sans SC', '星河尊享9')).toThrow()
  })
  it('keeps financial units intact, with approved source cues and fixed disclosure', () => {
    expect(masterFacts()).toMatchObject({
      rate: '5%',
      hook: '225',
      stamp: '225提领',
      market: '望而却步',
      broken: '断单',
    })
    const valid = {
      'text:1:2': { kind: 'risk', text: disclaimer },
      'essential:3:1:2.1': { kind: 'text', cue: 11, text: '5%' },
    }
    expect(bindings(valid)).toEqual(valid)
    expect(() => trustedFact('保证分红', '非保证分红')).toThrow(/Negation/)
  })
  it.each([
    [1, '555'],
    [1, '22'],
    [11, '5'],
    [11, '保证分红'],
    [99, '5%'],
  ])('rejects cue %i with %s', (cue, text) => {
    expect(() => bindings({ 'text:1:2': { kind: 'text', text, cue } })).toThrow()
  })
  it('rejects malformed paths, unapproved disclosures, missing assets and wrong slot kinds', () => {
    for (const data of [
      { 'essential:1:1:..': { kind: 'text', text: '225', cue: 1 } },
      { 'text:1:1': { kind: 'risk', text: '保证分红' } },
      { 'media:3': { kind: 'footage', file: join(temp(), 'absent.mp4') } },
      { 'media:1': { kind: 'text', text: '225', cue: 1 } },
    ])
      expect(() => bindings(data)).toThrow()
    const file = join(temp(), 'person.mp4')
    writeFileSync(file, '')
    expect(bindings({ 'media:2': { kind: 'footage', file } })['media:2']).toEqual({
      kind: 'footage',
      file,
    })
  })
  it('requires an existing regular AEP or AEPX file even for inspect', () => {
    const dir = temp()
    for (const ext of ['.aep', '.AEPX']) {
      const folder = join(dir, 'folder' + ext)
      mkdirSync(folder)
      expect(() => projectFile(folder)).toThrow(/existing AEP file/)
      const project = join(dir, '工程 01' + ext)
      expect(() => projectFile(project)).toThrow(/existing AEP file/)
      writeFileSync(project, '')
      expect(projectFile(project)).toBe(realpathSync.native(project))
    }
    expect(() => projectFile('package.json')).toThrow(/Invalid AEP/)
  })
  it.each(['media:1', 'essential:1:2:3.4'])('checks the original path before resolving %s', (key) => {
    const dir = temp()
    const bind = (file: string) => bindings({ [key]: { kind: 'footage', file } })[key]
    const folder = join(dir, 'nested')
    mkdirSync(folder)
    const clip = join(dir, '口播..剪辑.MP4')
    writeFileSync(clip, '')
    expect(bind(clip)).toEqual({ kind: 'footage', file: realpathSync.native(clip) })
    for (const file of [
      './package.json',
      'scripts/render/v7-ae-engine/../../../package.json',
      folder + '/../口播..剪辑.MP4',
      folder + '\\..\\口播..剪辑.MP4',
      folder + '/..\\口播..剪辑.MP4',
      folder + '/%2e%2e/口播..剪辑.MP4',
      'C:..\\clip.mp4',
      'secret.txt:clip.mp4',
    ])
      expect(() => bind(file)).toThrow(/Invalid media path/)
    for (const name of ['.env', 'job.jsx', 'job.aep', 'clip.mp4.exe', 'clip.mp4.json']) {
      const file = join(dir, name)
      writeFileSync(file, '')
      expect(() => bind(file)).toThrow(/Invalid media path/)
    }
    mkdirSync(join(dir, 'folder.mov'))
    expect(() => bind(join(dir, 'folder.mov'))).toThrow(/existing media file/)
  })
})

describe('ExtendScript output', () => {
  it('creates a 600-frame composition with native effects and scriptable typography', () => {
    const source = script('master', {})
    for (const marker of [
      '1080, 1920',
      '1, 20, 30',
      'motionBlur = true',
      'threeDLayer = true',
      'addCamera',
      'ADBE Camera Depth of Field',
      'ADBE Vector Trim End',
      'ADBE Noise',
      'TrackMatteType.ALPHA',
      'Click ripple',
      'KeyframeEase',
      'Math.exp',
      'job.captions',
      'project.save',
      disclaimer,
    ])
      expect(source).toContain(marker)
    expect(source).not.toMatch(/saveToDisk|savePrefAs|\/\* (JOB|PROGRAM) \*\//)
  })
  it('binds static text in a copy and refuses animated or unknown slots', () => {
    class CompItem {
      name = 'Scene'
      id = 12
      numLayers = 1
      motionGraphicsTemplateControllerCount = 0
      layer() {
        return new TextLayer()
      }
    }
    const doc = {
      propertyValueType: 1,
      numKeys: 0,
      value: { text: 'original', font: 'Lato', fontLocation: 'installed.ttf' },
      setValue(v: { text: string; font: string; fontLocation: string }) {
        this.value = v
      },
    }
    class TextLayer {
      name = 'Title'
      property(name: string) {
        return name === 'ADBE Text Properties' ? { property: () => doc } : null
      }
    }
    function bind(key: string, font?: string) {
      const saved: string[] = [],
        logs: { comment: string }[] = []
      class File {
        constructor(public path: string) {}
        get exists() {
          return this.path === 'installed.ttf'
        }
      }
      const project = {
        numItems: 0,
        item: () => new CompItem(),
        items: {
          addFolder: () => {
            const f = { comment: '' }
            logs.push(f)
            return f
          },
        },
        save: (file: File) => saved.push(file.path),
        close() {},
      }
      const app = {
        project,
        open: () => Object.assign(project, { numItems: 1 }),
        beginSuppressDialogs() {},
        endSuppressDialogs() {},
      }
      const slots = bindings({ [key]: { kind: 'text', cue: 2, text: '望而却步', font } })
      runInNewContext(script('template', { template: 'input', output: 'copy', receipt: 'result', slots }), {
        app,
        File,
        CompItem,
        TextLayer,
        FootageItem: class {},
        PropertyValueType: { TEXT_DOCUMENT: 1 },
        CloseOptions: {},
      })
      receipt(Buffer.from(logs.map((f) => f.comment).join('')))
      return saved
    }
    expect(bind('text:12:1')).toEqual(['copy', 'result'])
    expect(doc.value.text).toBe('望而却步')
    expect(doc.value.font).toBe('Lato')
    expect(bind('text:12:1', 'HarmonyOS Sans SC Bold')).toEqual(['copy', 'result'])
    expect(doc.value.font).toBe('HarmonyOS_Sans_SC_Bold')
    doc.value.fontLocation = 'missing.ttf'
    expect(() => bind('text:12:1', 'Unknown-Font')).toThrow(/Font unavailable/)
    expect(() => bind('text:12:2')).toThrow(/Unknown slot/)
    doc.numKeys = 1
    expect(() => bind('text:12:1')).toThrow(/animated slot/)
  })
})
