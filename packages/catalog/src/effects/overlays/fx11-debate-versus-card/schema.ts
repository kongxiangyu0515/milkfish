import { z } from "zod";
import spec from "./spec.json";
import { short, split, unique } from "../../data-viz/fields";

const points = z.array(short(14)).min(2).max(3).refine(unique, "Duplicate points");
export const paramsSchema = z.object({
  leftTitle: short(8),
  rightTitle: short(8),
  leftPoints: points,
  rightPoints: points,
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
