import { z } from "zod";
import spec from "./spec.json";

const text = (limit: number) => z.string().regex(/^[^\r\n]+$/)
  .refine(value => value.trim().length > 0 && Array.from(value).length <= limit);

export const paramsSchema = z.object({
  filename: text(36),
  startLine: z.number().int().min(1).max(9999),
  context: text(48),
  removed: text(48),
  added: text(48),
  closing: text(48),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
