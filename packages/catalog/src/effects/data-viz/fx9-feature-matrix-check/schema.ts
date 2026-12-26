import { z } from "zod";
import spec from "./spec.json";
import { names, short } from "../fields";

const feature = z.string().trim().min(1).refine(value => Array.from(value).length <= 12);
const mask = z.string().regex(/^[01](,[01]){0,2}$/);

export const paramsSchema = z.object({
  title: short(20),
  plans: names(2, 3),
  features: z.array(feature).min(3).max(5),
  matrix: z.array(mask).min(3).max(5),
}).strict()
  .refine(d => d.matrix.length === d.features.length, "Matrix rows must match features")
  .refine(d => d.matrix.every(m => m.split(",").length === d.plans.length), "Matrix columns must match plans");

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
