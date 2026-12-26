import { z } from "zod";
import spec from "./spec.json";
import { short } from "../../data-viz/fields";

export const paramsSchema = z.object({
  topic: short(12),
  items: z.array(short(12)).min(3).max(5).refine(items => new Set(items).size === items.length, "Duplicate items"),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
