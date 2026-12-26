import { z } from "zod";
import spec from "./spec.json";

export const paramsSchema = z.object({
  focusX: z.number().min(20).max(80),
  focusY: z.number().min(20).max(80),
  radius: z.number().min(12).max(30),
  dim: z.number().min(0.45).max(0.85),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
