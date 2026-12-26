import { z } from "zod";
import spec from "./spec.json";

const item = z.string().trim().regex(/^[^,]{1,8},\d{1,3}(?:\.\d{1,2})?$/);

export const paramsSchema = z.object({
  title: z.string().trim().min(1).max(24),
  items: z.array(item).min(2).max(6)
    .refine(rows => {
      const sum = rows.reduce((s, r) => s + Math.round(Number(r.split(",")[1]) * 100), 0);
      return sum === 10000;
    }, "Shares must total 100"),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
