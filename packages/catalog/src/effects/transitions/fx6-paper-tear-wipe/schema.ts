import { z } from "zod";
import spec from "./spec.json";

export const paramsSchema = z.object({
  tilt: z.number().min(-12).max(12),
  fiber: z.number().min(0.2).max(1),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
