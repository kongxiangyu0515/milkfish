const shadows = [{ dy: 4, blur: 5, opacity: 0.24 }, { dy: 18, blur: 22, opacity: 0.32 }] as const;
const rim = { width: 1.5, colors: ["#FFF3CC", "#FFFFFF", "#F2C14E"], opacity: [0.85, 0.15, 0.65] } as const;
const paper = {
  fill: "#FAF6ED", gradient: ["#F7F3EB", "#EDE5D6"], ink: "#142136", secondary: "#4A5D78", accent: "#1447A6",
  stroke: "#DDD3C0", strokeWidth: 1.4, topEdge: { width: 2.5, colors: ["#FFFFFF"], opacity: [1] }, shadows,
  rotation: -0.6, grain: { baseFrequency: 0.78, numOctaves: 2, seed: 11, opacity: 0.042 },
} as const;
const glass = {
  fill: "#182032", gradient: ["#182032", "#101520"], opacity: [0.91, 0.90], ink: "#FAF7F0", secondary: "#B8C4D8",
  stroke: "#FFF3CC", strokeWidth: 1.5, topEdge: rim, shadows, grain: { seed: 19, opacity: 0.03 },
} as const;

export const V5_MATERIAL_TOKENS = {
  "paper-excerpt": paper, "warm-xuan-paper": paper,
  "browser-evidence": {
    fill: "#FFFDF9", stroke: "#D9D0BF", strokeWidth: 1.4, ink: paper.ink, secondary: paper.secondary,
    topEdge: paper.topEdge, shadows, toolbar: "#F2EDE3", toolbarHeight: 44,
    dots: ["#CBD5E1", "#E2DAC8", "#94A3B8"],
    loupe: { scale: 1.28, width: 3.5, stroke: "#1447A6", alert: "#D93025", reflectionOpacity: 0.14 },
  },
  "obsidian-glass": glass,
  "obsidian-gold": {
    ...glass, fill: "#2B2212", gradient: ["#2B2212", "#101520"], opacity: [0.94, 0.92],
    digits: ["#FFF7DC", "#F2C14E", "#C88A1A"], stroke: "#F2C14E", strokeWidth: 2.6,
    sweep: { fill: "#FFF7DB", opacity: 0.22 },
  },
  "klein-accent": { fill: "#1E4BFF", stroke: "#FFFFFF", strokeWidth: 2, topEdge: paper.topEdge, shadows },
} as const;

export const V5_ACCENTS = {
  highlighter: { fill: "#FFE135", opacity: 0.88, baseFrequency: 0.045, seed: 7, displacement: 2.2 },
  gold: { fill: "#F2C14E", opacity: 0.28 }, caption: "#FFE047", coral: "#FF5C6C", danger: "#D93025", success: "#2EE59D",
} as const;

// Durations are defaults in milliseconds. A director cut supplies the final hold.
export const V5_MOTION_PROFILES = {
  "punch-kpi": { preRollMs: -90, enterMs: 300, holdMs: 2200, exitMs: 680, easing: "spring(280,20)", staggerMs: 0,
    rollMs: 620, stampDelayMs: 240, stampMs: 110, reboundMs: 130, shakeFrames: 4, sweepDelayMs: 900, sweepMs: 520 },
  "steady-data": { preRollMs: -90, enterMs: 320, holdMs: 3200, exitMs: 680, easing: "spring(240,24)", staggerMs: 110,
    pivotMs: 340, focusMs: 300, loupeMs: 260 },
  "editorial-paper": { preRollMs: -90, enterMs: 340, holdMs: 2200, exitMs: 680, easing: "spring(220,22)", staggerMs: 0,
    brushLeadMs: 35, brushMs: 360, loupeMs: 260, driftPx: 8 },
  "crisp-sticker": { preRollMs: -60, enterMs: 220, holdMs: 820, exitMs: 420, easing: "easeOutBack(1.8)", staggerMs: 0 },
  "calm-risk": { preRollMs: -90, enterMs: 320, holdMs: 2600, exitMs: 680, easing: "easeOutCubic", staggerMs: 0 },
} as const;

export const V5_SAFE_ZONE_1080X1920 = {
  width: 1080, height: 1920, fps: 30,
  top: { x: 0, y: 0, w: 1080, h: 230 }, rail: { x: 64, y: 246, w: 840, h: 42, trackHeight: 4, badgeHeight: 34 },
  face: { x: 180, y: 300, w: 640, h: 640 }, right: { x: 924, y: 0, w: 156, h: 1920 },
  overlay: { x: 64, y: 960, w: 852, h: 350 }, data: { x: 64, y: 320, w: 852, h: 1000,
    titleY: 364, chartY: [408,1120], footerY: [1140,1280] },
  pip: { "pip-br": { cx: 810, cy: 1200, r: 92 }, "pip-tr": { cx: 810, cy: 368, r: 84 } },
  pipCrop: { x: 110, y: 200, w: 860, h: 860 },
  caption: { x: 68, y: 1376, w: 844, h: 76, cx: 490 }, compliance: { x: 180, y: 1508, w: 620, h: 30, cx: 490 },
  bottom: { x: 0, y: 1548, w: 1080, h: 372 },
} as const;

const headline = ["Source Han Sans SC Heavy", "Alibaba PuHuiTi 2.0 115 Black", "HarmonyOS Sans SC Black"] as const;
const body = ["HarmonyOS Sans SC", "Alibaba PuHuiTi 2.0 75 SemiBold"] as const;
const figures = ["Bahnschrift Condensed", "Helvetica-Condensed-Black-Se", "ui-monospace"] as const;
export const V5_TYPE_SCALE = {
  kpi: { fonts: figures, min: 128, max: 156, unitRatio: 3, fontVariantNumeric: "tabular-nums" },
  title: { fonts: headline, min: 54, max: 72, maxChars: 12, burstChars: [2,5] },
  conclusion: { fonts: headline, serif: ["Source Han Serif CN Heavy", "Noto Serif SC Black"], min: 38, max: 52, maxChars: 14, floor: 30 },
  caption: { fonts: body, min: 40, max: 46, maxChars: 13, emphasis: [1.12,1.16] },
  table: { fonts: body, figures, min: 26, max: 34, rightRatio: 1.2 }, label: { fonts: body, weights: [600,700], min: 22, max: 26 },
  compliance: { fonts: body, weight: 500, min: 20, max: 22, opacity: [0.68,0.72] },
} as const;
