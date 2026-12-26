import { z } from "zod";
import spec from "./spec.json";

export const paramsSchema = z.object({
  text: z.string().trim().min(1).max(36),
  source: z.string().trim().min(1).max(16),
  date: z.string().trim().min(1).max(12),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
