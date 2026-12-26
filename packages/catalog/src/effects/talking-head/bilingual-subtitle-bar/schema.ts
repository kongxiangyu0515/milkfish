import { z } from "zod";
import spec from "./spec.json";

const line = z.string().trim().regex(/^[^\r\n]+$/);

export const paramsSchema = z.object({
  words: z.array(line).min(2).max(8)
    .refine(words => Array.from(words.join("")).length <= 24, "Use at most 24 characters across all phrases."),
  translation: line.refine(value => Array.from(value).length <= 72),
  speaker: z.string().trim().regex(/^[^\r\n]*$/).refine(value => Array.from(value).length <= 16).optional(),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
