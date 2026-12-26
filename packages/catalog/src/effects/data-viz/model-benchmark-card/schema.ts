import { z } from "zod";
import spec from "./spec.json";

const text = (limit: number) => z.string().trim().regex(/^[^\r\n]+$/)
  .refine(value => Array.from(value).length <= limit);

const decimal = z.string().trim().regex(/^\d{1,9}(?:\.\d{1,2})?$/);

export const paramsSchema = z.object({
  heading: text(24),
  models: z.array(z.string().refine(row => {
    const fields = row.split("=");
    return fields.length === 4 && text(12).safeParse(fields[0]).success &&
      fields.slice(1).every(s => decimal.safeParse(s).success) && Number(fields[3]) <= 100;
  })).min(2).max(4),
  winner: z.number().int().min(1).max(4),
}).strict().refine(data => data.winner <= data.models.length);

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
