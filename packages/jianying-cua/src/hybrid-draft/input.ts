import { z } from "zod";
import { externalShot, type ExternalShot } from "../../../../scripts/render/v7-ae-engine/gallery-contract";
import { StoryboardSpecSchema, StoryboardShotSchema } from "@milkfish/schema";
import { trustedFact, risk, splitsDenial } from "../../../../scripts/render/v6-cdp-engine/facts";
import { verifyNumbers } from "../../../director/src/v6-param-contract";

const line = z
  .string()
  .min(1)
  .max(2048)
  .regex(/^[^\p{C}\u2028\u2029]+$/u);
const ms = z.number().min(0).max(86_400_000);
const slot = z
  .object({
    text: line,
    cue: z.number().int().nonnegative().optional(),
    kind: z.enum(["text", "number"]).optional(),
  })
  .strict();
const template = z
  .object({
    templateId: line,
    aepPath: line,
    compName: line.max(255).refine((s) => !!s.trim() && !/^\s*-|["`<>|;&$\\]/.test(s)),
    bindings: z
      .record(z.string().regex(/^(text:\d+:\d+|essential:\d+:\d+:\d+(\.\d+)*)$/), z.union([line, slot]))
      .refine((b) => Object.keys(b).length > 0 && Object.keys(b).length <= 300),
    hide: z.array(z.number().int().min(1).max(999999)).min(1).max(100).optional(),
    durationSec: z.number().positive().finite().optional(),
    paletteId: line.optional(),
  })
  .strict();
const shot = StoryboardShotSchema.innerType().extend({
  startMs: ms,
  endMs: ms,
  sourceStartMs: ms.optional(),
  trackMode: z.enum(["jianying", "ae_template"]).optional(),
  externalAep: template.optional(),
  sourceText: line.optional(),
  subtitle: line.optional(),
  title: line.optional(),
  transition: z.enum(["dissolve", "cut"]).optional(),
});
export const hybridStoryboardSchema = StoryboardSpecSchema.innerType().extend({
  shots: z.array(shot).max(300),
  externalAep: z.array(externalShot.extend({
    compName: externalShot.shape.compName.pipe(template.shape.compName),
    slots: externalShot.shape.slots.refine((slots) => Object.keys(slots).length <= 300),
  })).max(300).optional(),
  cues: z.array(line).min(1).max(1000).optional(),
  subtitles: z
    .array(z.object({ startMs: ms, endMs: ms, text: line, sourceText: line.optional() }).strict())
    .max(5000)
    .optional(),
}).refine((board) => {
  const count = board.shots.length + (board.externalAep?.length ?? 0);
  return count > 0 && count <= 300;
});
export type HybridStoryboardInput = z.infer<typeof hybridStoryboardSchema>;
export const hybridRequestSchema = z
  .object({
    storyboard: hybridStoryboardSchema,
    outputDir: line,
    projectName: line.optional(),
    sourceVideoPath: line.optional(),
    syncDir: line.optional(),
    renderAe: z.boolean().optional(),
    dryRun: z.boolean().optional(),
  })
  .strict();
export type HybridExportRequest = z.infer<typeof hybridRequestSchema>;
export class HybridError extends Error {
  constructor(
    code: string,
    readonly status = 400,
  ) {
    super(code);
  }
}
export const us = (ms: number) => Math.round(ms * 1000);

// Mirror the V6.2 Studio policy (apps/web/src/lib/masters.ts) here so the
// package can run without loading the web application. Keep exact V7 offsets.
const denial =
  /(?:^|[^a-z])(?:no|not|non|never|cannot|[a-z]+n['’‘ʼ]t|without|neither|nor|(?:un|non)[\s‐‑-]*guaranteed?)(?![a-z])/i;
const bound =
  /(?:^|[^a-z])(?:up\s+to|at\s+(?:most|least)|less\s+than|more\s+than|below|under|over|above|max(?:imum)?|min(?:imum)?|approx(?:imately)?|capped|limit(?:ed)?)(?![a-z])/i;
const caution =
  /(?:^|[^a-z])(?:projected|estimated|risks?|loss(?:es)?|zero|negative|decline|drop|disclaimer|illustrative|hypothetical)(?![a-z])/i;
const zeroRate = /(?<!\d)(?<!\d[.,])0+(?:[.,]0+)?\s*(?:%|percent\b)/i;
const zeroGuarantee = /\bguarantee(?:d|s)?\s*(?:(?:[:=]|is|of)\s*)?0+(?:[.,]0+)?(?!\d|[.,]\d)/i;
function qualified(source: string) {
  const value = source.normalize("NFKC");
  return (
    risk(source) ||
    /[不没無无未否勿]|非(?!常)|最高|至少|最多|至多|最低|高[达達]|低至|预计|演示|约/.test(value) ||
    denial.test(value) ||
    bound.test(value) ||
    caution.test(value) ||
    zeroRate.test(value) ||
    zeroGuarantee.test(value)
  );
}

function ambiguousNumber(value: string) {
  const rest = value.replace(/[0-9０-９]/g, "");
  return /[\p{N}\u20dd\u20e3]/u.test(rest) || /[0-9]/.test(rest.normalize("NFKC"));
}

function financialTitle(value: string) {
  const title = value.normalize("NFKC").replace(/\s/g, "");
  return (
    ambiguousNumber(value) ||
    /\p{N}|收益|保[证證障本底]|承[诺諾]|[兑兌][现現付]|[确確]定|[刚剛]性|[稳穩][赚賺]|回[报報]|分[红紅]|利率|年化|guarantee|return|yield|profit/iu.test(
      title,
    )
  );
}

function verify(source: string | undefined, text: string) {
  try {
    if (!source || ambiguousNumber(source) || ambiguousNumber(text)) throw Error();
    trustedFact(text, source);
    verifyNumbers(source, text, "text", qualified(source));
  } catch {
    throw new HybridError("UNVERIFIED_FACT", 422);
  }
}
// Gallery cards have no timecodes. Append them at the last cut, keeping
// microsecond precision and leaving explicitly timed hybrid shots intact.
function timedShots(board: HybridStoryboardInput) {
  type Shot = z.infer<typeof shot>;
  type Timed = Omit<Shot, "externalAep"> & { externalAep?: Shot["externalAep"] | ExternalShot };
  const sorted: Timed[] = [...board.shots].sort((a, b) => a.startMs - b.startMs);
  const ids = new Set(sorted.map((s) => s.shotId));
  let cursor = Math.max(0, ...sorted.map((s) => us(s.endMs)));
  let serial = 0;
  for (const externalAep of board.externalAep ?? []) {
    const startMs = cursor / 1000;
    cursor += Math.round(externalAep.durationSec * 1e6);
    if (cursor > 86_400_000_000) throw new HybridError("INVALID_TIMELINE");
    let shotId = "gallery-" + ++serial;
    while (ids.has(shotId)) shotId = "gallery-" + ++serial;
    sorted.push({
      shotId, effectId: "external-aep", trackMode: "ae_template",
      startMs, endMs: cursor / 1000, externalAep,
    });
  }
  return sorted;
}

export function prepare(board: HybridStoryboardInput) {
  const transcript = board.cues ?? board.subtitles?.map((c) => c.sourceText ?? c.text);
  if (transcript?.some((cue, i) => i > 0 && splitsDenial(transcript[i - 1]!, cue)))
    throw new HybridError("UNVERIFIED_FACT", 422);
  const sorted = timedShots(board);
  const ids = new Set<string>();
  const shots = sorted.map((s, i) => {
    const start = us(s.startMs),
      end = us(s.endMs);
    const ae = s.externalAep;
    if (
      ids.has(s.shotId) ||
      end <= start ||
      (i && start < us(sorted[i - 1]!.endMs)) ||
      (s.trackMode === "ae_template" && !ae) ||
      (ae?.durationSec && Math.round(ae.durationSec * 1e6) < end - start)
    )
      throw new HybridError("INVALID_TIMELINE");
    ids.add(s.shotId);
    const param = (key: string) => {
      const value = s.params?.[key];
      return typeof value === "string" && value.trim() ? line.parse(value) : undefined;
    };
    const subtitle = s.subtitle ?? param("subtitle") ?? param("caption");
    const title = s.title ?? s.overlay?.text ?? param("title") ?? param("headline");
    const sourceText = s.sourceText ?? param("sourceText");
    const source = sourceText ?? subtitle;
    if (subtitle) verify(source, subtitle);
    if (title && source) verify(source, title);
    if (
      title &&
      !source &&
      financialTitle(title) &&
      !transcript?.some((c) => {
        try {
          verify(c, title);
          return true;
        } catch {
          return false;
        }
      })
    )
      throw new HybridError("UNVERIFIED_FACT", 422);
    const cues = board.cues ?? (source ? [source] : (transcript ?? []));
    const bindings = Object.fromEntries(
      Object.entries(ae && "bindings" in ae ? ae.bindings : {}).map(([id, raw]) => {
        const b = typeof raw === "string" ? { text: raw } : raw;
        const cue = b.cue ?? 0;
        verify(cues[cue], b.text);
        if (b.kind === "number" && (!/^[+-]?\d+(\.\d+)?$/.test(b.text) || !Number.isFinite(Number(b.text))))
          throw new HybridError("UNVERIFIED_FACT", 422);
        return [id, { kind: b.kind ?? "text", text: b.text, cue }];
      }),
    );
    return { ...s, start, end, sourceText, subtitle, title, bindings, cues };
  });
  const captions = (
    board.subtitles ??
    shots.flatMap((s) =>
      s.subtitle ? [{ startMs: s.startMs, endMs: s.endMs, text: s.subtitle, sourceText: s.sourceText }] : [],
    )
  )
    .map((c, i) => {
      return {
        start: us(c.startMs),
        end: us(c.endMs),
        text: c.text,
        source: c.sourceText ?? board.cues?.[i],
      };
    })
    .sort((a, b) => a.start - b.start);
  let firstShot = 0;
  for (const [i, c] of captions.entries()) {
    const next = captions[i + 1];
    if (next) {
      if (splitsDenial(c.text, next.text)) throw new HybridError("UNVERIFIED_FACT", 422);
      c.end = Math.min(c.end, next.start);
    }
    if (c.start >= c.end || c.end > shots.at(-1)!.end) throw new HybridError("INVALID_TIMELINE");
    // Resolve by the visible half-open interval, after trimming overlap. A
    // caption spanning a cut must preserve every applicable shot's disclaimer.
    while (firstShot < shots.length && shots[firstShot]!.end <= c.start) firstShot++;
    let verified = false;
    if (c.source) {
      verify(c.source, c.text);
      verified = true;
    }
    for (let j = firstShot; j < shots.length && shots[j]!.start < c.end; j++) {
      const original = shots[j]!.sourceText;
      if (original && original !== c.source) {
        verify(original, c.text);
        verified = true;
      }
    }
    if (!verified) verify(c.text, c.text);
  }
  return { shots, captions: captions.map(({ start, end, text }) => ({ start, end, text })) };
}
export type PreparedShot = ReturnType<typeof prepare>["shots"][number];
