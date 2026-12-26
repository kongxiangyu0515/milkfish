import { z } from "zod";
import spec from "./spec.json";

export const paramsSchema = z.object({
  heading: z.string().trim().min(1),
  lines: z.array(z.string().trim().min(1)).min(2).max(4),
  accentIndex: z.number().int().min(0).max(3),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
