import { z } from "zod";
import spec from "./spec.json";

export const paramsSchema = z.object({
  punch: z.number().min(1.05).max(1.35),
  lines: z.number().int().min(12).max(48),
  flash: z.boolean(),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
