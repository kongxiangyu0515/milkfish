import { z } from "zod";
import spec from "./spec.json";
import { names, short } from "../fields";

export const paramsSchema = z.object({
  title: short(18),
  stages: names(3, 5),
  active: z.number().int().min(1).max(5),
}).strict().refine(value => value.active <= value.stages.length, "Active stage out of range");

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
