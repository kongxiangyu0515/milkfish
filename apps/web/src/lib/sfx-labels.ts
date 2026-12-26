import type { StoryboardShot } from "@milkfish/schema";

export type SfxHint = NonNullable<StoryboardShot["sfxHint"]>;
type Cue = SfxHint | "";
type Lang = "zh" | "en";

export const SFX_CUES = ["", "impact-boom", "ding", "whoosh", "pop"] as const;

const labels: Record<Cue, Record<Lang, [short: string, option: string]>> = {
  "": { zh: ["静音", "无音效"], en: ["Muted", "No SFX"] },
  "impact-boom": { zh: ["重击音", "重击音 · 爆点冲击"], en: ["Impact", "Impact · Boom"] },
  ding: { zh: ["清脆音", "清脆音 · 数字提示"], en: ["Ding", "Ding · Crisp cue"] },
  whoosh: { zh: ["划过音", "划过音 · 切镜转场"], en: ["Whoosh", "Whoosh · Transition"] },
  pop: { zh: ["弹出音", "弹出音 · 轻快气泡"], en: ["Pop", "Pop · Bubble"] },
};

export function sfxShortLabel(hint: Cue | undefined, lang: Lang) {
  return labels[hint ?? ""][lang][0];
}

export function sfxOptionLabel(hint: Cue | undefined, lang: Lang) {
  return labels[hint ?? ""][lang][1];
}
