/** Duration includes the release tail. Gains are starting points under narration. */
export const SFX_CATALOG = {
  "impact-boom": { durationMs: 860, gainDb: -9 },
  ding: { durationMs: 650, gainDb: -14 },
  whoosh: { durationMs: 350, gainDb: -12 },
  pop: { durationMs: 175, gainDb: -12 },
  "riser-reveal": { durationMs: 890, gainDb: -13 },
  "page-flip": { durationMs: 315, gainDb: -14 },
  "cash-chime": { durationMs: 725, gainDb: -13 },
  "alert-pulse": { durationMs: 500, gainDb: -13 },
  "typewriter-tick": { durationMs: 105, gainDb: -16 },
  "swoosh-transition": { durationMs: 640, gainDb: -12 },
  "soft-chime": { durationMs: 1150, gainDb: -15 },
  "sub-drop": { durationMs: 940, gainDb: -9 },
} as const;

export type SfxId = keyof typeof SFX_CATALOG;
export const SFX_IDS = Object.freeze(Object.keys(SFX_CATALOG) as SfxId[]);

export function assertSfx(id: string): asserts id is SfxId {
  if (typeof id !== "string" || !Object.hasOwn(SFX_CATALOG, id)) throw new RangeError("Unknown SFX");
}

type Pair = readonly [SfxId, SfxId];
const choices = new Map<string, Pair>([
  ["impact", ["impact-boom", "sub-drop"]],
  ["reversal", ["sub-drop", "impact-boom"]],
  ["overview", ["whoosh", "page-flip"]],
  ["analogy", ["pop", "ding"]],
  ["list", ["pop", "page-flip"]],
  ["explain", ["page-flip", "pop"]],
  ["quote", ["page-flip", "soft-chime"]],
  ["evidence", ["ding", "pop"]],
  ["focus", ["ding", "soft-chime"]],
  ["compare", ["whoosh", "pop"]],
  ["summary", ["soft-chime", "ding"]],
  ["reveal", ["riser-reveal", "soft-chime"]],
  ["transition", ["swoosh-transition", "whoosh"]],
  ["risk", ["alert-pulse", "sub-drop"]],
  ["money", ["cash-chime", "ding"]],
  ["code", ["typewriter-tick", "pop"]],
]);

export interface BeatContext {
  intent: string;
  domain?: string;
  previousSfx?: SfxId | null;
}

/** Return silence for passthrough and unsupported intents. */
export function resolveSfxForBeat({ intent, domain = "", previousSfx }: BeatContext): SfxId | null {
  let key = intent.trim().toLowerCase();
  const field = domain.trim().toLowerCase();
  if (["finance", "finance-insurance", "insurance", "macro"].includes(field) && ["evidence", "focus"].includes(key))
    key = "money";
  if (["ai", "ai-creator", "tech", "code"].includes(field) && ["explain", "list"].includes(key))
    key = "code";
  if (field === "product" && key === "compare") key = "analogy";
  const pair = choices.get(key);
  if (!pair) return null;
  return pair[0] === previousSfx ? pair[1] : pair[0];
}
