import { z } from "zod";
import spec from "./spec.json";

const text = (limit: number) => z.string().trim().regex(/^[^\r\n]+$/)
  .refine(value => Array.from(value).length <= limit);


export const paramsSchema = z.object({
  heading: text(24),
  plans: z.array(z.string().refine(row => {
    const fields = row.split("=");
    return fields.length === 4 && fields.every(s => text(12).safeParse(s).success);
  })).min(2).max(4),
  highlight: z.number().int().min(1).max(4),
}).strict().refine(data => data.highlight <= data.plans.length);

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
