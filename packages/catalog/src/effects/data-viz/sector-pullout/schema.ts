import { z } from "zod";
import spec from "./spec.json";

export const paramsSchema = z.object({
  values: z.array(z.union([z.number(), z.string().trim().min(1)]))
    .max(12).refine(items => items.every(v => Number.isFinite(Number(v)) && Number(v) >= 0)
      && items.some(v => Number(v) > 0), "Supply nonnegative weights with a positive total"),
  labels: z.array(z.string().trim().min(1)).max(12),
  focusIndex: z.number().int().min(0).max(11),
}).refine(p => p.labels.length === p.values.length && p.focusIndex < p.values.length,
  "Match labels to weights and select an existing slice");

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
