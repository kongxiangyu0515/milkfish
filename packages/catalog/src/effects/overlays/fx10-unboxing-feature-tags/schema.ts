import { z } from "zod";
import spec from "./spec.json";
import { short } from "../../data-viz/fields";

export const paramsSchema = z.object({
  product: short(12),
  tags: z.array(short(8)).min(3).max(4).refine(items => new Set(items).size === items.length, "Duplicate tags"),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
