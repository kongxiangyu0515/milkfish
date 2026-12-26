import { z } from "zod";
import spec from "./spec.json";

const text = (limit: number) => z.string().trim().regex(/^[^\r\n]+$/)
  .refine(value => Array.from(value).length <= limit);

export const paramsSchema = z.object({
  monogram: text(3),
  speaker: text(24),
  role: text(32),
  lines: z.array(text(32)).min(1).max(4),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
