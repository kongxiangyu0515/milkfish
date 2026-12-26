import { z } from "zod";
import { captions, trustedFact } from "../../../../scripts/render/v6-cdp-engine/facts";
import { verifyStudioText } from "./masters";

export type Slot = {
  id: string; name: string; value: string; font?: string;
  type: "text" | "number" | "control" | "controller"; editable: boolean;
};
export type Scan = { compositions: { id: string; name: string; duration: number }[]; slots: Slot[] };
export type Health = { available: boolean; aerender: boolean; version?: string; year?: string; deep?: boolean };
export type Delivery = { jobId: string; status: "rendering" | "done" | "error"; download?: string; bytes?: number };

const path = z.string().min(1).max(1024);
// Inspect the first visible character without changing AE's exact composition name.
const name = z.string().min(1).max(255).regex(/^[^"`<>|;&$\p{C}\u2028\u2029]+$/u)
  .refine(value => {
    const first = value.trimStart()[0];
    return first !== undefined && first !== "-";
  });
const literal = z.string().min(1).max(2048).regex(/^[^\p{C}\u2028\u2029]+$/u);
export const inspectInput = z.object({ templatePath: path }).strict();
const binding = z.object({
  kind: z.enum(["text", "number"]),
  cue: z.number().int().nonnegative(),
  text: literal,
}).strict();
export type Binding = z.infer<typeof binding>;
export const renderInput = inspectInput.extend({
  compName: name,
  mode: z.enum(["alpha", "overlay"]),
  sourceVideoPath: path.optional(),
  font: z.string().max(127).regex(/^[\p{L}\d][\p{L}\d _.-]*$/u).optional(),
  hide: z.array(z.number().int().min(1).max(999999)).min(1).max(100).optional(),
  cues: z.array(literal).min(1).max(300).default(() => captions.map(c => c[2])),
  bindings: z.record(z.string().max(128).regex(/^(text:\d+:\d+|essential:\d+:\d+:\d+(\.\d+)*)$/), binding)
    .refine(b => Object.keys(b).length > 0 && Object.keys(b).length <= 300),
}).superRefine((v, ctx) => {
  if ((v.mode === "overlay") !== !!v.sourceVideoPath)
    ctx.addIssue({ code: "custom", message: "sourceVideoPath" });
});
export type RenderInput = z.infer<typeof renderInput>;

// The original cue is independent of the editable value. Never normalize a
// substring before V7 checks its exact offsets (including full-width signs).
export function verified(cues: string[], b: Binding) {
  const source = cues[b.cue];
  if (!source || (b.kind === "number" &&
    (!/^[+-]?\d+(\.\d+)?$/.test(b.text) || !Number.isFinite(Number(b.text))))) return false;
  try {
    trustedFact(b.text, source);
    verifyStudioText(source, b.text);
    return true;
  } catch { return false; }
}

export function narration(script: string) {
  return script.replace(/\r/g, "").replace(/^\d+\n(?=\d\d:\d\d:\d\d)/gm, "")
    .split(/\n|(?<=[。！？!?])|(?<=\.)\s+/u)
    .map(line => line.trim()).filter(line => line && !line.includes("-->"));
}

export function applyCues(slots: Slot[], cues: string[]) {
  const result: Record<string, Binding> = {};
  let cue = 0;
  for (const slot of slots) {
    if (slot.editable && slot.type === "text" && cues[cue])
      result[slot.id] = { kind: "text", text: cues[cue]!, cue: cue++ };
  }
  return result;
}
