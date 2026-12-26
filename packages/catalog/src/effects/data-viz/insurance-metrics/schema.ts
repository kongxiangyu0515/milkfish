import { z } from "zod";
import spec from "./spec.json";

const text = (limit: number) => z.string().trim().regex(/^[^\r\n]+$/)
  .refine(value => Array.from(value).length <= limit);

export const paramsSchema = z.object({
  heading: text(24),
  metrics: z.array(z.string().refine(row => {
    const fields = row.split("=");
    return fields.length === 2 && fields.every(s => text(12).safeParse(s).success);
  }, "Expected 指标=数值, max 12 characters per field")).min(2).max(4),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
