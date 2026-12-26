import { z } from "zod";
import spec from "./spec.json";
import { short } from "../../data-viz/fields";

export const paramsSchema = z.object({
  store: short(12),
  score: z.number().finite().min(0).max(5),
  reviews: z.number().int().finite().min(0).max(99999),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
