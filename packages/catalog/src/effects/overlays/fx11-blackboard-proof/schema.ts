import { z } from "zod";
import spec from "./spec.json";
import { short, split, unique } from "../../data-viz/fields";

export const paramsSchema = z.object({
  title: short(14),
  lines: z.array(short(16)).min(3).max(4).refine(unique, "Duplicate steps"),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
