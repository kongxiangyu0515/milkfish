import { z } from "zod";
import spec from "./spec.json";
import { short } from "../../data-viz/fields";

export const paramsSchema = z.object({
  label: short(12),
  originalPrice: z.number().int().finite().min(0).max(99999),
  currentPrice: z.number().int().finite().min(0).max(99999),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
