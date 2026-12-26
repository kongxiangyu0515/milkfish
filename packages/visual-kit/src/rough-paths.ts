// Stateless coordinate noise. The same sample always gets the same offset,
// independent of render order, playback direction and frame rate.
function noise(seed: number, i: number) {
  let n = Math.imul((seed | 0) ^ (i + 1), 0x45d9f3b);
  n = Math.imul(n ^ (n >>> 16), 0x45d9f3b);
  return ((n ^ (n >>> 16)) >>> 0) / 2147483648 - 1;
}
const pt = (x: number, y: number) => [x,y].map(v => Number.isFinite(v) ? +v.toFixed(2) : 0).join(" ");

function edge(x: number, y: number, dx: number, dy: number, seed: number, amplitude: number) {
  return Array.from({length: 16}, (_,i) => {
    const t = (i+1)/16;
    const jitter = i === 15 ? 0 : amplitude * noise(seed, i);
    return "L" + pt(x + dx*t + (dy ? jitter : 0), y + dy*t + (dx ? jitter : 0));
  }).join("");
}

export function buildRoughHighlightPath(x: number, y: number, w: number, h: number, seed = 7) {
  const tilt = Math.min(h * 0.14, w * 0.018);
  const jitter = Math.min(1.8, h * 0.08);
  return "M" + pt(x,y) + edge(x,y,w,-tilt,seed,jitter) + "L" + pt(x+w-tilt,y+h-tilt)
    + edge(x+w-tilt,y+h-tilt,-w,tilt,seed+51,jitter) + "Z";
}

export function buildRoughUnderlinePath(x: number, y: number, w: number, seed = 11) {
  const rise = Math.min(w/20, 7) * (1 + noise(seed,0)*0.3);
  return "M" + pt(x,y) + "Q" + pt(x+w*0.42,y-rise*2) + " " + pt(x+w,y-rise*0.5)
    + "M" + pt(x+w*0.92,y+rise*0.25) + "Q" + pt(x+w*0.5,y-rise) + " " + pt(x+w*0.16,y+rise*0.55);
}

export function buildRoughCirclePath(cx: number, cy: number, rx: number, ry: number, seed = 17) {
  return Array.from({length: 66}, (_,i) => {
    const angle = (i/32-0.16)*Math.PI;
    const r = 1 + 0.016*noise(seed,i) + 0.025*Math.sin(angle*3);
    return (i ? "L" : "M") + pt(cx+rx*r*Math.cos(angle), cy+ry*r*Math.sin(angle));
  }).join("");
}

export function buildRoughStampRectPath(x: number, y: number, w: number, h: number, seed = 19) {
  const a = Math.min(w/24,h/24,1.4);
  return "M"+pt(x,y) + edge(x,y,w,0,seed,a) + edge(x+w,y,0,h,seed+23,a)
    + edge(x+w,y+h,-w,0,seed+41,a) + edge(x,y+h,0,-h,seed+67,a) + "Z";
}
