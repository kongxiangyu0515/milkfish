import { z } from "zod";
import spec from "./spec.json";

const text = (limit: number) => z.string().trim().min(1).refine(value => Array.from(value).length <= limit);

export const paramsSchema = z.object({
  metric: text(12),
  actual: z.number().finite(),
  reference: z.number().finite(),
  unit: text(6),
  better: z.enum(["higher","lower"]),
  tolerance: z.number().finite().min(0).max(100),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
