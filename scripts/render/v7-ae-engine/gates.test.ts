import { describe, expect, it } from 'vitest'
import { checkMotion, source } from './gates'
import { checkContacts, contacts, foley } from './foley'
import { beats } from './beats'

// Actual AE 18.4.1 receipt, so these regression checks can run on hosts without Adobe.
const receipt = `AE 18.4.1x4 build_ms=2501
camera|ADBE Position|38,25,260|2850|54|62|12|0|0
title|ADBE Position|0,-433,0|540|90|14|3|80|0
exit|ADBE Opacity|-100|560|36|56|2|3460|0
marker|ADBE Vector Trim End|100|460|67|42|2|4343|0
lens|ADBE Position|-51,-61,0|760|78|26|2|4273|0
document|ADBE Rotate X|-81|570|78|26|3|3890|0
insert|ADBE Rotate Y|69|430|78|26|2|6180|0
page|ADBE Position|-1090,0,0|460|78|26|4|8480|0
row|ADBE Position|11,0,0|340|78|26|2|9333|0
cursor|ADBE Position|-533,-244,0|503|78|26|5|8830|0
press|ADBE Scale|-24,-24,0|70|78|26|8|9263|0
left|ADBE Position|165,0,0|500|78|26|5|15050|0
right|ADBE Position|-580,0,0|367|78|26|4|15400|0
badge|ADBE Scale|86,86,0|160|90|14|2|15767|0
stamp|ADBE Position|0,0,913|300|12|66|2|18033|-12
chapter0|ADBE Scale|27,0,0|320|90|14|5|0|0
chapter1|ADBE Scale|27,0,0|320|90|14|5|3900|0
chapter2|ADBE Scale|27,0,0|320|90|14|5|8700|0
chapter3|ADBE Scale|27,0,0|320|90|14|5|15000|0`

describe('Editorial motion gates', () => {
  it('reads five used profiles and distinct entrance signatures', () => {
    expect(checkMotion(source, receipt)).toEqual({ profiles: 5, core: 10, most: 1, tilt: -12 })
  })
  it('rejects duplicate profiles and runtime fallback even when named curves exist', () => {
    expect(() => checkMotion(source.replace('[90, 14]', '[78, 26]'), receipt)).toThrow(
      /Duplicate easing/,
    )
    expect(() => checkMotion(source, receipt.replaceAll('|90|14|', '|68|68|'))).toThrow(
      /AE did not use curve/,
    )
    expect(() => checkMotion(source + 'new KeyframeEase(0, 68)', receipt)).toThrow(/Fixed ease/)
  })
  it('groups by actual motion even when entry functions have different names', () => {
    const repeat = (input: string, role: string) =>
      input.replace(
        new RegExp(role + '[|][^|]+[|][^|]+[|][0-9]+[|]'),
        role + '|ADBE Position|0,-115,-220|530|',
      )
    const half = ['title', 'left', 'document', 'insert', 'page'].reduce(repeat, receipt)
    expect(checkMotion(source, half).most).toBe(5)
    expect(() => checkMotion(source, repeat(half, 'row'))).toThrow(/Repeated entrance/)
  })
  it('blocks decorative glow and sweep even without the floating orbs', () => {
    for (const effect of [
      'ADBE Glo2',
      'ADBE Lens Flare',
      'CC Light Sweep',
      'Bokeh',
      'ADBE Glo2 ADBE Glo2 CC Light Sweep Bokeh',
    ])
      expect(() => checkMotion(source + effect, receipt)).toThrow(/light effects/)
  })
  it('rejects missing props, linear chapters, unrotated stamps and delayed contact', () => {
    for (const changed of [
      receipt.replace('cursor|', 'removed|'),
      receipt.replace('chapter2|', 'removed|'),
      receipt.replace('|5|3900|', '|2|3900|'),
      receipt.replace('|18033|-12', '|18033|0'),
      receipt.replace('|18033|', '|18133|'),
    ])
      expect(() => checkMotion(source, changed)).toThrow()
  })
})
describe('Foley gate', () => {
  const stem = foley(),
    voice = new Float32Array(stem.length).fill(0.05)
  const mix = stem.map((s, i) => s + voice[i]!)
  it('checks all contacts and rejects a gain-only voice track', () => {
    expect(checkContacts(voice, mix)).toHaveLength(contacts.length)
    expect(() =>
      checkContacts(
        voice,
        voice.map((x) => x * 1.2),
      ),
    ).toThrow(/Foley reveal/)
  })
  it('rejects loss or misalignment of just the stamp', () => {
    const t = Math.round(beats.stamp * 48000)
    for (const delta of [0, 1600]) {
      const broken = mix.slice()
      if (delta) broken.copyWithin(t - 2400, t - 2400 - delta, t + 3360 - delta)
      else broken.fill(0.05, t - 2400, t + 3360)
      expect(() => checkContacts(voice, broken, stem)).toThrow(/Foley stamp/)
    }
  })
})
