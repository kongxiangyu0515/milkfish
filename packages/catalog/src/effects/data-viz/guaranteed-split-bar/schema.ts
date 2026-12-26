import { z } from "zod";
import spec from "./spec.json";

const text = (limit: number) => z.string().trim().regex(/^[^\r\n]+$/)
  .refine(value => Array.from(value).length <= limit);

const decimal = z.string().trim().regex(/^\d{1,9}(?:\.\d{1,2})?$/);

export const paramsSchema = z.object({
  heading: text(24),
  shares: z.array(decimal).length(3)
    .refine(values => values.reduce((sum, v) => sum + Math.round(Number(v) * 100), 0) === 10000),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
