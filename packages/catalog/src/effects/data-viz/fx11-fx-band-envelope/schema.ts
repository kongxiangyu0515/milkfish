import { z } from "zod";
import spec from "./spec.json";
import { short, split, unique } from "../../data-viz/fields";

export const paramsSchema = z.object({
  title: short(18),
  pairLabel: short(10),
  upper: z.number().min(1).max(20),
  lower: z.number().min(1).max(20),
}).strict().refine(v => v.upper > v.lower, "Upper bound must sit above lower bound");

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
