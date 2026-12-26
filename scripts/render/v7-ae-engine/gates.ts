import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { beats } from './beats'

export const source = readFileSync(new URL('master.jsx', import.meta.url), 'utf8')
export const digest = (data: Buffer | string) => createHash('sha256').update(data).digest('hex')

// Parse AE's property readbacks, not just the intended names in the JSX.
export function checkMotion(jsx: string, receipt: string) {
  assert.doesNotMatch(
    jsx,
    /ADBE Glo2|ADBE Glow|ADBE Lens Flare|CC Light Sweep|bokeh|floating orb/i,
    'Decorative light effects',
  )
  assert.doesNotMatch(jsx, /new\s+KeyframeEase\(\s*0\s*,\s*68\s*\)/, 'Fixed ease')
  const profiles = new Set<string>()
  for (const name of ['snappyPop', 'heavySettle', 'cameraDrift', 'elasticDraw', 'softExit']) {
    const pair = new RegExp(name + '\\s*=\\s*\\[([0-9, ]+)\\]').exec(jsx)
    assert.ok(pair && jsx.split(name).length >= 3, 'Unused curve ' + name)
    profiles.add(pair[1]!.replace(/ /g, ''))
  }
  assert.ok(profiles.size >= 5, 'Duplicate easing profiles')
  const [header, ...rows] = receipt.trim().split(/\r?\n/)
  assert.match(header!, /^AE [\d.x]+ build_ms=\d+$/)
  const entries = new Map(
    rows.map((line) => {
      const [name, prop, delta, ms, incoming, outgoing, keys, start, tilt] = line.split('|')
      assert.ok(
        name &&
          prop &&
          delta &&
          Number(ms) > 0 &&
          Number(keys) >= 2 &&
          Number(start) >= 0 &&
          Number.isFinite(Number(tilt)),
        'Malformed AE readback',
      )
      return [
        name,
        {
          prop,
          delta,
          ms: Number(ms),
          ease: [incoming, outgoing].join(','),
          keys: Number(keys),
          start: Number(start),
          tilt: Number(tilt),
        },
      ] as const
    }),
  )
  const read = (name: string) => {
    const record = entries.get(name)
    assert.ok(record, 'Missing ' + name)
    return record
  }
  const actual = new Set(
    ['camera', 'title', 'exit', 'marker', 'document'].map((name) => read(name).ease),
  )
  for (const profile of profiles) assert.ok(actual.has(profile), 'AE did not use curve ' + profile)
  assert.ok(read('exit').ms >= 450 && read('exit').ms <= 650, 'Abrupt exit')
  const core = ['title', 'document', 'lens', 'insert', 'page', 'row', 'left', 'right', 'badge', 'stamp']
  const counts = new Map<string, number>()
  for (const name of core) {
    const { prop, delta, ms } = read(name)
    const signature = [prop, delta, ms].join('|')
    counts.set(signature, (counts.get(signature) ?? 0) + 1)
  }
  const most = Math.max(...counts.values())
  assert.ok(most * 2 <= core.length, 'Repeated entrance on majority of core layers')
  for (const [i, t] of [0, 3900, 8700, 15000].entries()) {
    const chapter = read('chapter' + i)
    assert.ok(
      chapter.start === t &&
        chapter.keys >= 5 &&
        chapter.prop === 'ADBE Scale' &&
        chapter.delta === '27,0,0',
      'Chapter ' + i,
    )
  }
  const cursor = read('cursor'),
    press = read('press'),
    stamp = read('stamp')
  assert.ok(
    cursor.keys >= 5 &&
      cursor.prop === 'ADBE Position' &&
      press.keys >= 8 &&
      press.prop === 'ADBE Scale',
    'Cursor',
  )
  assert.ok(Math.abs(stamp.tilt) >= 5 && Number(stamp.delta.split(',')[2]) > 0, 'Tilted stamp')
  assert.equal(read('right').start - read('left').start, 350)
  assert.equal(read('lens').start + read('lens').ms, Math.round(beats.focus * 1000))
  assert.equal(read('marker').start + 190, Math.round(beats.pen * 1000))
  assert.equal(press.start + press.ms, Math.round(beats.first * 1000))
  assert.equal(cursor.start + cursor.ms, read('row').start)
  assert.equal(read('badge').start, Math.round(beats.vs * 1000))
  assert.equal(read('right').start + read('right').ms, read('badge').start)
  assert.equal(stamp.start + stamp.ms, Math.round(beats.stamp * 1000))
  for (const token of [
    'TrackMatteType.ALPHA',
    'Click ripple',
    'facts.stamp',
    'ADBE Vector Trim End',
    'beat.stamp + 0.1',
  ])
    assert.ok(jsx.includes(token), 'Missing ' + token)
  return { profiles: actual.size, core: core.length, most, tilt: stamp.tilt }
}
