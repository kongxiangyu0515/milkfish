import { z } from "zod";
import spec from "./spec.json";
import { short, split, unique } from "../../data-viz/fields";

export const paramsSchema = z.object({
  title: short(14),
  code: short(12),
  lines: z.array(short(16)).min(2).max(3).refine(unique, "Duplicate lines"),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
