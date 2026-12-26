import { describe, it, expect } from 'vitest'
import {
  clamp,
  aeExpoOut,
  handClock,
  handPull,
  crispStop,
  springOnce,
  cameraPanZoom,
  cameraShake,
  collideSlam,
  cursorDrag,
  dealDelay,
  snapCut,
  tug,
} from './v6-physics'
import { primingSamples, cueSample, score, transient } from './v6-cdp-engine/audio-sync'
import { risk, trustedFact, numbers } from './v6-cdp-engine/facts'
import { synchronized, auditFrame, inspectMedia, type Box } from './v6-look-qa'
import { bootstrap, render } from './v6-cdp-engine/render-pipeline'
import { withPage } from './v6-cdp-engine/cdp-client'

describe('V6 absolute timeline', () => {
  it('bounds easing curves and uses a single overshoot', () => {
    for (const fn of [handPull, crispStop, springOnce, aeExpoOut, tug, snapCut]) {
      expect(fn(-1)).toBe(0)
      expect(fn(2)).toBe(1)
    }
    const samples = Array.from({ length: 101 }, (_, i) => springOnce(i / 100))
    expect(Math.max(...samples)).toBeGreaterThan(1.02)
    expect(Math.max(...samples)).toBeLessThan(1.06)
    expect(dealDelay(3)).toBe(225)
    expect(typeof render).toBe('function')
  })
  it('joins tug with a continuous velocity, fixes zoom anchor and avoids a dip', () => {
    const g = 0.45,
      h = 0.000001
    expect((tug(g) - tug(g - h)) / h).toBeCloseTo((tug(g + h) - tug(g)) / h, 3)
    const a = cameraPanZoom(50, [
      { x: 0, y: 0, zoom: 2, start: 0, duration: 100, anchor: { x: 100, y: 50 } },
    ])
    expect(a.zoomDip).toBe(0)
    expect(a.x + 100 * a.scale).toBeCloseTo(100)
    expect(a.y + 50 * a.scale).toBeCloseTo(50)
    expect(
      cameraPanZoom(200, [
        { x: 50, y: 0, start: 0, duration: 100 },
        { x: 0, y: 180, start: 100, duration: 100 },
      ]),
    ).toEqual({ x: 50, y: 180, scale: 1, zoomDip: 0 })
  })
  it('replays a scrubbed rope identically and decays after impact', () => {
    const at = (t: number) => cursorDrag(t, 500, { x: 0, y: 0 }, { x: 400, y: 0 })
    const middle = at(250)
    expect(at(600).x).toBe(400)
    expect(at(250)).toEqual(middle)
    expect(middle.y).toBeLessThan(0)
    expect(middle.rotation).toBeGreaterThan(0)
    expect(middle.rope.length).toBe(14)
    expect(collideSlam(-1)).toBe(0)
    expect(collideSlam(100)).toBeGreaterThan(0)
    expect(collideSlam(300)).toBeLessThan(0)
    expect(collideSlam(1100)).toBeCloseTo(0, 4)
    expect(cameraShake(0).scale).toBe(1.032)
    expect(cameraShake(120).scale).toBe(1)
  })
  it('steps a zero duration camera cut, rejects inverted zoom and disables invalid shakes', () => {
    const segment = { start: 100, duration: 0, x: 50, y: 20, zoom: 2 }
    expect(cameraPanZoom(99, [segment])).toEqual({ x: 0, y: 0, scale: 1, zoomDip: 0 })
    expect(cameraPanZoom(100, [segment])).toEqual({ x: 50, y: 20, scale: 2, zoomDip: 0 })
    expect(cameraPanZoom(150, [{ ...segment, duration: 100, zoom: -2 }]).scale).toBe(1)
    for (const d of [0, -100, NaN, Infinity])
      expect(cameraShake(0, d)).toEqual({ x: 0, y: 0, scale: 1, rotation: 0 })
    expect(collideSlam(Infinity)).toBe(0)
    expect(springOnce(0, Infinity)).toBe(0)
  })
  it.each([NaN, Infinity, -Infinity, 1e20, Number.MAX_VALUE])(
    'bounds rope work and returns finite transforms for %s',
    (n) => {
      for (const fn of [clamp, handPull, crispStop, snapCut, springOnce, tug, aeExpoOut, collideSlam])
        expect(Number.isFinite(fn(n))).toBe(true)
      for (const obj of [
        handClock(0, n),
        handClock(n, n, n),
        cameraShake(n),
        cameraPanZoom(n, [{ x: n, y: 20, start: 0, duration: 500, anchor: { x: 0, y: n } }]),
      ])
        expect(Object.values(obj).every(Number.isFinite)).toBe(true)
      for (const [ms, d] of [
        [n, n],
        [100, n],
        [n, 500],
      ] as const) {
        const { rope, ...head } = cursorDrag(ms, d, { x: n, y: 0 }, { x: 400, y: 0 })
        expect([...Object.values(head), ...rope.flatMap((p) => [p.x, p.y])].every(Number.isFinite)).toBe(
          true,
        )
      }
    },
  )
  it('validates priming overrides before they reach FFmpeg', () => {
    expect(primingSamples(undefined, 2048)).toBe(2048)
    expect(primingSamples('0', 2048)).toBe(0)
    for (const value of ['abc', '', ' ', '-1', '1.5', 'NaN', 'Infinity', '48001', '1e2'])
      expect(() => primingSamples(value, 0)).toThrow(RangeError)
    for (const value of [NaN, Infinity, -1, 1.5])
      expect(() => cueSample(1000, 0, value)).toThrow(RangeError)
    expect(() => cueSample(NaN)).toThrow()
  })
  it('schedules peaks in samples, subtracting priming once', () => {
    const clock = handClock(11520, 485, 430)
    expect(clock.peakMs).toBe(11692)
    expect(score.some(([ms]) => ms === clock.peakMs)).toBe(true)
    expect(cueSample(1000)).toBe(48000 - 2048)
    expect(cueSample(1000, 97, 0)).toBe(47903)
    expect(cueSample(1)).toBe(0)
    const wav = Buffer.alloc(600)
    wav.write('data', 36)
    wav.writeUInt32LE(48000, 24)
    wav.writeUInt16LE(2, 22)
    wav.writeUInt16LE(16, 34)
    wav.writeInt16LE(-32100, 44 + 4 * 87 + 2)
    expect(transient(wav)).toBe(87)
  })
})

describe('financial fidelity', () => {
  it.each([
    '0%保证',
    '0％保證',
    '零保证',
    '〇保證',
    '０．０％保證',
    '产品，0%保证',
    '无保底',
    '不提供上述演示表第1年至第30年所有预期收益数字的任何保证',
    '非保证',
    '无保证',
    '不提供任何保证',
    '不提供任何保證',
    '無任何保證',
    '非保證',
    '未承諾兌現',
    '沒 有 保 證',
    '望而卻步',
    '斷單',
  ])('protects %s', (s) => {
    expect(risk(s)).toBe(true)
    expect(trustedFact('5%', s + '5%').celebrate).toBe(false)
  })
  it('rejects dropping a negation even when the rest is a verbatim substring', () => {
    for (const prefix of ['不', '无', '非', '没 有', '不提供任何', '0%', '並無']) {
      expect(() => trustedFact('保证领取5%', '本产品' + prefix + '保证领取5%')).toThrow()
      expect(() => trustedFact('領取5%', '本產品' + prefix + '保證領取5%')).toThrow()
    }
    expect(trustedFact('轻松', '却能非常轻松地实现').celebrate).toBe(true)
    expect(risk('10%保证')).toBe(false)
  })
  it.each(['３－５％', '３﹣５％', '３−５％', '３ ～ ５％'])(
    'keeps the interval %s indivisible',
    (range) => {
      expect(numbers(range)).toEqual([range])
      expect(() => trustedFact('５％', range + '和５％')).toThrow()
      expect(() => trustedFact('３', range)).toThrow()
      expect(() => trustedFact(range.slice(1), range)).toThrow()
    },
  )
  it('keeps exact ranges, signs and full-width digits', () => {
    const line = '－３．５％～＋５％，−2.5%至4% 和 225'
    expect(numbers(line)).toEqual(['－３．５％～＋５％', '−2.5%至4%', '225'])
    for (const n of ['5%', '2.5%', '4%', '５％', '25', '555']) expect(() => trustedFact(n, line)).toThrow()
    expect(trustedFact('225', line).celebrate).toBe(true)
  })
})

describe('look failure injection', () => {
  const label: Box = { role: 'label', x: 200, y: 1040, w: 200, h: 64, text: '方案', size: 36 }
  const footer = { ...label, role: 'footer', y: 1500, size: 20, h: 30 }
  it('rejects dropped captions and words missing from a negated or qualified claim', () => {
    const cue = { ...label, role: 'caption', size: 56, text: '每年可以领取总保费的5%。' }
    expect(auditFrame(552, [cue, footer], true).blocking).toEqual([])
    for (const boxes of [[footer], [footer, { ...cue, text: '每年保证领取总保费的5%。' }]]) {
      expect(auditFrame(552, boxes, true).blocking[0]?.code).toBe('caption-mismatch')
    }
  })
  it('flags missing disclosures, collisions, unsafe bounds and early figures', () => {
    expect(auditFrame(7, [label, footer]).blocking).toEqual([])
    const errors = auditFrame(
      7,
      [
        label,
        { ...label, x: 320 },
        { ...label, x: 930, size: 30, text: '555' },
        { ...label, y: 580, role: 'panel' },
        { ...footer, hidden: true },
      ],
      true,
    )
    expect(errors.blocking.map((x) => x.code)).toEqual(
      expect.arrayContaining([
        'missing-footer',
        'occluded',
        'safe-area',
        'font',
        'overlap',
        'viewport',
        'face',
        'unverified-number',
      ]),
    )
    expect(auditFrame(7, [footer, { ...label, role: 'caption', size: 55 }]).blocking[0]?.code).toBe('font')
  })
  it('distinguishes a moving camera layer from persistent text', () => {
    const moving = { ...label, transition: true, x: -300 }
    expect(auditFrame(5, [moving, footer]).advisory[0]?.code).toBe('viewport')
    expect(auditFrame(5, [{ ...moving, role: 'caption' }, footer]).blocking[0]?.code).toBe('viewport')
  })
  it('blocks thin foreground decorations and moving text in either order', () => {
    for (const target of [label, footer, { ...label, role: 'caption', size: 56 }]) {
      for (const layer of [
        { ...label, transition: true },
        { ...label, role: 'panel', transition: true, text: '', size: 0 },
        { ...label, role: 'fx', fx: 'ring', text: '', size: 0 },
      ]) {
        const ink = { ...layer, x: 150, y: target.y + target.h - 1, w: 600, h: 2 }
        for (const pair of [
          [ink, target],
          [target, ink],
        ])
          expect(auditFrame(552, pair).blocking.map((i) => i.code)).toContain('overlap')
      }
    }
    const tag = { ...label, role: 'fx', fx: 'tag', text: '' }
    expect(auditFrame(352, [tag, { ...label, owner: 'tag' }, footer]).blocking).toEqual([])
    expect(auditFrame(552, [{ ...tag, fx: 'pulse', underlay: true }, label, footer]).blocking).toEqual([])
  })
  it('fails closed for absent timing fields, unusable rates and empty frames', () => {
    const stream = { duration: '20.000000', start_time: '0.000000' }
    expect(synchronized(stream, stream, 30)).toBe(true)
    for (const bad of [
      undefined,
      {},
      { duration: 20 },
      { start_time: 0 },
      { ...stream, duration: 'N/A' },
      { ...stream, start_time: null },
      { ...stream, start_time: ' ' },
      { ...stream, start_time: 0.04 },
    ]) {
      expect(synchronized(bad, stream, 30)).toBe(false)
      expect(synchronized(stream, bad, 30)).toBe(false)
    }
    expect(synchronized(stream, stream, 0)).toBe(false)
    expect(inspectMedia(Buffer.alloc(0), Buffer.alloc(0), 30, []).blocking).toHaveLength(1)
  })
  it('detects silent, frozen and black footage as well as uncued cuts', () => {
    const gray = Buffer.alloc(30)
    gray[29] = 240
    const result = inspectMedia(gray, Buffer.alloc(96000), 30, [], 1)
    expect(result.blocking.map((i) => i.code)).toEqual(expect.arrayContaining(['silence', 'black']))
    expect(result.advisory.map((i) => i.code)).toEqual(['frozen', 'uncued-cut'])
  })
})

it.runIf(process.env.MILKFISH_TEST_CDP === '1')(
  'replays identical alpha PNGs after seeking through another scene',
  async () => {
    await withPage(async (page) => {
      await page.evaluate(bootstrap())
      const at = (t: number) =>
        page.evaluate(
          `window.__MILKFISH_V6_RENDER_AT__(${t},{overlayOnly:true,sourceFrame:'data:image/svg+xml,%3Csvg%20xmlns=%22http://www.w3.org/2000/svg%22%20width=%22540%22%20height=%22960%22/%3E'})`,
        )
      const first = await at(5470)
      const a = await page.png()
      // IHDR colour type 6 encodes 8-bit RGBA.
      expect(a[25]).toBe(6)
      await at(12400)
      expect(await at(5470)).toEqual(first)
      expect((await page.png()).equals(a)).toBe(true)
    })
  },
  30000,
)

it('rejects a failed browser launch and removes signal handlers', async () => {
  const exe = process.env.MILKFISH_CHROMIUM
  const listeners = () => ['SIGINT', 'SIGTERM'].map((s) => process.listenerCount(s))
  const before = listeners()
  try {
    process.env.MILKFISH_CHROMIUM = process.cwd()
    await expect(withPage(async () => true)).rejects.toThrow()
    expect(listeners()).toEqual(before)
  } finally {
    if (exe === undefined) delete process.env.MILKFISH_CHROMIUM
    else process.env.MILKFISH_CHROMIUM = exe
  }
}, 10000)

it.runIf(process.env.MILKFISH_TEST_CDP === '1')(
  'keeps source URLs out of markup and audits every frame in Chromium',
  async () => {
    await withPage(async (page) => {
      await page.evaluate(bootstrap())
      const url =
        'data:image/svg+xml,%3Csvg%20xmlns=%22http://www.w3.org/2000/svg%22%20width=%22540%22%20height=%22960%22/%3E#"><i id="unexpected"></i>'
      await page.evaluate('window.sourceFrame=' + JSON.stringify(url))
      await page.evaluate('window.renderAt(0)')
      expect(await page.evaluate('document.querySelectorAll("img.full").length')).toBe(1)
      expect(await page.evaluate('document.querySelector("#unexpected")===null')).toBe(true)
      const css = (selector: string, property: string) =>
        page.evaluate<string>(
          `getComputedStyle(document.querySelector(${JSON.stringify(selector)})).getPropertyValue(${JSON.stringify(property)})`,
        )
      const errors = []
      for (let f = 0; f < 600; f++) {
        const boxes = await page.evaluate<Box[]>(
          'window.renderAt(' + (f * 1000) / 30 + ',{overlayOnly:true})',
        )
        errors.push(...auditFrame(f, boxes, true).blocking)
        const fx = boxes.map((b) => b.fx)
        const labels = boxes.map((b) => b.text)
        if (f === 65) {
          expect(await css('.metal', 'font-family')).toMatch(/^"?Bahnschrift/)
          expect(await css('.metal', 'font-variant-numeric')).toBe('tabular-nums')
          expect(await css('.caption', 'font-family')).toMatch(/^"?HarmonyOS Sans SC/)
        }
        if ([65, 165, 372, 552].includes(f)) {
          for (const role of ['caption', 'footer'])
            expect(await css(`[data-look="${role}"]`, 'background-color')).toBe('rgba(0, 0, 0, 0)')
        }
        if (f === 165 || f === 235) {
          const marker = '.excerpt svg path'
          expect(await css(marker, 'stroke-linecap')).toBe('round')
          expect(await page.evaluate(`document.querySelector('${marker}').getAttribute('d')`)).toMatch(
            /^M[\d ]+Q[\d ]+$/,
          )
        }
        if (f === 165) {
          expect(await css('.lens [data-optic]', 'transform')).toBe('matrix(1.3, 0, 0, 1.3, 0, 0)')
        }
        if (f === 272) {
          expect(fx).not.toContain('cursor')
          expect(labels).toEqual(expect.arrayContaining(['交费', '提领', '保障', '条款']))
        }
        if (f === 352) expect(fx).toEqual(expect.arrayContaining(['tag', 'cursor', 'rope']))
        if (f === 372) {
          expect(await css('.paper', 'background-color')).toBe('rgb(247, 246, 242)')
          expect(await css('.editorial-card', 'background-color')).toBe('rgb(255, 255, 255)')
          expect(await page.evaluate('document.querySelectorAll(".editorial-card clipPath").length')).toBe(2)
          expect(await css('.hot div:last-child', 'color')).toBe('rgb(232, 207, 160)')
          expect(fx).not.toContain('tag')
          expect(labels).toEqual(expect.arrayContaining(['225 · 两年交', '555 · 五年交']))
        }
        if (f === 552) {
          expect(await css('.glass.active', 'border-top-width')).toBe('1px')
          expect(await css('.stamp', 'color')).toBe('rgb(245, 230, 196)')
          expect(fx).toContain('stamp')
          expect(boxes.find((b) => b.fx === 'pulse')?.underlay).toBe(true)
        }
        const stamp = boxes.find((b) => b.fx === 'stamp')
        if (stamp) {
          const title = boxes.find((b) => b.text === '星河尊享2')!
          expect(stamp.x - title.x - title.w, `stamp clearance at frame ${f}`).toBeGreaterThanOrEqual(12)
        }
        for (const b of boxes.filter((b) => b.role === 'caption' || b.role === 'footer'))
          expect(Math.abs(b.x + b.w / 2 - 540)).toBeLessThan(10)
      }
      expect(errors).toEqual([])
    })
  },
  90000,
)

it.runIf(process.env.MILKFISH_TEST_CDP === '1')(
  'keeps backlit hair below clipping and bright skin opaque',
  async () => {
    await withPage(async (page) => {
      await page.evaluate(bootstrap())
      // A white sky, dark hair, high exposure forehead and pale shirt.
      const samples = await page.evaluate<number[]>(`(async()=>{
      const c=document.createElement("canvas")
      c.width=540
      c.height=960
      const ctx=c.getContext("2d")
      for(const [color,x,y,w,h] of [
        ["#fff",0,0,540,960],
        ["#203040",145,152,240,300],
        ["#d9c9b9",180,220,150,66],
        ["#b78f73",145,290,240,225],
        ["#ccddee",0,515,540,445]
      ]){
        ctx.fillStyle=color
        ctx.fillRect(x,y,w,h)
      }
      await window.renderAt(0,{sourceFrame:c.toDataURL()})
      const pixels=document.querySelector("#actor canvas").getContext("2d")
      const get=(x,y)=>pixels.getImageData(x,y,1,1).data
      return [get(250,153)[0],get(250,153)[3],get(240,254)[0],get(240,254)[3],get(280,695)[3]]
    })()`)
      expect(samples[0]).toBeLessThan(50)
      expect(samples[1]).toBeGreaterThan(100)
      expect(samples.slice(2)).toEqual([217, 255, 255])
    })
  },
  30000,
)
