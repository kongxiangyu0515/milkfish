import { handPull, crispStop, springOnce, clamp, collideSlam } from '../v6-physics'
import { geometry, themes } from './scene'
import { portrait } from './portrait'
import type { atFrame, Scene } from './full-plan'

const esc = (s: string) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
const rect = (x: number, y: number, w: number, h: number) =>
  `left:${x}px;top:${y}px;width:${w}px;height:${h}px;`
const label = (x: number, y: number, size: number, s: string, css = '') =>
  `<div data-look="label" style="left:${x}px;top:${y}px;font-size:${size}px;${css}">${esc(s)}</div>`
const fit = (s: string, width: number, max: number) => Math.min(max, Math.floor(width / Array.from(s).length))
const numeric = 'font-family:var(--font-num),var(--font-sans);font-weight:700;'
function hook(s: Scene, u: number) {
  const size = fit(s.headline, 820, 254)
  return label(
    540,
    268,
    size,
    s.headline,
    numeric +
      `transform:translateX(-50%) scale(${0.78 + 0.22 * u});color:transparent;background:linear-gradient(#fff7e5,#d4af6a 72%,#927039);background-clip:text;letter-spacing:-.025em;filter:drop-shadow(0 14px 20px #03061055)`,
  )
}
function evidence(s: Scene, u: number, p: number) {
  const word = s.text.includes(s.beatAnchorText + '提领') ? s.beatAnchorText + '提领' : s.beatAnchorText
  const pen = handPull((p - 0.1) * 4)
  const zoom = crispStop((p - 0.34) * 5) * (1 - handPull((p - 0.72) * 5))
  const lensX = 328 + 80 * handPull((p - 0.35) * 3)
  const content = `<div class="excerpt" style="${rect(0, 0, 752, 350)}">
    <div class="toolbar"></div>${label(110, 14, 32, '口播摘录  /  ' + (s.rows.length ? '数据' : '关键词'), 'color:var(--ink-secondary)')}
    <div style="${rect(86, 187, 580 * pen, 46)}background:rgba(212,175,106,.34);border-radius:24px;transform:rotate(-2deg)"></div>
    ${label(376, 108, fit(word, 640, 106), word, numeric + 'transform:translateX(-50%)')}
    <div style="${rect(54, 265, 644, 1)}background:var(--border-light)"></div>
    ${label(54, 282, 32, s.title, 'font-weight:400;color:var(--ink-secondary)')}
    </div>`
  return `<div data-panel="evidence" class="note" style="${rect(152, 886 + 36 * (1 - u), 752, 350)}transform:perspective(1300px) rotateY(${-15 + 10 * u + 4 * p}deg) rotateX(4deg) scale(${0.9 + 0.09 * u})">
  ${content}${zoom ? `<div class="lens" style="${rect(lensX - 108, 62, 216, 216)}opacity:${zoom}"><div data-optic style="left:${105 - lensX}px;top:-65px;transform-origin:${lensX}px 170px;transform:scale(1.28)">${content}</div></div>` : ''}</div>`
}
function paper(s: Scene, u: number, p: number) {
  const focus = Math.min(s.rows.length - 1, Math.floor(p * s.rows.length))
  const rows = s.rows
    .map(([a, b], i) => {
      const hot = i === focus
      const offset = handPull((p - 0.04 * i) * 5)
      return `<div data-panel="row-${i}" class="plan ${hot ? 'hot' : ''}" style="${rect(137 + 25 * (1 - offset), 832 + i * 130, 756, 111)}">
    ${label(32, 30, fit(a, 300, 39), a)}
    ${label(718, 23, fit(b, 386, 54), b, numeric + 'transform:translateX(-100%)')}</div>`
    })
    .join('')
  // This curve is a reading-progress ornament, never a fabricated growth series.
  return `<section class="paper" style="background-color:#fff">
  ${label(135, 344, 32, '要点笔记    /    ' + (s.rows.length > 1 ? '分项阅读' : '重点聚焦'), 'color:var(--ink-secondary);letter-spacing:.06em')}
  ${label(132, 462, fit(s.title, 748, 86), s.title, 'font-weight:700;letter-spacing:-.02em')}
  <svg style="left:134px;top:592px" width="750" height="80">
  <path d="M5 36 Q210 8 514 28 T742 25" stroke="#e7e4dc" stroke-width="3" fill="none"/>
  <path d="M5 36 Q210 8 514 28 T742 25" stroke="#bd934d" stroke-width="6" pathLength="1" stroke-dasharray="1" stroke-dashoffset="${1 - clamp(u) * (0.35 + 0.65 * p)}" stroke-linecap="round" fill="none"/></svg>
  ${rows}</section>`
}
function comparison(s: Scene, ms: number, p: number) {
  const hit = ms - 880
  return s.rows
    .map(([a, b], i) => {
      const u = springOnce((ms - i * 85) / 470)
      const tilt = (i ? -1 : 1) * (5 + 14 * (1 - u))
      const badge =
        i === 1 && hit >= 0
          ? `<div data-look="label" class="stamp" style="${rect(102, 257, 148, 52)}transform:rotate(-4deg) scale(${1 - 0.1 * collideSlam(hit)})">${s.allowStamp ? '重点' : '原文'}</div>`
          : ''
      return `<div data-panel="comparison-${i}" class="glass ${i ? 'active' : ''}" style="${rect(148 + i * 402, 874 + 55 * (1 - u), 348, 354)}--angle:${p * 360}deg;transform:perspective(1300px) rotateY(${tilt}deg) scale(${0.9 + 0.1 * u});opacity:${clamp(u)}">
    ${label(174, 44, 36, a, 'transform:translateX(-50%);color:var(--text-on-dark-secondary)')}
    <div style="${rect(32, 110, 284, 1)}background:var(--glass-border)"></div>
    ${label(174, 142, fit(b, 297, 82), b, numeric + 'transform:translateX(-50%);' + (i ? 'color:var(--gold-bright)' : ''))}
    ${badge}</div>`
    })
    .join('')
}

export async function fullFrame(data: ReturnType<typeof atFrame>, url: string, matte: boolean) {
  const { t, shot: s, caption: c, footer, durationMs } = data
  const photo = new Image()
  photo.src = url
  await photo.decode()
  const ms = s ? t - s.startMs : 0
  const p = s ? clamp(ms / ((s.end * 1000) / 30 - s.startMs)) : 0
  const u = springOnce(ms / 500)
  const opacity = s ? Math.min(crispStop(ms / 220), handPull(((s.end * 1000) / 30 - t) / 245)) : 0
  const isPaper = s?.template === 'paper'
  const light = isPaper && opacity >= 0.55
  const isHook = s?.template === 'hook'
  const theme = themes[s?.master ?? 'obsidian-kpi-pro']
  const mark = s?.master === 'editorial-mark-studio'
  const warm = s?.master === 'freeform-wealth-canvas'
  const art = !s
    ? ''
    : isPaper
      ? paper(s, u, p)
      : isHook
        ? hook(s, u)
        : s.template === 'evidence'
          ? evidence(s, u, p)
          : comparison(s, ms, p)
  const scale = 1 + 0.018 * Math.sin(t / 6000) ** 2
  const cap = c?.highlight
    ? esc(c.text).replace(esc(c.highlight), '<span class="positive">' + esc(c.highlight) + '</span>')
    : esc(c?.text ?? '')
  const w = isHook ? 810 : 765
  const x = 540 - w / 2 + (s?.anchor === 'left' ? -20 : s?.anchor === 'right' ? 20 : 0)
  document.body.innerHTML = `<main style="--paper:${theme.paper};--ink:${theme.ink};--gold:${light ? '#9f7126' : '#eed199'};--warning:${theme.warning};background:var(--stage-deep)">
    <section id="base" style="transform:scale(${scale});transform-origin:50% 40%"></section>
    <section style="opacity:${opacity}">
    ${
      s && !isPaper
        ? `<section class="stage"></section><section style="background:${mark ? '#34538126' : warm ? '#ab814519' : '#0b0f1733'}"></section>
    <div class="mesh" style="${rect(-520, 520, 2100, 1440)}background-position:0 ${t / 22}px;transform:perspective(900px) rotateX(57deg)"></div>
    <div id="actor" style="${rect(x, isHook ? 295 : 34, w, (w * 16) / 9)}overflow:hidden;transform:scale(${1 + 0.035 * p})"></div>`
        : ''
    }
    ${art}
    ${isPaper ? `<div id="actor" style="${rect(760, 283, 178, 178)}overflow:hidden;border-radius:50%;box-shadow:0 0 0 4px white,0 0 0 6px #d4af6a,0 16px 38px #14171f30"></div>` : ''}
    </section>
    <section style="background:linear-gradient(transparent 48%,rgba(7,10,17,.17) 59%,rgba(7,10,17,.79) 77%,rgba(7,10,17,.46));opacity:${isPaper ? 1 - opacity : 1}"></section>
    <div class="progress ${light ? 'light' : ''}"><div style="width:${(100 * t) / durationMs}%"></div></div>
    ${c ? `<div data-look="caption" class="caption ${light ? 'light' : ''}" style="left:540px;bottom:449px;line-height:1.16;padding:0;max-width:754px;width:max-content;text-align:center;white-space:pre-wrap;overflow-wrap:anywhere;letter-spacing:0;text-wrap:balance">${cap}</div>` : ''}
    <div data-look="footer" style="left:540px;top:1500px;font-size:22px">${esc(footer)}</div>
  </main>`
  photo.style.cssText = 'width:100%;height:100%;object-fit:cover'
  document.querySelector('#base')!.append(photo)
  const actor = document.querySelector('#actor')
  if (actor) {
    const person = matte && !isPaper ? portrait(photo) : (photo.cloneNode() as HTMLImageElement)
    person.className = isPaper ? '' : 'person'
    person.style.cssText = isPaper
      ? 'width:124%;left:-12%;top:-52px'
      : 'width:100%;height:auto;' +
        (matte ? '' : 'mask-image:radial-gradient(ellipse,black 54%,transparent 72%)')
    actor.append(person)
  }
  await document.fonts.ready
  return geometry(false)
}
