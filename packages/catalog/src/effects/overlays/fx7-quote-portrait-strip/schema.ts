import { z } from "zod";
import spec from "./spec.json";

export const paramsSchema = z.object({
  quote: z.string().trim().min(1).max(30),
  author: z.string().trim().min(1).max(12),
  role: z.string().trim().min(1).max(12),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
