import { z } from "zod";
import spec from "./spec.json";

const text = (limit: number) => z.string().trim().regex(/^[^\r\n]+$/)
  .refine(value => Array.from(value).length <= limit);

export const paramsSchema = z.object({
  label: text(16),
  count: z.number().int().min(1).max(99),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
