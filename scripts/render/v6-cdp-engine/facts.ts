export const captions: [number, number, string, string?][] = [
  [290, 1680, '那市场上现在很多产品'],
  [1680, 2800, '对于225提领啊，', '225提领'],
  [2800, 4080, '都是望而却步，', '望而却步'],
  [4410, 6050, '那提领到一半它就断单了。', '断单'],
  [6340, 7540, '但是星河尊享2啊，', '星河尊享2'],
  [7540, 9030, '却能非常轻松地实现。', '轻松'],
  [9320, 11560, '那两年交可以实现225提领，', '225提领'],
  [11750, 13530, '而五年交可以实现555提领。', '555提领'],
  [14240, 15300, '像我说的225提领，', '225提领'],
  [15300, 16100, '就是两年交，', '两年交'],
  [16100, 17580, '从第二年开始，', '第二年'],
  [17770, 19760, '每年可以领取总保费的5%。', '5%'],
]
export const displayCaption = (s: string) => s.replace(/[，。]$/u, '')
const normalized = (s: string) => s.normalize('NFKC').replace(/\s/g, '')
const negative = /[无無不没沒未否勿难難並并絕绝零〇]|非(?!常)|(?<!\d)(?<!\d[.,])0+(?:[.,]0+)?%?(?!\d|[.,]\d)/u
const promise = /保[证證障本底]|承[诺諾]|[兌兑][现現]|[确確]定|[刚剛]性|[稳穩][赚賺]/
// Use the same negations as risk(), including full-width and decimal zero.
// Keep the entire prefix for numeric lookbehind and guard cuts inside 保|證.
const nearbyDenial = new RegExp('(?:' + negative.source + ').{0,12}$', 'u')
export function splitsDenial(prefix: string, suffix: string) {
  const left = normalized(prefix)
  return nearbyDenial.test(left) && promise.test(left.slice(-1) + normalized(suffix).slice(0, 16))
}
export const risk = (s: string) =>
  normalized(s)
    .split(/[。！？!?；;]/)
    .some(
      (line) =>
        /望而[却卻]步|[斷断][單单]|[风風][险險]/.test(line) || (negative.test(line) && promise.test(line)),
    )
// Preserve original spelling and offsets. A matching number elsewhere in
// the transcript cannot legitimize a clipped sign or range at this offset.
const token =
  /[+＋﹣－−-]?[0-9０-９]+(?:[.,．，][0-9０-９]+)*[%％]?(?:\s*[-﹣－−–—~～至到]\s*[+＋﹣－−-]?[0-9０-９]+(?:[.,．，][0-9０-９]+)*[%％]?)?/gu
export function numbers(text: string): string[] {
  return text.match(token) ?? []
}
export function trustedFact(text: string, source: string) {
  const start = source.indexOf(text),
    end = start + text.length
  if (!text.trim() || start < 0) throw Error('Unverified fact: ' + text)
  for (const m of source.matchAll(token)) {
    const inside = (i: number) => m.index! < i && i < m.index! + m[0].length
    if (inside(start) || inside(end)) throw Error('Partial financial token: ' + text)
  }
  const prefix = normalized(source.slice(0, start))
    .split(/[。！？!?；;]/)
    .at(-1)!
  const unsafe = risk(source)
  // Isolated numeric callouts may be neutral. Claims may never drop
  // qualifiers, even if the retained substring is itself a risk term.
  if (numbers(text)[0] !== text && (negative.test(prefix) || (unsafe && promise.test(text) && !risk(text))))
    throw Error('Negation stripped: ' + text)
  return { text, celebrate: !unsafe }
}
