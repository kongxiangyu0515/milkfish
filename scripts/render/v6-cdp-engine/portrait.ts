// Source-specific matte for the locked-off, backlit 540 x 960 master.
// Extract hair against sky, then find the warm skin boundary against the cyan skyline.
// The white hoodie has little colour separation, so rotoscope it with a shoulder spline.
export function portrait(image: HTMLImageElement) {
  const c = document.createElement('canvas')
  c.width = 540
  c.height = 960
  const ctx = c.getContext('2d')!
  ctx.drawImage(image, 0, 0)
  const pixels = ctx.getImageData(0, 0, 540, 960),
    d = pixels.data
  const left: number[] = [],
    right: number[] = []
  for (let y = 0; y < 540; y++) {
    const row = y * 540 * 4
    let l = 540,
      r = 0
    if (y >= 264) {
      for (const dir of [-1, 1]) {
        let run = 0
        for (let x = 266 - dir * 170; x !== 266; x += dir) {
          const j = row + 4 * x
          if (d[j]! > d[j + 1]! + 6 || (y < 355 && d[j + 1]! < 192)) {
            if (++run === 7) {
              if (dir > 0) l = x - 6
              else r = x + 6
              break
            }
          } else run = 0
        }
      }
    }
    left.push(l)
    right.push(r)
  }
  const median = (v: number[], y: number) =>
    v.slice(Math.max(264, y - 5), y + 6).sort((a, b) => a - b)[
      Math.floor((y + 6 - Math.max(264, y - 5)) / 2)
    ]!
  // A one-pixel choke removes the backlit fringe. Crossfade mattes over
  // the temples, keeping interior skin solid even on bright frames.
  const unit = (n: number) => Math.min(1, Math.max(0, n))
  // Average neighbouring scanlines after rejecting isolated outliers.
  // The fractional edge avoids stair steps on the jaw and collar.
  function edge(v: number[], y: number) {
    let sum = 0
    const span = y > 480 ? 8 : 3
    for (let n = -span; n <= span; n++) sum += median(v, y + n)
    return sum / (2 * span + 1)
  }
  for (let y = 0; y < 523; y++) {
    const row = y * 540 * 4
    const blend = unit((y - 278) / 42)
    const l = blend ? edge(left, y) : 0,
      r = blend ? edge(right, y) : 540
    for (let x = 0; x < 540; x++) {
      const i = row + x * 4
      const sky =
        y >= 320 || y < 2 || x < 2 || x > 537
          ? 0
          : unit((215 - Math.max(d[i + 1]!, d[i - 3]!, d[i + 5]!, d[i - 2159]!, d[i + 2161]!)) / 68)
      const skin = unit((Math.min(x - l, r - x) - 0.25) / 2.45) * unit((246 - d[i + 1]!) / 42)
      // Bright highlights inside the forehead belong to the face.
      // Key only the outer band, where the sky can actually be visible.
      const core = unit(Math.min(x - 162, 346 - x, y - 196, 365 - y) / 18)
      const alpha = Math.max(core, sky * (1 - blend) + skin * blend)
      d[i + 3] = 255 * alpha
      if (y < 320 && alpha > 0 && alpha < 1)
        for (let k = 0; k < 3; k++) d[i + k] = d[i + k]! * (0.53 + 0.47 * alpha)
    }
  }
  ctx.putImageData(pixels, 0, 0)
  ctx.globalCompositeOperation = 'destination-in'
  ctx.beginPath()
  ctx.moveTo(0, 0)
  ctx.lineTo(540, 0)
  ctx.lineTo(540, 523)
  ctx.lineTo(0, 523)
  ctx.fill()
  ctx.globalCompositeOperation = 'source-over'
  ctx.beginPath()
  const neck = (median(left, 502) + median(right, 502)) / 2 - 270
  ctx.moveTo(0, 690)
  ctx.bezierCurveTo(55, 575, 128, 558, 188 + neck, 519)
  ctx.lineTo(205 + neck, 511)
  ctx.lineTo(338 + neck, 511)
  ctx.lineTo(354 + neck, 519)
  ctx.bezierCurveTo(430, 553, 486, 575, 540, 686)
  ctx.lineTo(540, 960)
  ctx.lineTo(0, 960)
  ctx.fillStyle = '#bac2c2'
  ctx.save()
  ctx.clip()
  ctx.drawImage(image, 0, 0)
  ctx.restore()
  // Feather the outer silhouette only. Sample premultiplied colours so
  // feathering does not reintroduce the original white sky.
  const matte = ctx.getImageData(0, 0, 540, 960)
  const src = matte.data.slice()
  const out = matte.data
  for (let y = 135; y < 700; y++) {
    for (let x = 2; x < 538; x++) {
      const idx = 4 * (540 * y + x)
      if (
        src[idx + 3] === 255 &&
        src[idx - 5] === 255 &&
        src[idx + 11] === 255 &&
        src[idx - 4317] === 255 &&
        src[idx + 4323] === 255
      )
        continue
      if (!src[idx + 3] && !src[idx - 5] && !src[idx + 11] && !src[idx - 4317] && !src[idx + 4323]) continue
      let a = 0,
        red = 0,
        green = 0,
        blue = 0
      for (let j = -2; j <= 2; j++)
        for (let k = -2; k <= 2; k++) {
          const i = idx + 4 * (540 * j + k)
          const weight = (3 - Math.abs(j)) * (3 - Math.abs(k)) * src[i + 3]!
          a += weight
          red += weight * src[i]!
          green += weight * src[i + 1]!
          blue += weight * src[i + 2]!
        }
      if (a) {
        // Weights sum to 81 and the alpha samples are bytes.
        const despill = y < 280 ? 0.68 + 0.32 * (a / (81 * 255)) : 1
        out[idx] = (red / a) * despill
        out[idx + 1] = (green / a) * despill
        out[idx + 2] = (blue / a) * despill
      }
      out[idx + 3] = a / 81
    }
  }
  ctx.putImageData(matte, 0, 0)
  return c
}
