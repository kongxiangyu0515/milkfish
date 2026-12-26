import { rate, sfx, soundPath, tau, writeWave } from "./audio";

// Original oscillators, damped partials and a seeded band-limited noise sweep.
let seed = 71, low = 0, high = 0;
function noise() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 2147483648 - 1;
}
const tone = (cycles: number) => Math.sin(tau * cycles);
const voices = {
  "impact-boom": (t: number) => (tone(56*t + 3*(1-Math.exp(-48*t))) +
    0.35*tone(118*t) + 0.5*noise()*Math.exp(-100*t)) * Math.exp(-7*t),
  ding: (t: number) => Math.exp(-5*t) * (tone(987.77*t) + 0.32*tone(1480*t) + 0.2*tone(1985*t)*Math.exp(-10*t)),
  whoosh: (t: number) => {
    const x = noise();
    const f = (450 + 3900*t) * tau / rate;
    low += f * (x - low);
    high += 0.4 * f * (x - high);
    return (low - high) * 2.8 * Math.exp(-85*(t-0.24)**2);
  },
  pop: (t: number) => tone(960*t - 25*(1-Math.exp(-30*t))) * Math.exp(-21*t),
};
for (const key of Object.keys(voices) as (keyof typeof voices)[]) {
  const clip = sfx[key];
  writeWave(soundPath(clip.file), clip.durationMs, voices[key]);
}
