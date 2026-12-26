import {
  clamp,
  handPull,
  crispStop,
  springOnce,
  cameraPanZoom,
  collideSlam,
  cursorDrag,
  cameraShake,
  aeExpoOut,
  dealDelay,
} from '../v6-physics'
import { captions, displayCaption, risk, trustedFact } from './facts'
import { marker, impact, grab } from './clock'
import { portrait } from './portrait'
export const themes = {
  'freeform-wealth-canvas': {
    paper: '#F7F6F2',
    ink: '#14171F',
    gold: '#A37429',
    warning: '#C9544F',
  },
  'editorial-mark-studio': {
    paper: '#F7F6F2',
    ink: '#14171F',
    gold: '#E5C47E',
    warning: '#E57A74',
  },
  'obsidian-kpi-pro': {
    paper: '#F8FAFC',
    ink: '#14171F',
    gold: '#E5C47E',
    warning: '#E57A74',
  },
}
const pos = (x: number, y: number) => `left:${x}px;top:${y}px;`
const size = (w: number, h: number) => `width:${w}px;height:${h}px;`
const box = (x: number, y: number, fs: number, s: string, css = '', role = 'label') =>
  `<div data-look="${role}" style="${pos(x, y)}font-size:${fs}px;${css}">${s}</div>`
const p = (t: number, start: number, duration: number) => clamp((t - start) / duration)
const hover = (t: number, i = 0) => 2.5 * Math.sin((t * Math.PI) / 1200 + i)
const hi = (content: string) => `<div class="hi">${content}</div>`
const fact = (i: number, text: string) => trustedFact(text, captions[i]![2]).text
function pointer(d: ReturnType<typeof cursorDrag>, long = true, opacity = 1) {
  return `<svg width="1080" height="1920" style="opacity:${opacity};pointer-events:none;filter:drop-shadow(0 6px 10px rgba(10,14,22,.28))">
 ${long ? `<polyline data-fx="rope" points="${d.rope.map((v) => v.x + ',' + v.y).join(' ')}" fill="none" stroke="rgba(196,152,78,.38)" stroke-width="2.5" stroke-linecap="round"/>` : ''}
 <path data-fx="cursor" transform="translate(${d.x} ${d.y}) rotate(${d.rotation - 12}) scale(${d.scale})" d="M0 0L12 65 27 48 42 74 56 65 41 41 64 38Z" fill="#14171F" stroke="#FFFFFF" stroke-width="4" stroke-linejoin="round"/></svg>`
}
function opening(t: number) {
  // Validate the complete token before splitting it into staggered glyphs.
  const hook = trustedFact('225', captions[1]![2])
  const pain = t >= 2800 || !hook.celebrate
  const shift = handPull(p(t, 3370, 550))
  return `<div style="transform-origin:540px 530px;transform:scale(${1 - shift}) rotate(${-10 * shift}deg)">
 ${[...hook.text]
   .map((n, i) => {
     const u = springOnce(p(t, 1680 + dealDelay(i, 60), 360))
     return u
       ? `<div class="metal" style="${pos(108 + i * 300, 262 + hover(t, i))}transform:perspective(1000px) rotateY(${(1 - u) * 50}deg) scale(${u});${pain ? 'background-image:linear-gradient(172deg,#F7E8E6 8%,#DA827B 52%,#944440 94%)' : ''}">${n}</div>`
       : ''
   })
   .join('')}</div>`
}
function evidence(t: number) {
  const enter = aeExpoOut(p(t, 3850, 470)),
    turn = handPull(p(t, 6280, 600)),
    second = t >= 6540
  const mark = handPull(p(t, second ? 7420 : marker.startMs, 400))
  const dx = second ? 406 : 60
  const arc = second ? 'M8 34 Q128 28 248 32' : 'M8 34 Q155 28 302 32'
  const ink = second ? 'rgba(212,175,106,.34)' : 'rgba(217,99,95,.24)'
  const draw = mark
    ? `<svg style="${pos(dx, 148)}overflow:visible" width="${second ? 256 : 310}" height="62"><path d="${arc}" fill="none" stroke="${ink}" stroke-width="46" stroke-linecap="round" pathLength="1" stroke-dasharray="1" stroke-dashoffset="${1 - mark}"/></svg>`
    : ''
  const label = second ? fact(4, '星河尊享2') : fact(3, '提领到一半')
  const headline = 'font-weight:700;line-height:1.3;letter-spacing:-.01em;'
  const content = `<div class="excerpt" style="${size(768, 342)}">
 <div class="toolbar"></div>
 ${box(108, 15, 32, '口播摘录 · 提领', 'font-weight:500;color:var(--ink-secondary);letter-spacing:.03em')}
 ${draw}${box(66, 126, 58, label, headline)}
 ${box(second ? 415 : 474, 126, 58, second ? fact(5, '轻松') + fact(5, '实现') : fact(3, '断单'), headline + (second ? '' : 'color:#C94A46'))}
 <div style="${pos(66, 236)}${size(636, 1)}background:var(--grid-light)"></div>
 ${box(66, 256, 32, second ? '产品口径以正式保单为准' : '市场上很多产品望而却步', 'font-weight:400;color:#6B7280')}
 </div>`
  const zoom = crispStop(p(t, 5090, 260)) * (1 - handPull(p(t, 5920, 360)))
  const cx = 535,
    cy = 166
  const drag = cursorDrag(
    t - (second ? 7420 : marker.startMs),
    400,
    { x: 145 + dx, y: 1121 },
    { x: 386 + dx, y: 1121 },
  )
  // A short nib stays between the highlighted baseline and the source note.
  drag.x += 48
  drag.y = 1109 + 0.06 * (drag.y - 1121)
  drag.scale *= 0.43
  return `<div data-panel="evidence" class="note" style="${pos(156, 898 + hover(t) + 60 * (1 - enter))}${size(768, 342)}transform:scale(${0.94 - 0.12 * (1 - enter)}) perspective(1100px) rotateY(${-8 + 14 * turn - 20 * (1 - enter) + collideSlam(t - 4820, 4)}deg) rotateX(${4 - 2 * turn + 6 * (1 - enter)}deg);opacity:${enter}">
 ${hi(content)}
 ${zoom ? `<div class="lens" style="${pos(cx - 115, cy - 115)}${size(230, 230)}opacity:${zoom};transform:scale(${0.93 + 0.07 * zoom})"><div data-optic style="${pos(113 - cx, 113 - cy)}transform-origin:${cx}px ${cy}px;transform:scale(1.3)">${hi(content)}</div></div>` : ''}
 </div>${(t >= 4340 && t < 5050) || (t >= 7300 && t < 8270) ? pointer(drag, false) : ''}`
}
const icons = [
  'M6 10H58V56H6Z M6 24H58 M18 5V16 M46 5V16 M18 36H25 M38 36H45 M18 46H25',
  'M4 18H48L39 8 M60 45H16L25 55 M32 25A7 7 0 1 0 32 39A7 7 0 1 0 32 25',
  'M32 4L56 14V30Q54 50 32 60Q10 50 8 30V14Z M20 31L29 40 44 23',
  'M10 26H54V57H10Z M18 26V18A14 14 0 0 1 46 18V26 M32 38V46',
]
function canvas(t: number) {
  const second = t >= 11750,
    focus = second && t < 14240 ? 1 : 0
  const elapsed = t - grab.startMs
  const d = cursorDrag(elapsed, grab.endMs - grab.startMs, { x: 863, y: 1180 }, { x: 378, y: 1236 })
  const pull = d.x - 863
  const plans = [
    { label: fact(6, '两年交'), code: fact(6, '225'), start: 9320 },
    { label: fact(7, '五年交'), code: fact(7, '555'), start: grab.endMs },
  ]
  const rows = plans
    .map(({ label, code, start }, i) => {
      if (t < start) return ''
      const e = i ? springOnce(p(t, start, 420), 0.024) : crispStop(p(t, start, 500)),
        hot = i === focus
      const ready = t >= (i ? grab.endMs : 10100)
      return `<div class="plan ${hot ? 'hot' : ''}" style="${pos(170, 994 + i * 153 + hover(t, i))}${size(740, 116)}transform:rotate(${collideSlam(t - grab.endMs, i ? 2 : -2)}deg) scale(${e})">
  ${box(45, 28, 46, label)}${box(325, 28, 45, '→')}${box(472, 28, 46, ready ? code + ' 提领' : '提领')}
  </div>`
    })
    .join('')
  const tracks = plans
    .map(({ label, code }, i) => {
      const color = i ? 'var(--slate-chart-2)' : '#C49342'
      const start = i ? 11750 : 9500
      const reveal = handPull(p(t, start, 650))
      const y = i ? 110 : 18
      const curve = `M65 ${y + 54}H205Q255 ${y + 54} 305 ${y + 20}T425 ${y}H536`
      return `<svg width="824" height="220" style="top:197px">
    <defs>
      <linearGradient id="area${i}" x2="0" y2="1">
        <stop stop-color="${color}" stop-opacity="${i ? 0.1 : 0.16}"/>
        <stop offset="1" stop-color="${color}" stop-opacity="0"/>
      </linearGradient>
      <clipPath id="reveal${i}"><rect x="55" width="${491 * reveal}" height="220"/></clipPath>
    </defs>
    <g clip-path="url(#reveal${i})">
      <path d="${curve}V195H65Z" fill="url(#area${i})"/>
      <path d="${curve}" stroke="${color}" stroke-width="5.5" fill="none" stroke-linecap="round"/>
      <circle cx="536" cy="${y}" r="9" fill="${color}" opacity=".2"/>
      <circle cx="536" cy="${y}" r="4.5" fill="${color}" stroke="white" stroke-width="2"/>
    </g></svg>
    ${t >= start + 480 ? box(566, i ? 287 : 195, 32, code + ' · ' + label, `font-weight:700;color:${i ? color : '#9F7228'}`) : ''}`
    })
    .join('')
  return `<section class="paper" style="background-position:${pull}px 0">
 ${box(128, 304, 32, '按口播口径绘制 · 结构示意', 'font-weight:500;color:#647082;letter-spacing:.06em')}
 ${box(126, 356, 72, '交费与提领', 'font-weight:800;line-height:1.15;letter-spacing:-.02em')}
 <div style="${pos(128, 456)}${size(44, 3)}border-radius:var(--radius-pill);background:#C49342"></div>
 <div class="editorial-card" style="${pos(128, 512 + hover(t))}${size(824, 424)}">
 <div class="icon-band"></div>
 ${icons.map((path, i) => `<div class="icon ${i === 1 ? 'withdraw' : ''}" style="${pos(101 + i * 184, 22)}transform:scale(${springOnce(p(t, 8840 + i * 42, 360))})"><svg width="36" height="36" viewBox="0 0 64 64"><path d="${path}" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>${box(0, 78, 32, ['交费', '提领', '保障', '条款'][i]!)}</div>`).join('')}
 <svg width="824" height="220" style="top:197px"><path d="M62 3H755 M62 67H755 M62 131H755 M62 195H755" stroke="rgba(20,23,31,.07)" stroke-dasharray="4 6" stroke-width="1.2"/></svg>
 ${tracks}
 </div>${rows}
 ${elapsed >= 0 && t < grab.endMs ? `<div data-fx="tag" style="${pos(d.x - 148, d.y - 31)}transform:rotate(${d.rotation * 0.45}deg)">${box(25, 10, 32, plans[1]!.label)}</div>` + pointer(d) : ''}
 </section>`
}
function cameraGrip(t: number, travel: number) {
  const d = cursorDrag(t - 8620, 200, { x: 1090, y: 850 }, { x: 875, y: 836 })
  const dx = travel * 0.7
  return {
    ...d,
    x: d.x + dx,
    scale: 1 - 0.15 * handPull(p(t, 8770, 90)),
    rope: d.rope.map((v) => ({ ...v, x: v.x + dx })),
  }
}
function comparison(t: number) {
  const allow =
    trustedFact('5%', captions.at(-1)![2]).celebrate &&
    !risk(
      captions
        .slice(-4)
        .map((c) => c[2])
        .join(''),
    )
  const end = 1 - handPull(p(t, 19250, 700))
  const roll = crispStop(p(t, 17770, 530))
  const hit = t - impact
  const stamp = allow && t >= 18240
  const rule = (y: number, color: string) =>
    `<div style="${pos(24, y)}${size(304, 1)}background:${color}"></div>`
  const badge = stamp
    ? `<div data-fx="pulse" style="z-index:-1;${pos(184, 22)}${size(144, 52)}background:radial-gradient(ellipse,rgba(232,207,160,.45),transparent 70%);opacity:${hit < 0 ? 0 : (1 - p(hit, 0, 150)) ** 2};transform:scale(${1 + 0.32 * crispStop(hit / 150)})"></div>
  <div class="stamp" data-look="label" data-fx="stamp" style="${pos(184, 22)}${size(144, 52)}font-size:32px;transform:rotate(-4deg) scale(${1 + 0.06 * (1 - p(t, 18240, 110) ** 3) - 0.09 * collideSlam(hit)})">${fact(8, '225')} 提领</div>`
    : ''
  // Reserve 5px at the outer edges for peak shake without changing the card grid.
  return (
    '<section style="transform-origin:540px 1076px;transform:scale(.987)">' +
    [0, 1]
      .map((i) => {
        const e = aeExpoOut(p(t, 15050 + i * 85, 390))
        if (!e) return ''
        const leave = handPull(p(t, 19250 + (1 - i) * 60, 690))
        const angle = (i ? 1 : -1) * (78 - 82 * e + Math.cos(t / 520))
        return `<div data-panel="comparison-${i}" class="glass ${i ? 'active' : ''}" style="${pos(i ? 560 : 168, 866 + hover(t, i) + 16 * leave)}${size(352, 420)}opacity:${(1 - leave) * (i ? 1 : 1 - 0.2 * handPull(p(t, 15650, 450)))};transform:perspective(1200px) rotateY(${angle}deg) scale(${1 - 0.03 * leave});--angle:${t * 0.34}deg">
 ${hi(
   i
     ? badge +
         box(24, 30, 32, fact(4, '星河尊享2'), 'font-weight:700;letter-spacing:-.04em') +
         rule(92, 'rgba(212,175,106,.18)') +
         box(24, 118, 36, fact(9, '两年交')) +
         (t >= 16100
           ? box(24, 178, 34, fact(10, '从第二年开始'), 'font-weight:500;color:rgba(226,232,240,.72)')
           : '') +
         rule(240, 'rgba(212,175,106,.14)') +
         (roll
           ? box(
               24,
               272,
               32,
               '每年领取<br>总保费的',
               'font-weight:400;line-height:1.42;color:rgba(226,232,240,.66)',
             ) +
             `<div data-roller class="${allow ? 'confirmed' : ''}" style="${pos(182, 248)}${size(148, 152)}">${box(0, (1 - roll) * 150, 126, fact(11, '5%')[0] + '<span>%</span>')}</div>`
           : '')
     : box(24, 30, 32, '市场很多产品', 'font-weight:500;color:rgba(226,232,240,.62)') +
         rule(92, 'rgba(255,255,255,.08)') +
         box(24, 122, 46, fact(1, '225') + ' 提领', 'font-weight:700;color:rgba(248,250,252,.92)') +
         box(24, 196, 36, fact(2, '望而却步'), 'font-weight:500;color:rgba(203,213,225,.68)') +
         rule(274, 'rgba(255,255,255,.06)') +
         box(
           24,
           304,
           32,
           '中途' + fact(3, '断单') + '风险',
           'color:var(--warning);padding:10px 18px;border-radius:var(--radius-tag);background:rgba(217,99,95,.13);border:1px solid rgba(217,99,95,.28)',
         ),
 )}
 </div>`
      })
      .join('') +
    (t > 15600
      ? box(506, 1042, 32, 'VS', `transform:scale(${springOnce(p(t, 15600, 340))});opacity:${end}`, 'bridge')
      : '') +
    '</section>'
  )
}

export function geometry(transition: boolean) {
  const out = []
  for (const el of document.querySelectorAll<HTMLElement>('[data-look],[data-panel],[data-fx]')) {
    if (el.closest('[data-optic]')) continue
    const rect = el.getBoundingClientRect()
    const { left: x, top: y, width: w, height: h } = rect
    const role = el.dataset.look ?? (el.dataset.fx ? 'fx' : 'panel')
    const style = getComputedStyle(el)
    const hidden =
      (role === 'footer' || role === 'caption') &&
      !el.contains(document.elementFromPoint(x + w / 2, y + h / 2))
    const clip = el.closest<HTMLElement>('[data-roller]')?.getBoundingClientRect()
    const height = clip ? Math.max(0, Math.min(rect.bottom, clip.bottom) - Math.max(y, clip.y)) : h
    if (!height || !w) continue
    out.push({
      role,
      x,
      y,
      w,
      h: height,
      transition: transition && role !== 'caption' && role !== 'footer',
      size: parseFloat(style.fontSize),
      text: role === 'panel' || role === 'fx' ? '' : el.innerText,
      fx: el.dataset.fx,
      underlay: style.zIndex === '-1',
      panel: el.closest<HTMLElement>('[data-panel]')?.dataset.panel,
      owner: el.parentElement?.closest<HTMLElement>('[data-fx]')?.dataset.fx,
      hidden,
    })
  }
  return out
}
export async function renderAt(t: number, url: string, overlayOnly = false) {
  const photo = new Image()
  photo.src = url
  await photo.decode()
  const shake = cameraShake(t - impact)
  const a = cameraPanZoom(t, [
    { x: -1080, y: 0, start: 8820, duration: 240 },
    { x: 0, y: -1920, start: 14800, duration: 220 },
  ])
  const paper = t >= 9000 && t < 14850
  const theme =
    themes[
      paper ? 'freeform-wealth-canvas' : t >= 3850 && t < 8940 ? 'editorial-mark-studio' : 'obsidian-kpi-pro'
    ]
  const style = Object.entries(theme)
    .map(([k, v]) => `--${k}:${v}`)
    .join(';')
  const pip = handPull(p(t, 8800, 260)) - handPull(p(t, 14700, 360))
  const early = handPull(p(t, 1200, 600)) - handPull(p(t, 3300, 550))
  const width = 814 + t / 650 - early * 52
  const w = width + (192 - width) * pip
  const h = (w * 16) / 9
  const y = (59 + 391 * early) * (1 - pip) + pip * 256
  const cue = captions.find(([s, e]) => t >= s && t < e)
  const warning = cue && risk(cue[2])
  const cap = cue
    ? displayCaption(cue[2]).replace(
        cue[3] ?? '\0',
        `<span class="${warning ? 'warning' : 'positive'}">${cue[3]}</span>`,
      )
    : ''
  const blurX = 28 * Math.sin(Math.PI * p(t, 8820, 240)),
    blurY = 26 * Math.sin(Math.PI * p(t, 14800, 220))
  const blur = blurX + blurY > 0.01
  const ring = (t % 2000) / 2000
  document.body.innerHTML = `<main style="${style};transform:scale(${shake.scale}) translate(${shake.x}px,${shake.y}px) rotate(${shake.rotation}deg)">
 <svg width="0" height="0"><filter id="whip"><feGaussianBlur stdDeviation="${blurX} ${blurY}"/></filter></svg>
 <section style="${blur ? 'filter:url(#whip)' : ''}">
 <img class="full" style="width:100%;filter:brightness(.32) contrast(1.08) saturate(.62) blur(14px)">
 <section class="stage"></section>
 <section class="gridFrame"><div class="mesh" style="${pos(-650, 280)}${size(2400, 1560)}background-position:0 ${t / 20}px;transform:perspective(900px) rotateX(62deg)"></div></section>
 ${t < 3920 ? opening(t) : ''}
 ${t >= 8820 && t < 15020 ? `<section style="transform:translate(${a.x + 1080}px,${a.y}px)">${canvas(t)}</section>` : ''}
 <div id="actor" class="${t >= 3850 && t < 8820 ? 'depth' : ''}" style="${pos((540 - w / 2) * (1 - pip) + 778 * pip, y)}${size(w, h * (1 - pip) + w * pip)};overflow:hidden;border-radius:${pip * 50}%;${pip ? `box-shadow:0 0 0 ${3 * pip ** 6}px #FFFFFF,0 0 0 ${4.5 * pip ** 6}px rgba(196,147,66,${0.75 * pip ** 6}),0 14px 32px -6px rgba(20,23,31,${0.22 * pip ** 6});background:rgb(247 246 242 / ${pip ** 2})` : ''}"></div>
 ${pip === 1 ? `<div style="${pos(778, 256)}${size(192, 192)}border:2px solid rgba(196,147,66,.55);border-radius:50%;opacity:${0.45 * (1 - ring)};transform:scale(${1 + 0.18 * ring})"></div>` : ''}
 ${t >= 3850 && t < 8940 ? `<section style="transform:translateX(${a.x}px)">${evidence(t)}</section>` : ''}
 ${t >= 15050 ? comparison(t) : ''}
 ${t >= 8620 && t < 9060 ? pointer(cameraGrip(t, a.x), true, 1 - handPull(p(t, 8960, 100))) : ''}
 </section>
 ${early ? `<div class="shirt-shade" style="opacity:${early}"></div>` : ''}
 ${paper ? '' : '<div class="vignette"></div>'}
 <div class="progress ${paper ? 'light' : ''}"><div style="width:${t / 200}%"></div></div>
 ${cap ? `<div class="caption ${paper ? 'light' : ''}" data-look="caption" style="${pos(540, 1376)}">${cap}</div>` : ''}
 ${box(540, 1496, 21, '口播演示口径 · 非保证分红，实际权益以正式保单条款为准', '', 'footer')}
 </main>`
  if (overlayOnly) {
    document.querySelectorAll('.full,.stage,#actor').forEach((el) => el.remove())
    await document.fonts.ready
    return geometry(blur)
  }
  // Never interpolate the caller's URL (including SVG fragments) into HTML.
  document.querySelector<HTMLImageElement>('.full')!.src = photo.src
  const c = portrait(photo)
  c.className = 'person'
  c.style.cssText = `width:${w * (1 + 0.26 * pip)}px;left:${-0.13 * w * pip}px;top:${-48 * pip}px;`
  document.querySelector('#actor')!.append(c)
  await document.fonts.ready
  return geometry(blur)
}
