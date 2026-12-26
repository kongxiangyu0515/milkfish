import { z } from "zod";
import spec from "./spec.json";

export const paramsSchema = z.object({
  focusX: z.number().min(20).max(80),
  focusY: z.number().min(25).max(75),
  frameWidth: z.number().min(30).max(70),
  blur: z.number().min(2).max(24),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
