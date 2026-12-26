import { z } from "zod";
import spec from "./spec.json";

export const paramsSchema = z.object({
  centerX: z.number().min(35).max(65),
  centerY: z.number().min(35).max(65),
  radius: z.number().min(25).max(55),
  ticks: z.number().int().min(12).max(60),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
