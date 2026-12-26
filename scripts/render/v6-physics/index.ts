const finite = (n: number, fallback = 0) => (Number.isFinite(n) ? n : fallback)
const positive = (n: number) => Number.isFinite(n) && n > 0
export const clamp = (u: number) => (Number.isNaN(u) ? 0 : Math.max(0, Math.min(1, u)))
export function handPull(t: number) {
  const u = clamp(t)
  return u ** 3 * (20 - u * (45 - u * (36 - 10 * u)))
}
export const crispStop = (u: number) => 1 - (1 - clamp(u)) ** 4.2
export const snapCut = (u: number) => 1 - (1 - clamp(u)) ** 7
export function springOnce(t: number, overshoot = 0.045) {
  const u = clamp(t)
  return 1 - (1 - u) ** 5.2 + (finite(overshoot) * u * u * (1 - u) ** 1.5) / 0.081
}
export const dealDelay = (index: number, step = 75) => finite(index * step)
export function aeExpoOut(t: number) {
  if (!Number.isFinite(t) || t <= 0 || t >= 1) return clamp(t)
  let l = 0,
    r = 1
  for (let i = 0; i < 24; i++) {
    const u = (l + r) / 2
    if (3 * u * (1 - u) * (0.16 * (1 - u) + 0.3 * u) + u ** 3 < t) l = u
    else r = u
  }
  return 1 - (1 - l) ** 3
}
export function tug(t: number, grip = 0.45) {
  if (!(grip > 0 && grip < 1)) throw new RangeError('grip')
  const u = clamp(t),
    reach = (4 * grip) / (3 + grip)
  return u < grip ? reach * (u / grip) ** 3 : 1 - (1 - reach) * ((1 - u) / (1 - grip)) ** 4
}
export function handClock(
  startMs: number,
  distancePx: number,
  durationMs = Math.min(850, Math.max(400, 360 + 85 * Math.log2(1 + Math.abs(finite(distancePx)) / 120))),
) {
  startMs = finite(startMs)
  if (!positive(durationMs) || !Number.isFinite(startMs + durationMs)) durationMs = 0
  return { startMs, peakMs: startMs + 0.4 * durationMs, endMs: startMs + durationMs }
}
export function cameraShake(elapsedMs: number, duration = 120) {
  if (!positive(duration) || !Number.isFinite(elapsedMs) || elapsedMs < 0 || elapsedMs >= duration)
    return { x: 0, y: 0, rotation: 0, scale: 1 }
  const u = clamp(elapsedMs / duration),
    a = u * Math.PI,
    e = (1 - u) ** 1.8
  return {
    x: 6.5 * e * Math.sin(4.5 * a),
    y: 5 * e * Math.cos(5.2 * a),
    rotation: 0.55 * e * Math.sin(3.8 * a),
    scale: 1 + 0.032 * e,
  }
}
export type Point = { x: number; y: number }
export function cameraPanZoom(
  t: number,
  segments: readonly (Point & { start: number; duration: number; zoom?: number; anchor?: Point })[],
) {
  let x = 0,
    y = 0,
    scale = 1
  for (const s of segments) {
    if (Number.isNaN(t) || !Number.isFinite(s.start) || t < s.start) continue
    const p = positive(s.duration) ? tug((t - s.start) / s.duration) : 1
    const k = positive(s.zoom ?? 1) ? (s.zoom ?? 1) ** p : 1
    const ax = finite(s.anchor?.x ?? 0),
      ay = finite(s.anchor?.y ?? 0)
    x = finite(ax + (x - ax) * k + finite(s.x) * p, x)
    y = finite(ay + (y - ay) * k + finite(s.y) * p, y)
    if (positive(scale * k)) scale *= k
  }
  return { x, y, scale, zoomDip: 0 }
}
export function collideSlam(ms: number, force = 1) {
  if (!positive(ms) || !Number.isFinite(force)) return 0
  const t = ms / 1000
  return force * Math.exp(-9.35 * t) * Math.sin(14.2 * t)
}
// Reconstruct up to ten seconds of 240 Hz history, never from the last frame.
// A fixed iteration budget is essential even for astronomical timestamps.
export function cursorDrag(ms: number, duration: number, from: Point, to: Point) {
  const safePoint = (p: Point) => ({
    x: Math.max(-1e9, Math.min(1e9, finite(p.x))),
    y: Math.max(-1e9, Math.min(1e9, finite(p.y))),
  })
  from = safePoint(from)
  to = safePoint(to)
  if (!positive(duration)) duration = 0
  ms = ms === Infinity ? duration + 1500 : finite(ms)
  const ticks = Math.round(Math.min(duration + 1500, Math.max(0, ms)) * 0.24)
  const count = Math.min(2400, ticks)
  const point = (n: number) => {
    const p = duration ? handPull((ticks - count + n) / 0.24 / duration) : Number(ms >= 0)
    return { x: from.x + (to.x - from.x) * p, y: from.y + (to.y - from.y) * p - 38 * Math.sin(Math.PI * p) }
  }
  const first = point(0)
  const rope = Array.from({ length: 14 }, (_, i) => ({ x: first.x, y: first.y + 6 * i }))
  let prev = rope.map((p) => ({ ...p })),
    lean = 0
  for (let i = 1; i <= count; i++) {
    const head = point(i),
      last = rope[0]!
    lean += (head.x - last.x + 0.3 * (head.y - last.y)) * collideSlam((count - i) / 0.24)
    const old = rope.map((p) => ({ ...p }))
    rope[0] = head
    for (let j = 1; j < 14; j++) {
      const p = rope[j]!,
        q = prev[j]!
      p.x += 0.962 * (p.x - q.x)
      p.y += 0.962 * (p.y - q.y) + 900 / 240 ** 2
    }
    prev = old
    for (let k = 0; k < 24; k++)
      for (let j = 1; j < 14; j++) {
        const a = rope[j - 1]!,
          b = rope[j]!,
          dx = b.x - a.x,
          dy = b.y - a.y
        const d = (1 - 6 / Math.max(0.001, Math.hypot(dx, dy))) / (j === 1 ? 1 : 2)
        b.x -= dx * d
        b.y -= dy * d
        if (j > 1) {
          a.x += dx * d
          a.y += dy * d
        }
      }
  }
  return {
    ...rope[0]!,
    rope,
    rotation: 16 * Math.tanh(lean / 90),
    scale: 1 - 0.16 * clamp(ms / 60) * clamp((duration - ms) / 60),
  }
}
