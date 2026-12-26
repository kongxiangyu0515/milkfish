import { z } from "zod";
import spec from "./spec.json";

export const paramsSchema = z.object({
  chapterNumber: z.number().int().min(1).max(99),
  title: z.string().trim().regex(/^[^\r\n]+$/)
    .refine(value => Array.from(value).length <= 16),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
