import { z } from "zod";
import spec from "./spec.json";
import { short } from "../../data-viz/fields";

export const paramsSchema = z.object({
  place: short(10),
  stops: z.array(short(10)).min(2).max(4).refine(items => new Set(items).size === items.length, "Duplicate stops"),
  distance: short(10),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
