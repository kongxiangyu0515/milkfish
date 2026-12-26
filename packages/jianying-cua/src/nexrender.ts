import { lstatSync, realpathSync, writeFileSync } from "node:fs";
import { isAbsolute, join, relative, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { isDeepStrictEqual } from "node:util";
import { z } from "zod";
import { PaletteTokensSchema, StoryboardSpecSchema, type StoryboardSpec } from "@milkfish/schema";
import {
  applyV6Modifications, buildV6RhythmScore, compileV6RhythmScore, verifyNumbers,
  type DirectorStoryboard, type V6Modifications, type V6RhythmScore, type V6TemplateParamSpec,
} from "@milkfish/director";

export type NexrenderPlan = StoryboardSpec | DirectorStoryboard | V6RhythmScore;
const name = z.string().regex(/^[\p{L}\p{N}_][\p{L}\p{N}_. -]{0,95}$/u);
const footage = z.object({
  layerName: name, type: z.enum(["video", "audio", "image"]), path: z.string(),
}).strict();
const extensions = {
  video: /\.(mp4|mov|m4v|avi)$/i, audio: /\.(wav|mp3|aac|m4a|aiff)$/i, image: /\.(png|jpe?g|tiff?|psd)$/i,
};
const optionsSchema = z.object({
  workspaceRoot: z.string().min(1), templatePath: z.string(), composition: name,
  outputDir: z.string().optional(), footage: z.array(footage).optional(),
  palette: PaletteTokensSchema.optional(), numberRoll: z.boolean().optional(),
}).strict();

export type NexrenderOptions = z.infer<typeof optionsSchema> & {
  /** Trusted script keyed by shotId. Mandatory for a raw StoryboardSpec. */
  sources?: Record<string, string>;
  specs?: readonly V6TemplateParamSpec[];
  patches?: readonly (
    | { scope: "shot"; shotId: string; modifications: V6Modifications }
    | { scope: "scene"; shotIds: string[]; modifications: V6Modifications }
    | { scope: "global"; modifications: V6Modifications }
  )[];
};

const fileUrl = z.string().refine(value => {
  try {
    return value.startsWith("file:///") && pathToFileURL(fileURLToPath(value)).href === value;
  } catch { return false; }
}, "Noncanonical file URL");
const layer = z.object({ type: z.literal("data"), layerName: name }).strict();
const channel = z.number().min(0).max(1);
const vector = z.tuple([z.number().finite(), z.number().finite()]);
const assetSchema = z.union([
  footage.omit({ path: true }).extend({ src: fileUrl }).refine(f => extensions[f.type].test(f.src)),
  layer.extend({ property: z.literal("Source Text"), value: z.string().min(1) }),
  layer.extend({ property: z.literal("Effects.Fill.Color"), value: z.tuple([channel, channel, channel, channel]) }),
  layer.extend({ property: z.enum(["Position", "Scale"]), value: vector }),
  layer.extend({ property: z.literal("Scale"),
    expression: z.string().regex(/^time >= \d+(?:\.\d+)? && time < \d+(?:\.\d+)? \? value : \[0,0\]$/) }),
  layer.extend({ property: z.literal("Position"),
    expression: z.string().regex(/^value \+ \[0,easeOut\(time,\d+(?:\.\d+)?,\d+(?:\.\d+)?,48,0\)\]$/) }),
]);
const jobSchema = z.object({
  template: z.object({
    src: fileUrl.refine(v => /\.aep$/i.test(v)), composition: name, frameStart: z.literal(0),
    frameEnd: z.number().safe().int().nonnegative(), outputModule: z.literal("Lossless"), outputExt: z.literal("avi"),
  }).strict(),
  assets: z.array(assetSchema).min(1),
  actions: z.object({ postrender: z.tuple([
    z.object({ module: z.literal("@nexrender/action-encode"), preset: z.literal("mp4"), output: z.literal("encoded.mp4") }).strict(),
    z.object({ module: z.literal("@nexrender/action-copy"), input: z.literal("encoded.mp4"),
      output: z.string().refine(p => isAbsolute(p) && resolve(p) === p && p.endsWith(sep + "milkfish.mp4")) }).strict(),
  ]) }).strict(),
}).strict();
export type NexrenderJob = z.infer<typeof jobSchema>;
type Asset = NexrenderJob["assets"][number];

// The caller owns the root. All paths below it are raw, relative names,
// never URLs. Walk each component so even an in-root junction is refused.
function local(root: string, path: string, directory = false) {
  let current = root;
  const parts = path.split(/[\\/]/);
  for (const [i, part] of parts.entries()) {
    if (!/^[\p{L}\p{M}\p{N}_. ()-]+$/u.test(part) || /[. ]$/.test(part) ||
        /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(part)) throw Error("Unsafe Nexrender path");
    current = join(current, part);
    const stat = lstatSync(current);
    if (stat.isSymbolicLink() || (directory || i < parts.length - 1 ? !stat.isDirectory() : !stat.isFile()))
      throw Error("Invalid Nexrender path or link");
    const rel = relative(root, realpathSync.native(current));
    if (!rel || isAbsolute(rel) || rel.split(sep)[0] === "..") throw Error("Escaped workspace");
  }
  return current;
}

function outputPaths(o: NexrenderOptions) {
  if (!isAbsolute(o.workspaceRoot) || /^[\\/]{2}/.test(o.workspaceRoot) ||
      !lstatSync(o.workspaceRoot).isDirectory()) throw Error("Expected local workspace directory");
  const root = realpathSync.native(resolve(o.workspaceRoot));
  const dir = o.outputDir === undefined ? root : local(root, o.outputDir, true);
  const output = join(dir, "milkfish.mp4");
  if (lstatSync(output, { throwIfNoEntry: false })) throw Error("Occupied Nexrender output");
  return { root, output, jobPath: join(dir, "nexrender-job.json") };
}

function scoreFor(plan: NexrenderPlan, sources?: Record<string, string>) {
  if ("transcript" in plan) return buildV6RhythmScore(plan);
  if ("cues" in plan) {
    const rebuilt = compileV6RhythmScore(plan.cues, plan.durationMs);
    if (!isDeepStrictEqual(rebuilt, plan)) throw Error("Modified V6 score");
    return rebuilt;
  }
  const board = StoryboardSpecSchema.parse(plan);
  if (board.fps !== 30) throw Error("V6 requires a 30fps composition");
  const cues = board.shots.map(({ shotId, startMs, endMs, effectId }) => {
    if (!sources || !Object.hasOwn(sources, shotId)) throw Error("Missing source " + shotId);
    return { shotId, startMs, endMs, text: sources[shotId]!,
      preferredCard: effectId === "passthrough" ? "none" as const : undefined };
  });
  return compileV6RhythmScore(cues, cues.at(-1)?.endMs ?? 0);
}

function patchesFor(score: V6RhythmScore, options: NexrenderOptions, plan: NexrenderPlan) {
  const table = new Map(score.shots.map(s => [s.shotId, { source: s.text, values: {} as V6Modifications }]));
  for (const patch of options.patches ?? []) {
    const ids = patch.scope === "shot" ? [patch.shotId] :
      patch.scope === "scene" ? patch.shotIds : [...table.keys()];
    if (!ids.length) throw Error("Empty scope");
    for (const id of ids) {
      const target = table.get(id);
      if (!target) throw Error("Unknown shot " + id);
      const values = applyV6Modifications(options.specs ?? [], patch.scope, patch.modifications, target.source);
      for (const key of Object.keys(values)) {
        if (Object.hasOwn(target.values, key)) throw Error("Conflicting V6 patches");
      }
      Object.assign(target.values, values);
    }
  }
  // Import only registered slots. Catalog params outside the contract stay
  // private to the native renderer. Explicit modifications take precedence.
  if (!("cues" in plan)) {
    for (const shot of plan.shots) {
      const id = "shotId" in shot ? shot.shotId : "beat-" + shot.beatId;
      const target = table.get(id);
      if (!target || !shot.params) continue;
      const params = shot.params;
      const entries = (options.specs ?? []).filter(s => s.scope === "shot" &&
        Object.hasOwn(params, s.key) && !Object.hasOwn(target.values, s.key)).map(s => [s.key, params[s.key]]);
      const values = applyV6Modifications(options.specs ?? [], "shot", Object.fromEntries(entries), target.source);
      Object.assign(target.values, values);
    }
  }
  return table;
}

/** Template convention: MF_1_Caption is visible on the authored shot
 * interval. MF_1_Card is a 2D precomp with a time-gated scale expression.
 * Only compiler-owned numbers ever enter an expression. */
export function storyboardToNexrenderJob(plan: NexrenderPlan, options: NexrenderOptions): NexrenderJob {
  const { sources, specs, patches, ...raw } = options;
  const o = optionsSchema.parse(raw);
  const score = scoreFor(plan, sources);
  const table = patchesFor(score, { ...o, specs, patches }, plan);
  const { root, output } = outputPaths(o);
  if (!/\.aep$/i.test(o.templatePath)) throw Error("Expected .aep");
  const src = pathToFileURL(local(root, o.templatePath)).href;
  const assets: Asset[] = [];
  const used = new Set<string>();
  for (const f of o.footage ?? []) {
    const id = f.layerName.toLowerCase();
    if (id.startsWith("mf_") || used.has(id) || !extensions[f.type].test(f.path))
      throw Error("Invalid footage binding");
    used.add(id);
    assets.push({ type: f.type, layerName: f.layerName, src: pathToFileURL(local(root, f.path)).href });
  }
  score.shots.forEach((s, i) => {
    const prefix = "MF_" + (i + 1) + "_";
    const mods = table.get(s.shotId)!.values;
    const text = (key: string, value: string) => {
      verifyNumbers(s.text, value, key, s.isRiskOrNegative);
      assets.push({ type: "data", layerName: prefix + key, property: "Source Text", value });
    };
    const data = (key: string, property: "Position" | "Scale", value: [number, number]) =>
      assets.push({ type: "data", layerName: prefix + key, property, value });
    const caption = mods.caption ?? s.text;
    if (sources) {
      if (!Object.hasOwn(sources, s.shotId) || sources[s.shotId] !== s.text) throw Error("Source mismatch");
    }
    text("Caption", caption);
    if (s.cardType === "none") return;
    const start = s.startMs / 1000;
    const peak = s.onsetMs / 1000;
    const stop = s.demoteAtMs / 1000;
    assets.push({ type: "data", layerName: prefix + "Card", property: "Scale",
      expression: "time >= " + start + " && time < " + stop + " ? value : [0,0]" });
    if (mods.headline !== undefined) text("Headline", mods.headline);
    if (mods.numberLabel !== undefined) text("NumberLabel", mods.numberLabel);
    if (mods.number !== undefined) {
      text("Number", String(mods.number));
      // Roll the verified glyphs into place. Never interpolate a fictional amount.
      if (o.numberRoll && s.cursor && peak > start) assets.push({
        type: "data", layerName: prefix + "Number", property: "Position",
        expression: "value + [0,easeOut(time," + start + "," + peak + ",48,0)]",
      });
    }
    if (mods.showBadge !== undefined) data("Badge", "Scale", mods.showBadge ? [100, 100] : [0, 0]);
    if (mods.focusPoint) data("Focus", "Position", [mods.focusPoint[0] * 1080, mods.focusPoint[1] * 1920]);
    if (mods.variant) data("Variant_" + mods.variant, "Scale", [100, 100]);
    if (mods.accentToken) {
      if (!o.palette) throw Error("Missing semantic palette");
      const hex = o.palette[mods.accentToken];
      const rgb = (k: number) => parseInt(hex.slice(k, k + 2), 16) / 255;
      assets.push({ type: "data", layerName: prefix + "Accent", property: "Effects.Fill.Color",
        value: [rgb(1), rgb(3), rgb(5), 1] });
    }
  });
  return jobSchema.parse({
    template: { src, composition: o.composition, frameStart: 0, frameEnd: Math.ceil(score.durationMs * 30 / 1000) - 1,
      outputModule: "Lossless", outputExt: "avi" },
    assets,
    actions: { postrender: [
      { module: "@nexrender/action-encode", preset: "mp4", output: "encoded.mp4" },
      { module: "@nexrender/action-copy", input: "encoded.mp4", output },
    ] },
  });
}

export const exportNexrenderJob = storyboardToNexrenderJob;

// Replay from the trusted storyboard and template contract, never from a
// caller-supplied "verified" flag or an allowlist embedded in job JSON.
export function verifyNexrenderJob(job: unknown, plan: NexrenderPlan, options: NexrenderOptions): job is NexrenderJob {
  const expected = storyboardToNexrenderJob(plan, options);
  if (!isDeepStrictEqual(job, expected)) throw Error("Nexrender job differs from authorized export");
  return true;
}
/** Structure only. For authorization and filesystem checks use verifyNexrenderJob. */
export function validateNexrenderJob(job: unknown): job is NexrenderJob {
  jobSchema.parse(job);
  return true;
}

export function exportNexrenderBundle(plan: NexrenderPlan, options: NexrenderOptions) {
  const job = storyboardToNexrenderJob(plan, options);
  const { jobPath } = outputPaths(options);
  const json = JSON.stringify(job, null, 2) + "\n";
  verifyNexrenderJob(JSON.parse(json), plan, options);
  writeFileSync(jobPath, json, { encoding: "utf8", flag: "wx" });
  return { jobPath, job };
}
