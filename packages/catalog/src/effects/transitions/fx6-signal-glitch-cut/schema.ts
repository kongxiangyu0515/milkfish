import { z } from "zod";
import spec from "./spec.json";

export const paramsSchema = z.object({
  slices: z.number().int().min(6).max(14),
  intensity: z.number().min(0.3).max(1),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
