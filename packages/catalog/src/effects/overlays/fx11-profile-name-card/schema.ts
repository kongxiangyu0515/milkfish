import { z } from "zod";
import spec from "./spec.json";
import { short, split, unique } from "../../data-viz/fields";

export const paramsSchema = z.object({
  name: short(12),
  role: short(16),
  highlights: z.array(short(14)).min(2).max(3).refine(unique, "Duplicate highlights"),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
