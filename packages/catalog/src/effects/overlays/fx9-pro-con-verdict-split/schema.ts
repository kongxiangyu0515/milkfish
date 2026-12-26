import { z } from "zod";
import spec from "./spec.json";
import { short } from "../../data-viz/fields";

export const paramsSchema = z.object({
  title: short(18),
  pros: z.array(short(12)).min(2).max(3),
  cons: z.array(short(12)).min(2).max(3),
  verdict: short(22),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);