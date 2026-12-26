import { z } from "zod";
import spec from "./spec.json";

export const paramsSchema = z.object({
  blades: z.number().int().min(6).max(8),
  focusX: z.number().int().min(0).max(100),
  focusY: z.number().int().min(0).max(100),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
